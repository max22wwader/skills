'use strict';
// Vento espacial determinístico (puro). Eixos: x,y horizontais, z altura (m); t em segundos.
// Valores PROVISÓRIOS (ajustar em playtest):
const WEATHER_STRENGTH = { clear: 0.2, cloudy: 0.35, rain: 0.5, storm: 0.9, fog: 0.1 }; // 0..1 (igual ao ambiente)
const BIOME_MULT = { campo: 1.0, floresta: 0.5, montanha: 1.5, deserto: 1.2, pantano: 0.6, caverna: 0.0, neve: 1.3 };
const MAX_SPEED = 20;          // m/s com força 1
const HEIGHT_GAIN = 0.04;      // +4% por metro de altura
const HEIGHT_MAX_MULT = 2.0;
const GUST_PERIOD = 6;         // s entre rajadas
const GUST_AMPLITUDE = 0.6;    // fração extra da força base
const GUST_TRAVEL_SPEED = 10;  // m/s: a rajada percorre o espaço na direção do vento
const TURB_SCALE = 0.15;       // fração da força base
const TURB_SPACE = 8;          // m por célula de ruído
const TURB_TIME = 3;           // s por célula de ruído
const STORM_TURB_MULT = 2.5;

const hash = (seed, a, b, c, d) => {
  let h = (seed ^ Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B) ^ Math.imul(c, 0xC2B2AE35) ^ Math.imul(d, 0x27D4EB2F)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
// Ruído de valor 4D (x,y,z,t) em -1..1.
function noise4(seed, x, y, z, t) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), ti = Math.floor(t);
  const fx = smooth(x - xi), fy = smooth(y - yi), fz = smooth(z - zi), ft = smooth(t - ti);
  let acc = 0;
  for (let dt = 0; dt < 2; dt++) for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz) * (dt ? ft : 1 - ft);
    acc += w * hash(seed, xi + dx, yi + dy, zi + dz, ti + dt);
  }
  return acc * 2 - 1;
}

