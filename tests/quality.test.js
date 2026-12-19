'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Q = require('../src/quality');

test('tabela única tem todos os parâmetros nos 3 perfis', () => {
  for (const p of Q.LEVELS) for (const k of ['maxParticles', 'shadows', 'drawDistance', 'vegetationDensity', 'textureScale', 'lightingEffects']) assert.ok(k in Q.PROFILES[p]);
  assert.ok(Q.PROFILES.low.maxParticles < Q.PROFILES.high.maxParticles);
});
test('autoProfile segue a capacidade do dispositivo', () => {
  assert.strictEqual(Q.autoProfile({ capability: 'low' }).profile, 'low');
  assert.strictEqual(Q.autoProfile({}).profile, 'medium');
});
test('um quadro ruim isolado não troca; N ruins descem um nível', () => {
  let s = Q.createState('high');
  s = Q.adjustForFps(s, [10]);
  assert.strictEqual(s.profile, 'high');
  s = Q.adjustForFps(s, Array(Q.CONFIG.badSamples).fill(10));
  assert.strictEqual(s.profile, 'medium');
});
test('histerese: só sobe com boas sustentadas; oscilação não muda', () => {
  let s = Q.createState('low');
  const alt = [];
  for (let i = 0; i < 400; i++) alt.push(i % 2 ? 10 : 60);
  s = Q.adjustForFps(s, alt);
  assert.strictEqual(s.profile, 'low');
  s = Q.adjustForFps(s, Array(Q.CONFIG.goodSamples).fill(60));
  assert.strictEqual(s.profile, 'medium');
});
test('setManual desliga o automático', () => {
  let s = Q.setManual(Q.createState('high'), 'low');
  assert.strictEqual(s.auto, false);
  s = Q.adjustForFps(s, Array(500).fill(5));
  assert.strictEqual(s.profile, 'low');
  s = Q.adjustForFps(Q.setManual(s, 'medium'), Array(500).fill(5));
  assert.strictEqual(s.profile, 'medium');
});
