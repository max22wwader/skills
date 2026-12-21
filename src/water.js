'use strict';
// Água (puro, determinístico). Eixos: x,y horizontais, z altura (m). Valores PROVISÓRIOS (ajustar em playtest):
const BODY_HEIGHT = 1.8;            // m, altura do herói
const WAIST_RATIO = 0.55;           // cintura = pés + altura x ratio
const TRANSITION_TIME = 0.4;        // s em 'entrando'/'saindo'
const MAX_BREATH = 20;              // s de fôlego
const BREATH_RECOVER = 6;           // s de fôlego por s na superfície
const DROWN_DPS = 5;                // hp/s com fôlego zerado
const COLD_TEMP = 8;                // °C: abaixo disso, dano de frio
const COLD_DPS = 0.5;               // hp/s em água fria (nadando/submerso)
const SWIM_SPEED = 2.0;             // m/s
const WADE_SPEED_MULT = 0.75;       // rasa
const DIVE_SPEED = 1.2;             // m/s vertical
const WEIGHT_PENALTY = 0.6;         // perda máx. de velocidade com carga cheia
const SINK_RATIO = 1.2;             // carga/capacidade acima disso: afunda (sem flutuar)
const SWIM_STAMINA = 4;             // estamina/s nadando
const ICE_BASE = 0.05;              // m de espessura mínima
const ICE_PER_KG = 0.0015;          // m extra por kg suportado
const ICE_MAX = 0.6;                // m
const FREEZE_RATE = 0.05;           // m/s com magia de gelo (potência 1)
const MELT_RATE = 0.01;             // m/s derretimento natural (acima de MELT_TEMP)
const MELT_HEAT_RATE = 0.08;        // m/s por unidade de calor (fogo/lava)
const MELT_TEMP = 0;                // °C

// volume: { id, bounds:{minX,maxX,minY,maxY}, surfaceZ, floorZ, current:{x,y}, temperature, iceThickness }
function createVolume(o) {
  return { id: o.id, bounds: o.bounds, surfaceZ: o.surfaceZ ?? 0, floorZ: o.floorZ ?? -3, current: o.current || { x: 0, y: 0 }, temperature: o.temperature ?? 15, iceThickness: o.iceThickness ?? 0 };
}
const contains = (v, x, y) => x >= v.bounds.minX && x <= v.bounds.maxX && y >= v.bounds.minY && y <= v.bounds.maxY;
const depthAt = (v, x, y) => (contains(v, x, y) ? v.surfaceZ - v.floorZ : 0);
const requiredIce = (weight) => ICE_BASE + Math.max(0, weight) * ICE_PER_KG;
const canWalkOn = (v, weight = 0) => v.iceThickness >= requiredIce(weight);
// Congela/derrete. opts: { ice: potência de magia de gelo (0..), heat: calor (0..) }
function stepIce(v, dt, { ice = 0, heat = 0 } = {}) {
  if (ice > 0 && v.temperature <= 30) v.iceThickness += FREEZE_RATE * ice * dt;
  else if (v.temperature > MELT_TEMP || heat > 0) v.iceThickness -= (v.temperature > MELT_TEMP ? MELT_RATE : 0) * dt + MELT_HEAT_RATE * heat * dt;
  v.iceThickness = Math.max(0, Math.min(ICE_MAX, v.iceThickness));
  return v.iceThickness;
}
const swimSpeed = ({ equipWeight = 0, capacity = 100, base = SWIM_SPEED } = {}) => base * (1 - Math.min(1, equipWeight / capacity) * WEIGHT_PENALTY);
const sinksWith = (equipWeight, capacity) => equipWeight / capacity > SINK_RATIO;

// Nadador: estado por pés/cintura/cabeça. pos {x,y,z(pés)}.
function createSwimmer(o = {}) {
  return { state: 'fora', timer: 0, breath: MAX_BREATH, maxBreath: MAX_BREATH, height: o.height ?? BODY_HEIGHT, weight: o.weight ?? 80, equipWeight: o.equipWeight ?? 0, capacity: o.capacity ?? 100, onIce: false };
}
// Retorna { state, depth, onIce, damage, staminaCost, speed, drift:{x,y}, breath }. intent: { dive:boolean }.
function updateSwimmer(sw, dt, pos, vol, intent = {}) {
  const prev = sw.state;
  let raw = 'fora', depth = 0;
  sw.onIce = false;
  if (vol && contains(vol, pos.x, pos.y)) {
    if (vol.iceThickness > 0 && canWalkOn(vol, sw.weight + sw.equipWeight)) { sw.onIce = true; }
    else {
      depth = vol.surfaceZ - pos.z;
      const head = pos.z + sw.height, waist = pos.z + sw.height * WAIST_RATIO;
      if (depth <= 0) raw = 'fora';
      else if (vol.surfaceZ >= head) raw = intent.dive ? 'mergulho' : 'submerso';
      else if (vol.surfaceZ >= waist) raw = 'nadando';
      else raw = 'rasa';
    }
  }
  if (prev === 'entrando' || prev === 'saindo') {
    sw.timer = Math.max(0, sw.timer - dt);
    if (prev === 'entrando' && raw === 'fora') { sw.state = 'fora'; sw.timer = 0; }
    else if (prev === 'saindo' && raw !== 'fora') { sw.state = 'entrando'; sw.timer = TRANSITION_TIME; }
    else sw.state = sw.timer > 0 ? prev : raw;
  } else if (prev === 'fora' && raw !== 'fora') { sw.state = 'entrando'; sw.timer = TRANSITION_TIME; }
  else if (prev !== 'fora' && raw === 'fora') { sw.state = 'saindo'; sw.timer = TRANSITION_TIME; }
  else sw.state = raw;
  const headUnder = sw.state === 'submerso' || sw.state === 'mergulho';
  let damage = 0;
  if (headUnder) { sw.breath = Math.max(0, sw.breath - dt); if (sw.breath === 0) damage += DROWN_DPS * dt; }
  else sw.breath = Math.min(sw.maxBreath, sw.breath + BREATH_RECOVER * dt);
  const swimming = sw.state === 'nadando' || headUnder;
  if (swimming && vol && vol.temperature < COLD_TEMP) damage += COLD_DPS * dt;
  let speed = SWIM_SPEED;
  if (sw.state === 'rasa' || sw.state === 'entrando' || sw.state === 'saindo') speed = SWIM_SPEED * WADE_SPEED_MULT * 1.5;
  else if (swimming) speed = swimSpeed({ equipWeight: sw.equipWeight, capacity: sw.capacity });
  else speed = 0; // fora: velocidade normal controlada por quem chama
  const drift = (sw.state !== 'fora' && vol) ? { x: vol.current.x * (swimming ? 1 : 0.3), y: vol.current.y * (swimming ? 1 : 0.3) } : { x: 0, y: 0 };
  return { state: sw.state, depth: Math.max(0, depth), onIce: sw.onIce, damage, staminaCost: swimming ? SWIM_STAMINA * dt : 0, speed, diveSpeed: DIVE_SPEED, sinks: swimming && sinksWith(sw.equipWeight, sw.capacity), drift, breath: sw.breath };
}

module.exports = { BODY_HEIGHT, TRANSITION_TIME, MAX_BREATH, BREATH_RECOVER, DROWN_DPS, SWIM_SPEED, SINK_RATIO, ICE_BASE, ICE_PER_KG, ICE_MAX, FREEZE_RATE, MELT_RATE, createVolume, contains, depthAt, requiredIce, canWalkOn, stepIce, swimSpeed, sinksWith, createSwimmer, updateSwimmer };