class WindManager {
  constructor(opts = {}) {
    this.seed = (opts.seed ?? 1) | 0;
    this.direction = opts.direction ?? 0; // rad (0 = +x)
    this.baseStrength = opts.strength; // 0..1; indefinido => força do clima
    this.weather = opts.weather || 'clear';
    this.biome = opts.biome || 'campo';
    this.storm = !!opts.storm;
    this.magic = []; // { id, x, y, radius, dirX, dirY, strength, until, radial }
  }
  setConditions({ direction, strength, weather, biome, storm } = {}) {
    if (direction !== undefined) this.direction = direction;
    if (strength !== undefined) this.baseStrength = strength;
    if (weather) this.weather = weather;
    if (biome) this.biome = biome;
    if (storm !== undefined) this.storm = !!storm;
  }
  // Sincroniza com o ambiente (src/environment.js): env.weather e env.wind { direction, strength }.
  syncEnvironment(env, biome) {
    this.setConditions({ direction: env.wind.direction, strength: env.wind.strength, weather: env.weather, storm: env.weather === 'storm', biome });
  }
  // Vento mágico local: direcional (dir) ou radial (radial:true, sopra para fora). Expira em `until` (s).
  addMagicWind({ id, x, y, radius, direction = 0, strength = 1, until = Infinity, radial = false }) {
    this.magic = this.magic.filter((m) => m.id !== id);
    this.magic.push({ id, x, y, radius, dirX: Math.cos(direction), dirY: Math.sin(direction), strength, until, radial });
  }
  // Força efetiva 0..1+ em z (altura/bioma/clima).
  strengthAt(z = 0) {
    const h = Math.min(HEIGHT_MAX_MULT, 1 + Math.max(0, z) * HEIGHT_GAIN);
    const w = this.baseStrength ?? WEATHER_STRENGTH[this.weather] ?? 0;
    return w * (BIOME_MULT[this.biome] ?? 1) * h;
  }
  // Vetor de vento {x,y,z,speed} em m/s.
  sample(x, y, z, t) {
    const s0 = this.strengthAt(z);
    const dx = Math.cos(this.direction), dy = Math.sin(this.direction);
    // rajada: ruído temporal que se desloca com o vento
    const along = x * dx + y * dy;
    const gust = Math.max(0, noise4(this.seed, 0, 0, 0, (t - along / GUST_TRAVEL_SPEED) / GUST_PERIOD)) * GUST_AMPLITUDE;
    const turbMult = (this.storm || this.weather === 'storm') ? STORM_TURB_MULT : 1;
    const tx = noise4(this.seed + 1, x / TURB_SPACE, y / TURB_SPACE, z / TURB_SPACE, t / TURB_TIME);
    const ty = noise4(this.seed + 2, x / TURB_SPACE, y / TURB_SPACE, z / TURB_SPACE, t / TURB_TIME);
    const tz = noise4(this.seed + 3, x / TURB_SPACE, y / TURB_SPACE, z / TURB_SPACE, t / TURB_TIME);
    const main = s0 * (1 + gust) * MAX_SPEED;
    const turb = s0 * TURB_SCALE * turbMult * MAX_SPEED;
    let vx = dx * main + tx * turb, vy = dy * main + ty * turb, vz = tz * turb * 0.3;
    for (const m of this.magic) {
      if (t >= m.until) continue;
      const d = Math.hypot(x - m.x, y - m.y);
      if (d > m.radius) continue;
      const k = (1 - d / m.radius) * m.strength * MAX_SPEED;
      if (m.radial) { const u = d === 0 ? { x: 1, y: 0 } : { x: (x - m.x) / d, y: (y - m.y) / d }; vx += u.x * k; vy += u.y * k; }
      else { vx += m.dirX * k; vy += m.dirY * k; }
    }
    this.magic = this.magic.filter((m) => t < m.until);
    return { x: vx, y: vy, z: vz, speed: Math.hypot(vx, vy, vz) };
  }
}

// Amostrador por tipo de objeto: grama/galho/folha/capa. Retorna { dir:{x,y}, speed, bend (rad), flutter 0..1 }.
const SAMPLER_KINDS = {
  grama: { stiffness: 1.0, maxBend: 0.6, phaseFreq: 1.5 },
  galho: { stiffness: 3.0, maxBend: 0.25, phaseFreq: 0.8 },
  folha: { stiffness: 0.5, maxBend: 0.9, phaseFreq: 3.0 },
  capa: { stiffness: 0.4, maxBend: 1.2, phaseFreq: 2.0 },
};
function sampleFor(wind, kind, x, y, z, t) {
  const k = SAMPLER_KINDS[kind] || SAMPLER_KINDS.grama;
  const v = wind.sample(x, y, z, t);
  const sp = Math.hypot(v.x, v.y);
  const bend = Math.min(k.maxBend, (sp / MAX_SPEED) * k.maxBend * 2 / k.stiffness);
  const phase = hash(wind.seed, Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4), 7) * Math.PI * 2;
  const flutter = Math.min(1, (sp / MAX_SPEED) / k.stiffness) * (0.5 + 0.5 * Math.sin(t * k.phaseFreq * Math.PI * 2 + phase));
  return { dir: sp === 0 ? { x: 0, y: 0 } : { x: v.x / sp, y: v.y / sp }, speed: sp, bend, flutter };
}
const createSampler = (wind, kind) => (x, y, z, t) => sampleFor(wind, kind, x, y, z, t);

module.exports = { WEATHER_STRENGTH, BIOME_MULT, MAX_SPEED, HEIGHT_GAIN, GUST_PERIOD, GUST_AMPLITUDE, TURB_SCALE, noise4, WindManager, SAMPLER_KINDS, sampleFor, createSampler };
