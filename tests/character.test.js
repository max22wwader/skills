'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/character');
const run = (ch, cmd, n, env, dt = 0.05) => { for (let i = 0; i < n; i++) C.stepCharacter(ch, cmd, dt, env); return ch; };

test('acelera até a velocidade de caminhada e define facing', () => {
  const c = run(C.createCharacter(), { move: { x: 0, y: 1 } }, 20);
  assert.ok(Math.abs(c.vel.y - C.WALK_SPEED) < 1e-9);
  assert.deepEqual(c.facing, { x: 0, y: 1 });
  assert.equal(c.state, 'walk');
});

test('correr é mais rápido que andar', () => {
  const c = run(C.createCharacter(), { move: { x: 1, y: 0 }, run: true }, 40);
  assert.ok(Math.abs(c.vel.x - C.RUN_SPEED) < 1e-9);
  assert.equal(c.state, 'run');
});

test('ao soltar o comando desacelera (não para de imediato) e mantém facing', () => {
  const c = run(C.createCharacter(), { move: { x: -1, y: 0 }, run: true }, 40);
  C.stepCharacter(c, { move: { x: 0, y: 0 } }, 0.05);
  assert.ok(c.vel.x < 0 && c.vel.x > -C.RUN_SPEED);
  assert.deepEqual(c.facing, { x: -1, y: 0 });
  run(c, {}, 40);
  assert.equal(c.vel.x, 0);
  assert.equal(c.state, 'idle');
});

test('diagonal normalizada e determinismo', () => {
  const a = run(C.createCharacter(), { move: { x: 1, y: 1 } }, 30);
  const b = run(C.createCharacter(), { move: { x: 1, y: 1 } }, 30);
  assert.deepEqual(a, b);
  assert.ok(Math.abs(Math.hypot(a.vel.x, a.vel.y) - C.WALK_SPEED) < 1e-9);
});

test('terreno reduz velocidade (lama 0.6, água 0.5, número e função)', () => {
  const mud = run(C.createCharacter(), { move: { x: 1, y: 0 } }, 30, { terrain: 'mud' });
  const water = run(C.createCharacter(), { move: { x: 1, y: 0 } }, 30, { terrain: 'water' });
  assert.ok(Math.abs(mud.vel.x - C.WALK_SPEED * 0.6) < 1e-9);
  assert.ok(Math.abs(water.vel.x - C.WALK_SPEED * 0.5) < 1e-9);
  const fn = run(C.createCharacter(), { move: { x: 1, y: 0 } }, 30, { terrain: () => 0.25 });
  assert.ok(Math.abs(fn.vel.x - C.WALK_SPEED * 0.25) < 1e-9);
});

test('colisão com retângulo e círculo bloqueia', () => {
  const rect = run(C.createCharacter(), { move: { x: 1, y: 0 } }, 100, { colliders: [{ type: 'rect', x: 3, y: -1, w: 1, h: 2 }] });
  assert.ok(rect.pos.x <= 3 - C.RADIUS + 1e-9);
  const circ = run(C.createCharacter(), { move: { x: 1, y: 0 } }, 100, { colliders: [{ type: 'circle', x: 3, y: 0, r: 0.5 }] });
  assert.ok(circ.pos.x <= 3 - 0.5 - C.RADIUS + 1e-9);
});

test('limites do mapa', () => {
  const c = run(C.createCharacter(), { move: { x: 1, y: 1 }, run: true }, 200, { bounds: { minX: 0, minY: 0, maxX: 10, maxY: 5 } });
  assert.ok(Math.abs(c.pos.x - (10 - C.RADIUS)) < 1e-9);
  assert.ok(Math.abs(c.pos.y - (5 - C.RADIUS)) < 1e-9);
});

test('pulo sobe, cai e volta ao chão', () => {
  const c = C.createCharacter();
  C.stepCharacter(c, { jump: true }, 0.05);
  assert.equal(c.state, 'jump');
  const seen = new Set();
  for (let i = 0; i < 60; i++) { C.stepCharacter(c, {}, 0.05); seen.add(c.state); }
  assert.ok(seen.has('fall'));
  assert.equal(c.z, 0);
  assert.equal(c.state, 'idle');
});
