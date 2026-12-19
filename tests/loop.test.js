'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/loop');

function run(fps, seconds) {
  const lp = L.createLoop();
  let n = 0;
  const frames = Math.round(fps * seconds);
  for (let i = 0; i < frames; i++) L.advance(lp, 1 / fps, () => n++);
  return n;
}
test('mesmo tempo simulado com FPS 15, 60 e 144 dá o mesmo número de passos (±1)', () => {
  const r = [15, 60, 144].map(f => run(f, 10));
  assert.ok(Math.abs(r[0] - 300) <= 1 && Math.abs(r[1] - 300) <= 1 && Math.abs(r[2] - 300) <= 1, r.join());
});
test('espiral da morte: dt enorme é limitado por maxFrame', () => {
  const lp = L.createLoop();
  let n = 0;
  L.advance(lp, 100, () => n++);
  assert.ok(n <= Math.ceil(0.25 / (1 / 30)));
});
test('alpha de interpolação em [0,1)', () => {
  const lp = L.createLoop();
  const a = L.advance(lp, 1 / 60, () => {});
  assert.ok(a > 0.45 && a < 0.55);
});
test('pausa não acumula tempo parado', () => {
  const lp = L.createLoop();
  L.pause(lp);
  let n = 0;
  for (let i = 0; i < 100; i++) L.advance(lp, 0.1, () => n++);
  assert.strictEqual(n, 0);
  L.resume(lp);
  L.advance(lp, 1 / 30, () => n++);
  assert.strictEqual(n, 1);
});
