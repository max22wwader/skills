'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/environment');
const sim = (env, secs, dt) => { const n = Math.round(secs / dt); const out = []; for (let i = 0; i < n; i++) { E.stepEnvironment(env, dt); out.push(env.weather); } return out; };

test('ciclo dia/noite: hora, fase e luz', () => {
  const env = E.createEnvironment({ seed: 1, dayLength: 240, startHour: 0 });
  assert.equal(env.phase, 'night');
  assert.equal(env.light, 0.15);
  E.stepEnvironment(env, 60); // 6h
  assert.equal(env.hour, 6);
  assert.equal(env.phase, 'dawn');
  assert.ok(env.light > 0.15 && env.light <= 1);
  E.stepEnvironment(env, 60); // 12h
  assert.equal(env.phase, 'day');
  E.stepEnvironment(env, 70); // 19.5h
  assert.equal(env.phase, 'dusk');
  E.stepEnvironment(env, 50); // 24h => 0h
  assert.equal(env.hour, 0);
  assert.equal(env.phase, 'night');
});

test('mesmo seed => mesma sequência de clima e vento; seeds distintos divergem', () => {
  const a = E.createEnvironment({ seed: 42 }), b = E.createEnvironment({ seed: 42 }), c = E.createEnvironment({ seed: 7 });
  const sa = sim(a, 6000, 1), sb = sim(b, 6000, 1), sc = sim(c, 6000, 1);
  assert.deepEqual(sa, sb);
  assert.deepEqual(a.wind, b.wind);
  assert.notDeepEqual(sa, sc);
  assert.ok(new Set(sa).size > 2);
  for (const w of sa) assert.ok(E.WEATHERS.includes(w));
});

test('clima independe do dt usado', () => {
  const a = E.createEnvironment({ seed: 5 }), b = E.createEnvironment({ seed: 5 });
  sim(a, 3000, 1); sim(b, 3000, 0.25);
  assert.equal(a.weather, b.weather);
});

test('linhas da cadeia de Markov somam 1', () => {
  for (const row of Object.values(E.WEATHER_CHAIN)) assert.ok(Math.abs(Object.values(row).reduce((s, v) => s + v, 0) - 1) < 1e-9);
});

test('vento: direção/força em faixa e variação suave', () => {
  const env = E.createEnvironment({ seed: 3 });
  let prev = null;
  for (let i = 0; i < 2000; i++) {
    E.stepEnvironment(env, 0.5);
    assert.ok(env.wind.strength >= 0 && env.wind.strength <= 1);
    assert.ok(env.wind.direction >= 0 && env.wind.direction <= Math.PI * 2);
    if (prev) { assert.ok(Math.abs(env.wind.direction - prev.direction) < 0.2); assert.ok(Math.abs(env.wind.strength - prev.strength) < 0.1); }
    prev = { ...env.wind };
  }
});

test('windHint: alinhado > oposto; 0..1', () => {
  const env = E.createEnvironment({ seed: 9 });
  env.wind = { direction: 0, strength: 0.8 };
  const fav = E.windHint(env, { x: 0, y: 0 }, { x: 10, y: 0 });
  const opp = E.windHint(env, { x: 0, y: 0 }, { x: -10, y: 0 });
  const side = E.windHint(env, { x: 0, y: 0 }, { x: 0, y: 10 });
  assert.ok(Math.abs(fav - 0.8) < 1e-9);
  assert.equal(opp, 0);
  assert.ok(Math.abs(side) < 1e-9);
  assert.equal(E.windHint(env, { x: 1, y: 1 }, { x: 1, y: 1 }), 0);
});

test('bendFactor proporcional ao vento e determinístico', () => {
  const env = E.createEnvironment({ seed: 9 });
  env.wind = { direction: 0, strength: 0 };
  assert.equal(E.bendFactor(env, { x: 3, y: 4 }), 0);
  env.wind = { direction: 0, strength: 1 };
  const b = E.bendFactor(env, { x: 3, y: 4 });
  assert.ok(b > 0.7 && b <= 1);
  assert.equal(b, E.bendFactor(env, { x: 3, y: 4 }));
});

test('estado do ambiente sobrevive a JSON e continua a mesma sequência de clima', () => {
  const { createEnvironment, stepEnvironment } = require('../src/environment');
  const a = createEnvironment({ seed: 7 }), b = createEnvironment({ seed: 7 });
  for (let i = 0; i < 40; i++) { stepEnvironment(a, 10); stepEnvironment(b, 10); }
  const c = JSON.parse(JSON.stringify(b));
  const seqA = [], seqC = [];
  for (let i = 0; i < 200; i++) { stepEnvironment(a, 10); stepEnvironment(c, 10); seqA.push(a.weather); seqC.push(c.weather); }
  assert.deepEqual(seqC, seqA);
});
