'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/water');
const lake = (o = {}) => W.createVolume({ id: 'lago', bounds: { minX: 0, maxX: 20, minY: 0, maxY: 20 }, surfaceZ: 0, floorZ: -4, ...o });
const step = (sw, v, pos, secs, intent, dt = 0.1) => { let r; for (let i = 0; i < Math.round(secs / dt); i++) r = W.updateSwimmer(sw, dt, pos, v, intent); return r; };

test('estados: fora -> entrando -> rasa -> nadando -> submerso -> saindo -> fora', () => {
  const v = lake(), sw = W.createSwimmer();
  assert.equal(W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: 1 }, v).state, 'fora');
  assert.equal(W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: -0.3 }, v).state, 'entrando');
  assert.equal(step(sw, v, { x: 5, y: 5, z: -0.3 }, 0.6).state, 'rasa');
  assert.equal(step(sw, v, { x: 5, y: 5, z: -1.2 }, 0.2).state, 'nadando'); // cintura submersa
  assert.equal(step(sw, v, { x: 5, y: 5, z: -2.5 }, 0.2).state, 'submerso');
  assert.equal(step(sw, v, { x: 5, y: 5, z: -2.5 }, 0.2, { dive: true }).state, 'mergulho');
  assert.equal(W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: 1 }, v).state, 'saindo');
  assert.equal(step(sw, v, { x: 5, y: 5, z: 1 }, 0.6).state, 'fora');
});

test('fôlego consome submerso, recupera na superfície e afoga ao zerar', () => {
  const v = lake(), sw = W.createSwimmer();
  step(sw, v, { x: 5, y: 5, z: -3 }, 1); // transição
  const r = step(sw, v, { x: 5, y: 5, z: -3 }, 5);
  assert.ok(r.breath < W.MAX_BREATH - 4 && r.breath > W.MAX_BREATH - 7);
  const up = step(sw, v, { x: 5, y: 5, z: -1.2 }, 2);
  assert.ok(up.breath > r.breath);
  let dmg = 0; sw.breath = 0.2;
  for (let i = 0; i < 30; i++) dmg += W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: -3 }, v).damage;
  assert.ok(dmg > 5 && dmg < 20);
});

test('equipamento pesado reduz velocidade e afunda; água fria e correnteza', () => {
  assert.ok(W.swimSpeed({ equipWeight: 80, capacity: 100 }) < W.swimSpeed({ equipWeight: 0, capacity: 100 }));
  assert.equal(W.sinksWith(130, 100), true); assert.equal(W.sinksWith(50, 100), false);
  const v = lake({ temperature: 2, current: { x: 1, y: 0 } }), sw = W.createSwimmer();
  step(sw, v, { x: 5, y: 5, z: -1.2 }, 1);
  const r = step(sw, v, { x: 5, y: 5, z: -1.2 }, 1);
  assert.ok(r.damage > 0); assert.equal(r.drift.x, 1); assert.ok(r.staminaCost > 0);
});

test('lago congela em N segundos, só então suporta o herói e derrete', () => {
  const v = lake({ temperature: -2 }), sw = W.createSwimmer({ weight: 80, equipWeight: 20 });
  const need = W.requiredIce(100);
  assert.equal(W.canWalkOn(v, 100), false);
  let t = 0;
  while (!W.canWalkOn(v, 100) && t < 60) { W.stepIce(v, 0.1, { ice: 1 }); t += 0.1; }
  assert.ok(Math.abs(t - need / W.FREEZE_RATE) < 0.3, `t=${t}`);
  assert.ok(t > 2 && t < 10);
  const before = W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: 0 }, v);
  assert.equal(before.onIce, true); assert.equal(before.state, 'fora');
  // calor derrete e o herói cai na água
  v.temperature = 5;
  for (let i = 0; i < 400 && W.canWalkOn(v, 100); i++) W.stepIce(v, 0.1, { heat: 1 });
  assert.equal(W.canWalkOn(v, 100), false);
  assert.equal(W.updateSwimmer(sw, 0.1, { x: 5, y: 5, z: -0.5 }, v).onIce, false);
});

test('gelo fino não suporta carga maior; fora do lago é fora', () => {
  const v = lake({ iceThickness: 0.1 });
  assert.equal(W.canWalkOn(v, 20), true); assert.equal(W.canWalkOn(v, 200), false);
  assert.equal(W.updateSwimmer(W.createSwimmer(), 0.1, { x: 50, y: 50, z: -1 }, v).state, 'fora');
  assert.equal(W.depthAt(v, 5, 5), 4);
});
