'use strict';
// Ambiente (puro, passo fixo, sem aleatoriedade global): ciclo dia/noite, clima e vento compartilhado.
// env: { seed, time (s), hour 0-24, phase, light 0..1, weather, wind:{direction rad, strength 0..1} }.
// Todo sorteio usa mulberry32 com semente: mesmo seed => mesma sequência, independente do dt usado.
// Valores PROVISÓRIOS (ajustar em playtest):
//   Dia = 1200 s (configurável: dayLength); hora inicial 8 (startHour).
//   Fases: dawn 5-7h | day 7-18h | dusk 18-20h | night 20-5h.
//   Luz: night 0.15; dawn sobe 0.15->1; day 1; dusk desce 1->0.15. Clima reduz a luz (cloudy x0.85, rain x0.7, storm x0.5, fog x0.75).
//   Clima: cadeia de Markov sorteada a cada weatherInterval = 120 s (começa em 'clear'); matriz em WEATHER_CHAIN.
//   Vento: ruído de valor determinístico (direção muda a cada ~90 s, força a cada ~45 s) + base do clima
//          (clear 0.2, cloudy 0.35, rain 0.5, storm 0.9, fog 0.1), força suavizada (1/s = 0.5).
//   windHint = alinhamento (cos, só positivo) entre o vento e a direção do objetivo x força do vento.
const PHASES = { dawn: [5, 7], day: [7, 18], dusk: [18, 20] };
const NIGHT_LIGHT = 0.15;
const WEATHERS = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
const WEATHER_CHAIN = {
  clear: { clear: 0.6, cloudy: 0.25, rain: 0.05, storm: 0.0, fog: 0.1 },
  cloudy: { clear: 0.25, cloudy: 0.35, rain: 0.25, storm: 0.05, fog: 0.1 },
  rain: { clear: 0.1, cloudy: 0.3, rain: 0.35, storm: 0.2, fog: 0.05 },
  storm: { clear: 0.0, cloudy: 0.3, rain: 0.5, storm: 0.2, fog: 0.0 },
  fog: { clear: 0.3, cloudy: 0.3, rain: 0.1, storm: 0.0, fog: 0.3 },
};
const WEATHER_LIGHT = { clear: 1, cloudy: 0.85, rain: 0.7, storm: 0.5, fog: 0.75 };
const WIND_BASE = { clear: 0.2, cloudy: 0.35, rain: 0.5, storm: 0.9, fog: 0.1 };
const WEATHER_INTERVAL = 120;
const DIR_PERIOD = 90;
const STR_PERIOD = 45;
const WIND_SMOOTH = 0.5;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hashRand = (seed, salt, i) => mulberry32((seed ^ Math.imul(salt, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA6B)) >>> 0)();
function valueNoise(seed, salt, t) {
  const i = Math.floor(t), f = t - i;
  const s = f * f * (3 - 2 * f);
  const a = hashRand(seed, salt, i), b = hashRand(seed, salt, i + 1);
  return a + (b - a) * s;
}

function hourToPhase(h) {
  for (const [name, [a, b]] of Object.entries(PHASES)) if (h >= a && h < b) return name;
  return 'night';
}

function baseLight(h) {
  if (h >= 7 && h < 18) return 1;
  if (h >= 5 && h < 7) return NIGHT_LIGHT + (1 - NIGHT_LIGHT) * ((h - 5) / 2);
  if (h >= 18 && h < 20) return 1 - (1 - NIGHT_LIGHT) * ((h - 18) / 2);
  return NIGHT_LIGHT;
}

function nextWeather(current, rng) {
  const row = WEATHER_CHAIN[current];
  let r = rng(), acc = 0;
  for (const w of WEATHERS) { acc += row[w]; if (r < acc) return w; }
  return current;
}

// O rng é um fechamento e não sobrevive a JSON: se faltar, reconstrói pela semente repetindo os sorteios já feitos.
function ensureRng(env) {
  if (typeof env._weatherRng === 'function') return;
  env._weatherRng = mulberry32((env.seed ^ 0xA5A5A5A5) >>> 0);
  for (let i = 1; i < env._weatherSeq.length; i++) nextWeather(env._weatherSeq[i - 1], env._weatherRng);
}

function weatherAt(env, index) {
  ensureRng(env);
  // sequência pura: o k-ésimo estado depende só do seed (cache em env)
  while (env._weatherSeq.length <= index) {
    const prev = env._weatherSeq[env._weatherSeq.length - 1];
    env._weatherSeq.push(nextWeather(prev, env._weatherRng));
  }
  return env._weatherSeq[index];
}

function computeWind(env, dtSmooth) {
  const t = env.time;
  const dir = valueNoise(env.seed, 1, t / DIR_PERIOD) * Math.PI * 2;
  const base = WIND_BASE[env.weather];
  const target = clamp01(base + (valueNoise(env.seed, 2, t / STR_PERIOD) - 0.5) * 0.3);
  const k = dtSmooth == null ? 1 : 1 - Math.exp(-WIND_SMOOTH * dtSmooth);
  env.wind = { direction: dir, strength: env.wind.strength + (target - env.wind.strength) * k };
}

function refresh(env) {
  const day = env.dayLength;
  env.hour = (((env.startHour + (env.time / day) * 24) % 24) + 24) % 24;
  env.phase = hourToPhase(env.hour);
  env.light = clamp01(baseLight(env.hour) * WEATHER_LIGHT[env.weather]);
}

function createEnvironment({ seed = 1, dayLength = 1200, startHour = 8, weatherInterval = WEATHER_INTERVAL } = {}) {
  const env = {
    seed: seed >>> 0, dayLength, startHour, weatherInterval, time: 0, weather: 'clear',
    wind: { direction: 0, strength: 0 }, hour: 0, phase: 'day', light: 1,
    _weatherRng: mulberry32((seed ^ 0xA5A5A5A5) >>> 0), _weatherSeq: ['clear'],
  };
  refresh(env);
  computeWind(env, null);
  return env;
}

function stepEnvironment(env, dt) {
  env.time += dt;
  env.weather = weatherAt(env, Math.floor(env.time / env.weatherInterval));
  refresh(env);
  computeWind(env, dt);
  return env;
}

// 0..1: quanto o vento sopra na direção do objetivo (vento favorável = pista diegética de navegação).
function windHint(env, from, goal) {
  const dx = goal.x - from.x, dy = goal.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return 0;
  const cos = (Math.cos(env.wind.direction) * dx + Math.sin(env.wind.direction) * dy) / d;
  return clamp01(Math.max(0, cos) * env.wind.strength);
}

// 0..1: inclinação da vegetação em `pos` (força do vento com leve variação espacial/temporal).
function bendFactor(env, pos) {
  const wobble = 0.85 + 0.15 * Math.sin(env.time * 1.7 + pos.x * 0.9 + pos.y * 1.3);
  return clamp01(env.wind.strength * wobble);
}

module.exports = { WEATHERS, WEATHER_CHAIN, mulberry32, createEnvironment, stepEnvironment, windHint, bendFactor, hourToPhase };
