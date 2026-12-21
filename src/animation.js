'use strict';
// Máquina de estados de animação (pura, passo fixo; separada da lógica de combate).
// anim: { state, time (s no estado), progress 0..1, lastFacing }.
// Valores PROVISÓRIOS (ajustar com as animações reais):
//   duração mínima (s): turn 0.2 | jump 0.15 | land 0.15 | interact 0.6 | cast 0.5 | hurt 0.3 | death 1.0 | demais 0
//   Estados "únicos" (turn, land, interact, cast, hurt) voltam sozinhos para idle ao fim da duração.
//   hurt e death ignoram o tempo mínimo do estado atual (interrompem; hurt interrompe cast).
//   Limiares de velocidade: idle < 0.05 m/s; run acima de 3.0 m/s; turn se a direção inverte (dot < -0.5) com velocidade > 1.0 m/s.
const STATES = ['idle', 'walk', 'run', 'turn', 'jump', 'fall', 'land', 'interact', 'cast', 'hurt', 'death'];
const MIN_TIME = { turn: 0.2, jump: 0.15, land: 0.15, interact: 0.6, cast: 0.5, hurt: 0.3, death: 1.0 };
const ONE_SHOT = new Set(['turn', 'land', 'interact', 'cast', 'hurt']);
const IDLE_SPEED = 0.05;
const RUN_SPEED_MIN = 3.0;
const TURN_SPEED_MIN = 1.0;
const TURN_DOT = -0.5;

const TRANSITIONS = {
  idle: ['walk', 'run', 'turn', 'jump', 'fall', 'interact', 'cast', 'hurt', 'death'],
  walk: ['idle', 'run', 'turn', 'jump', 'fall', 'interact', 'cast', 'hurt', 'death'],
  run: ['idle', 'walk', 'turn', 'jump', 'fall', 'cast', 'hurt', 'death'],
  turn: ['idle', 'walk', 'run', 'jump', 'fall', 'cast', 'hurt', 'death'],
  jump: ['fall', 'land', 'hurt', 'death'],
  fall: ['land', 'hurt', 'death'],
  land: ['idle', 'walk', 'run', 'jump', 'hurt', 'death'],
  interact: ['idle', 'hurt', 'death'],
  cast: ['idle', 'hurt', 'death'],
  hurt: ['idle', 'walk', 'run', 'hurt', 'cast', 'fall', 'death'],
  death: [],
};

const PRIORITY = new Set(['hurt', 'death']);

function createAnimation(state = 'idle') {
  return { state, time: 0, progress: 0, lastFacing: null };
}

function canTransition(from, to) {
  return !!TRANSITIONS[from] && TRANSITIONS[from].includes(to);
}

function requestState(anim, next) {
  if (!STATES.includes(next)) return { ok: false, reason: 'estado_invalido' };
  if (anim.state === 'death') return { ok: false, reason: 'terminal' };
  if (next === anim.state && !(next === 'hurt')) return { ok: false, reason: 'mesmo_estado' };
  if (!canTransition(anim.state, next)) return { ok: false, reason: 'transicao_proibida' };
  const min = MIN_TIME[anim.state] || 0;
  if (!PRIORITY.has(next) && anim.time < min) return { ok: false, reason: 'tempo_minimo' };
  anim.state = next;
  anim.time = 0;
  anim.progress = 0;
  return { ok: true };
}

function updateAnimation(anim, char, dt) {
  if (anim.state === 'death') {
    anim.time += dt;
    anim.progress = Math.min(1, anim.time / MIN_TIME.death);
    return anim;
  }
  anim.time += dt;
  const dur = MIN_TIME[anim.state] || 0;
  anim.progress = dur > 0 ? Math.min(1, anim.time / dur) : 0;

  const vel = (char && char.vel) || { x: 0, y: 0 };
  const speed = Math.hypot(vel.x, vel.y);
  const airborne = !!char && (char.z > 0 || char.vz > 0);

  // ar / queda / aterrissagem
  if (char && airborne) {
    if (char.vz > 0 && anim.state !== 'jump') requestState(anim, 'jump');
    else if (char.vz <= 0 && anim.state !== 'fall') requestState(anim, 'fall');
    if (anim.state === 'jump' && char.vz <= 0) requestState(anim, 'fall');
    return anim;
  }
  if (anim.state === 'jump' || anim.state === 'fall') {
    requestState(anim, 'land');
    return anim;
  }

  // estados únicos terminam sozinhos
  if (ONE_SHOT.has(anim.state)) {
    if (anim.time >= dur) requestState(anim, 'idle');
    else return anim;
  }

  // turn: inversão brusca de direção
  const f = char && char.facing;
  if (f && anim.lastFacing && speed > TURN_SPEED_MIN && ['walk', 'run'].includes(anim.state)) {
    if (f.x * anim.lastFacing.x + f.y * anim.lastFacing.y < TURN_DOT) {
      anim.lastFacing = { x: f.x, y: f.y };
      requestState(anim, 'turn');
      return anim;
    }
  }
  if (f) anim.lastFacing = { x: f.x, y: f.y };

  // locomoção por velocidade
  if (['idle', 'walk', 'run', 'land', 'turn', 'hurt'].includes(anim.state)) {
    const want = speed < IDLE_SPEED ? 'idle' : speed > RUN_SPEED_MIN ? 'run' : 'walk';
    if (want !== anim.state) requestState(anim, want);
  }
  return anim;
}

module.exports = { STATES, MIN_TIME, TRANSITIONS, createAnimation, canTransition, requestState, updateAnimation };
