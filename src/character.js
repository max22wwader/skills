'use strict';
// Controlador de personagem 2D (metros, passo fixo, puro, sem DOM/engine).
// char: { pos:{x,y}, vel:{x,y}, facing:{x,y}, state, z, vz, radius }.  `facing` é compatível com src/position.js.
// Valores PROVISÓRIOS (ajustar em playtest):
//   WALK_SPEED 2.0 m/s | RUN_SPEED 4.5 m/s | ACCEL 18 m/s² | DECEL 14 m/s² (ao soltar o comando)
//   JUMP_SPEED 5.0 m/s | GRAVITY 14 m/s² (eixo vertical z, independente do plano) | RADIUS 0.4 m
//   Terreno (multiplicador de velocidade): normal 1.0, grass 1.0, mud 0.6, water 0.5, snow 0.75, sand 0.85
const WALK_SPEED = 2.0;
const RUN_SPEED = 4.5;
const ACCEL = 18;
const DECEL = 14;
const JUMP_SPEED = 5.0;
const GRAVITY = 14;
const RADIUS = 0.4;
const TERRAIN = { normal: 1, grass: 1, mud: 0.6, water: 0.5, snow: 0.75, sand: 0.85 };
const MIN_SPEED = 0.05;

function createCharacter(extra = {}) {
  return { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, facing: { x: 1, y: 0 }, state: 'idle', z: 0, vz: 0, radius: RADIUS, ...extra };
}

function terrainMultiplier(terrain, pos) {
  let t = typeof terrain === 'function' ? terrain(pos) : terrain;
  if (t == null) return 1;
  if (typeof t === 'number') return t >= 0 ? t : 1;
  return TERRAIN[t] ?? 1;
}

function moveToward(v, target, maxDelta) {
  const dx = target.x - v.x, dy = target.y - v.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxDelta || d === 0) return { x: target.x, y: target.y };
  return { x: v.x + (dx / d) * maxDelta, y: v.y + (dy / d) * maxDelta };
}

// Empurra o círculo (pos, r) para fora de um colisor. Retorna a nova posição.
function pushOut(pos, r, c) {
  if (c.type === 'circle') {
    const dx = pos.x - c.x, dy = pos.y - c.y;
    const d = Math.hypot(dx, dy), min = r + c.r;
    if (d >= min) return pos;
    if (d === 0) return { x: pos.x + min, y: pos.y };
    return { x: c.x + (dx / d) * min, y: c.y + (dy / d) * min };
  }
  // rect: { x, y, w, h } (canto mínimo)
  const nx = Math.max(c.x, Math.min(pos.x, c.x + c.w));
  const ny = Math.max(c.y, Math.min(pos.y, c.y + c.h));
  const dx = pos.x - nx, dy = pos.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return pos;
  if (d > 0) return { x: nx + (dx / d) * r, y: ny + (dy / d) * r };
  // centro dentro do retângulo: sai pela face mais próxima
  const left = pos.x - c.x, right = c.x + c.w - pos.x, top = pos.y - c.y, bottom = c.y + c.h - pos.y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: c.x - r, y: pos.y };
  if (m === right) return { x: c.x + c.w + r, y: pos.y };
  if (m === top) return { x: pos.x, y: c.y - r };
  return { x: pos.x, y: c.y + c.h + r };
}

// bounds: { minX, minY, maxX, maxY }
function clampBounds(pos, r, b) {
  if (!b) return pos;
  return {
    x: Math.max(b.minX + r, Math.min(b.maxX - r, pos.x)),
    y: Math.max(b.minY + r, Math.min(b.maxY - r, pos.y)),
  };
}

function stepCharacter(char, command = {}, dt, env = {}) {
  const { terrain, bounds, colliders } = env;
  const mv = command.move || { x: 0, y: 0 };
  const len = Math.hypot(mv.x, mv.y);
  const dir = len > 0 ? { x: mv.x / len, y: mv.y / len } : null;
  const mult = terrainMultiplier(terrain, char.pos);
  const top = (command.run ? RUN_SPEED : WALK_SPEED) * mult;
  const mag = Math.min(1, len);
  const target = dir ? { x: dir.x * top * mag, y: dir.y * top * mag } : { x: 0, y: 0 };
  // acelera ao dar comando; desacelera (em vez de parar) ao soltar ou quando o alvo é mais lento
  const rate = dir && Math.hypot(target.x, target.y) >= Math.hypot(char.vel.x, char.vel.y) ? ACCEL : DECEL;
  let vel = moveToward(char.vel, target, rate * dt);
  if (!dir && Math.hypot(vel.x, vel.y) < MIN_SPEED) vel = { x: 0, y: 0 };
  if (dir) char.facing = { x: dir.x, y: dir.y };

  let pos = { x: char.pos.x + vel.x * dt, y: char.pos.y + vel.y * dt };
  const r = char.radius ?? RADIUS;
  for (const c of colliders || []) pos = pushOut(pos, r, c);
  pos = clampBounds(pos, r, bounds);
  // velocidade efetiva: se bloqueado, remove componente perdida
  vel = { x: (pos.x - char.pos.x) / dt, y: (pos.y - char.pos.y) / dt };
  if (!dt) vel = { x: 0, y: 0 };

  // eixo vertical (pulo)
  let { z, vz } = char;
  const grounded = z <= 0 && vz <= 0;
  if (grounded && command.jump) vz = JUMP_SPEED;
  if (z > 0 || vz > 0) {
    vz -= GRAVITY * dt;
    z += vz * dt;
    if (z <= 0) { z = 0; vz = 0; }
  }

  char.pos = pos;
  char.vel = vel;
  char.z = z;
  char.vz = vz;
  const speed = Math.hypot(vel.x, vel.y);
  char.state = z > 0 ? (vz > 0 ? 'jump' : 'fall') : speed < MIN_SPEED ? 'idle' : (command.run && speed > WALK_SPEED * 1.2 ? 'run' : 'walk');
  return char;
}

module.exports = { WALK_SPEED, RUN_SPEED, ACCEL, DECEL, JUMP_SPEED, GRAVITY, RADIUS, TERRAIN, createCharacter, terrainMultiplier, stepCharacter };
