'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/wind');
const E = require('../src/environment');

test('determinístico por seed; seeds diferentes divergem', () => {
  const a = new W.WindManager({ seed: 5, strength: 0.5 }), b = new W.WindManager({ seed: 5, strength: 0.5 }), c = new W.WindManager({ seed: 9, strength: 0.5 });
  assert.deepEqual(a.sample(3, 4, 1, 12.3), b.sample(3, 4, 1, 12.3));
  assert.notDeepEqual(a.sample(3, 4, 1, 12.3), c.sample(3, 4, 1, 12.3));
});

test('direção base e rajadas variam no tempo; tempestade tem mais turbulência', () => {
  const w = new W.WindManager({ seed: 1, direction: 0, strength: 0.5 });
  const speeds = []; for (let t = 0; t < 60; t += 0.5) speeds.push(w.sample(0, 0, 0, t).x);
  assert.ok(Math.max(...speeds) - Math.min(...speeds) > 0.5);
  assert.ok(speeds.reduce((s, v) => s + v, 0) / speeds.length > 0);
  const spread = (storm) => { const m = new W.WindManager({ seed: 1, direction: 0, strength: 0.5, storm }); const ys = []; for (let t = 0; t < 60; t += 0.5) ys.push(m.sample(0, 0, 0, t).y); return Math.max(...ys) - Math.min(...ys); };
  assert.ok(spread(true) > spread(false));
});

test('altura, bioma e clima alteram a força; caverna sem vento', () => {
  const w = new W.WindManager({ seed: 1, strength: 0.4 });
  assert.ok(w.strengthAt(20) > w.strengthAt(0));
  w.setConditions({ biome: 'floresta' }); const f = w.strengthAt(0);
  w.setConditions({ biome: 'montanha' }); assert.ok(w.strengthAt(0) > f);
  w.setConditions({ biome: 'caverna' }); assert.equal(w.sample(0, 0, 0, 3).speed, 0);
  const s = new W.WindManager({ seed: 1, weather: 'storm' }); const c = new W.WindManager({ seed: 1, weather: 'clear' });
  assert.ok(s.strengthAt(0) > c.strengthAt(0));
});

test('sincroniza com o ambiente e vento mágico local expira', () => {
  const env = E.createEnvironment({ seed: 3 });
  const w = new W.WindManager({ seed: 3 }); w.syncEnvironment(env, 'campo');
  assert.equal(w.weather, env.weather);
  const calm = new W.WindManager({ seed: 3, strength: 0 });
  assert.equal(calm.sample(0, 0, 0, 1).speed, 0);
  calm.addMagicWind({ id: 'm', x: 0, y: 0, radius: 5, direction: Math.PI / 2, strength: 0.5, until: 10 });
  const v = calm.sample(1, 0, 0, 2);
  assert.ok(v.y > 1 && Math.abs(v.x) < 1e-9);
  assert.equal(calm.sample(20, 0, 0, 2).speed, 0); // fora do raio
  assert.equal(calm.sample(1, 0, 0, 11).speed, 0); // expirou
});

test('amostradores de grama/galho/folha/capa', () => {
  const w = new W.WindManager({ seed: 2, direction: 0, strength: 0.6 });
  const g = W.createSampler(w, 'grama')(2, 2, 0, 5), b = W.createSampler(w, 'galho')(2, 2, 0, 5), l = W.sampleFor(w, 'folha', 2, 2, 0, 5);
  assert.ok(g.bend > b.bend); assert.ok(l.bend > g.bend * 0.5);
  assert.ok(g.flutter >= 0 && g.flutter <= 1);
  assert.ok(g.dir.x > 0.5);
  assert.ok(W.sampleFor(w, 'capa', 0, 0, 1, 2).speed > 0);
});
