'use strict';
const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/terrainMoves');

test('gradiente de rampa: grau e direção morro acima', () => {
  const ramp = (x) => 0.5 * x; // sobe 0,5 m por metro em x
  const g = T.gradientAt(ramp, 0, 0);
  assert.ok(Math.abs(g.grade - 0.5) < 1e-6);
  assert.ok(Math.abs(g.up.x - 1) < 1e-6 && Math.abs(g.up.y) < 1e-6);
});

test('gradiente de terreno plano é zero e não gera direção', () => {
  const g = T.gradientAt(() => 3, 1, 1);
  assert.strictEqual(g.grade, 0);
  assert.deepStrictEqual(g.up, { x: 0, y: 0 });
});

test('nado só com água acima de SWIM_DEPTH', () => {
  assert.strictEqual(T.isSwimming(-3.6, -3.1), false);
  assert.strictEqual(T.isSwimming(-4.6, -3.6), true);
  assert.strictEqual(T.waterDepth(-2, -3.6), 0);
});

test('prioridade: nado > escalada > deslize > andar', () => {
  const base = { grade: 2, groundZ: -4.6, waterZ: -3.6, wantsForward: true, stamina: 50 };
  assert.strictEqual(T.terrainMode(base), 'swim');
  assert.strictEqual(T.terrainMode({ ...base, groundZ: 1 }), 'climb');
  assert.strictEqual(T.terrainMode({ ...base, groundZ: 1, wantsForward: false }), 'slide');
  assert.strictEqual(T.terrainMode({ ...base, groundZ: 1, wantsForward: false, grade: 0.2 }), 'walk');
  assert.strictEqual(T.terrainMode({ ...base, groundZ: 1, stamina: 0 }), 'slide');
});

test('escalada exige estamina e drena por segundo', () => {
  const ok = T.stepClimb(20, 0.5);
  assert.strictEqual(ok.ok, true);
  assert.ok(Math.abs(ok.cost - T.CLIMB_COST * 0.5) < 1e-9);
  const dry = T.stepClimb(3, 0.5);
  assert.strictEqual(dry.ok, false);
  assert.strictEqual(dry.speed, 0);
});

test('deslize acelera morro abaixo e respeita o limite', () => {
  let v = { x: 0, y: 0 };
  const down = { x: 1, y: 0 };
  for (let i = 0; i < 200; i++) v = T.stepSlide(v, down, 1.5, 0.05);
  assert.ok(v.x > 0 && Math.abs(v.y) < 1e-9, 'vai na direção morro abaixo');
  assert.ok(Math.hypot(v.x, v.y) <= T.SLIDE_MAX + 1e-9, 'não passa de SLIDE_MAX');
});

test('deslize para quando o declive suaviza', () => {
  let v = { x: 4, y: 0 };
  for (let i = 0; i < 400; i++) v = T.stepSlide(v, { x: 1, y: 0 }, 0.1, 0.05);
  assert.deepStrictEqual(v, { x: 0, y: 0 });
});
