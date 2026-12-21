'use strict';
// Superfícies de terreno (puro). Valores PROVISÓRIOS (ajustar em playtest).
// friction 0..1+ (1 = normal); speed = multiplicador de velocidade; staminaCost = multiplicador de gasto de estamina ao mover.
const SURFACES = {
  grama: { id: 'grama', friction: 1.0, speed: 1.0, staminaCost: 1.0, sound: 'SFX_STEP_GRASS', particle: 'VFX_STEP_GRASS', resistance: 0 },
  terra: { id: 'terra', friction: 0.95, speed: 1.0, staminaCost: 1.0, sound: 'SFX_STEP_DIRT', particle: 'VFX_STEP_DUST', resistance: 0 },
  pedra: { id: 'pedra', friction: 1.1, speed: 1.0, staminaCost: 0.95, sound: 'SFX_STEP_STONE', particle: 'VFX_STEP_CHIP', resistance: 0 },
  madeira: { id: 'madeira', friction: 0.9, speed: 1.0, staminaCost: 0.95, sound: 'SFX_STEP_WOOD', particle: 'VFX_STEP_SPLINTER', resistance: 0 },
  lama: { id: 'lama', friction: 0.6, speed: 0.7, staminaCost: 1.5, sound: 'SFX_STEP_MUD', particle: 'VFX_STEP_MUD', resistance: 0.3 },
  neve: { id: 'neve', friction: 0.7, speed: 0.8, staminaCost: 1.35, sound: 'SFX_STEP_SNOW', particle: 'VFX_STEP_SNOW', resistance: 0.2 },
  areia: { id: 'areia', friction: 0.8, speed: 0.85, staminaCost: 1.3, sound: 'SFX_STEP_SAND', particle: 'VFX_STEP_SAND', resistance: 0.15 },
  agua: { id: 'agua', friction: 0.4, speed: 0.6, staminaCost: 1.6, sound: 'SFX_STEP_WATER', particle: 'VFX_SPLASH', resistance: 0.5 },
};
const WET_FRICTION_MULT = 0.8;   // chuva/molhado
const ICE_FRICTION = 0.15;       // gelo
const SLIP_FRICTION = 0.5;       // abaixo disso, escorrega acima de SLIP_SPEED
const SLIP_SPEED = 4;            // m/s
const SLOPE_STAMINA = 1.5;       // x por unidade de inclinação (tan)

function getSurface(id) { return SURFACES[id] || SURFACES.terra; }
// Superfície efetiva: chuva sobre terra/areia vira lama; temperatura < 0 sobre grama/terra vira neve.
function resolveSurface(id, { weather = 'clear', temperature = 15 } = {}) {
  if ((weather === 'rain' || weather === 'storm') && (id === 'terra' || id === 'areia')) return 'lama';
  if (temperature < 0 && (id === 'grama' || id === 'terra')) return 'neve';
  return SURFACES[id] ? id : 'terra';
}
function effectiveFriction(id, { wet = false, frozen = false } = {}) {
  if (frozen) return ICE_FRICTION;
  const s = getSurface(id);
  return s.friction * (wet && id !== 'agua' ? WET_FRICTION_MULT : 1);
}
const speedMultiplier = (id) => getSurface(id).speed;
// Gasto de estamina por segundo movendo: base x custo da superfície x inclinação.
function staminaDrain(id, base, { slope = 0 } = {}) { return base * getSurface(id).staminaCost * (1 + Math.max(0, slope) * SLOPE_STAMINA); }
const canSlip = (id, speed, opts) => effectiveFriction(id, opts) < SLIP_FRICTION && speed > SLIP_SPEED;
function footstep(id) { const s = getSurface(id); return { sound: s.sound, particle: s.particle }; }

module.exports = { SURFACES, WET_FRICTION_MULT, ICE_FRICTION, SLIP_FRICTION, SLIP_SPEED, SLOPE_STAMINA, getSurface, resolveSurface, effectiveFriction, speedMultiplier, staminaDrain, canSlip, footstep };
