'use strict';
// Posição 2D (metros). Entidade: { pos: { x, y }, facing?: { x, y } }. Sem `facing`, a entidade encara quem se aproxima.
// Provisórios (docs/STATUS.md): atrás do alvo = 1.5 m; piscar (Fenda Dimensional) = até 10 m, recuo padrão 5 m.
const BEHIND_DISTANCE = 1.5;
const BLINK_MAX = 10;
const BLINK_DEFAULT_RETREAT = 5;

const has = (e) => !!(e && e.pos && Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inRadius = (center, e, r) => has(e) && dist(center, e.pos) <= r;

function unit(v, fallback) {
  const len = Math.hypot(v.x, v.y);
  return len === 0 ? fallback : { x: v.x / len, y: v.y / len };
}

// Ponto atrás de `target` (oposto ao lado que ele encara), a `d` metros.
function behindOf(target, from, d = BEHIND_DISTANCE) {
  const face = target.facing && (target.facing.x || target.facing.y)
    ? unit(target.facing, { x: 1, y: 0 })
    : unit({ x: from.x - target.pos.x, y: from.y - target.pos.y }, { x: 1, y: 0 });
  return { x: target.pos.x - face.x * d, y: target.pos.y - face.y * d };
}

function teleportBehind(caster, target, d = BEHIND_DISTANCE) {
  if (!has(caster) || !has(target)) return { ok: false, reason: 'sem_posicao' };
  const from = { ...caster.pos };
  caster.pos = behindOf(target, caster.pos, d);
  return { ok: true, from, to: { ...caster.pos } };
}

// Teletransporte curto: vai até `dest`, limitado a `max` metros de distância do ponto de partida.
function blink(entity, dest, max = BLINK_MAX) {
  if (!has(entity)) return { ok: false, reason: 'sem_posicao' };
  const from = { ...entity.pos };
  const d = dist(from, dest);
  const k = d > max ? max / d : 1;
  entity.pos = { x: from.x + (dest.x - from.x) * k, y: from.y + (dest.y - from.y) * k };
  return { ok: true, from, to: { ...entity.pos }, clamped: d > max };
}

// Destino padrão sem ponto escolhido: recua em linha reta, afastando-se do alvo.
function retreatPoint(entity, away, d = BLINK_DEFAULT_RETREAT) {
  const dir = unit({ x: entity.pos.x - away.x, y: entity.pos.y - away.y }, { x: -1, y: 0 });
  return { x: entity.pos.x + dir.x * d, y: entity.pos.y + dir.y * d };
}

module.exports = { BEHIND_DISTANCE, BLINK_MAX, BLINK_DEFAULT_RETREAT, has, dist, inRadius, behindOf, teleportBehind, blink, retreatPoint };
