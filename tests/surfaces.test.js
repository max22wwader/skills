'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/surfaces');

test('as 8 superfícies existem com sons e partículas', () => {
  for (const id of ['grama', 'terra', 'pedra', 'madeira', 'lama', 'neve', 'areia', 'agua']) {
    const s = S.getSurface(id);
    assert.equal(s.id, id); assert.ok(s.sound && s.particle);
  }
  assert.equal(S.footstep('pedra').sound, 'SFX_STEP_STONE');
});

test('chuva transforma terra em lama; frio transforma grama em neve', () => {
  assert.equal(S.resolveSurface('terra', { weather: 'rain' }), 'lama');
  assert.equal(S.resolveSurface('pedra', { weather: 'rain' }), 'pedra');
  assert.equal(S.resolveSurface('grama', { temperature: -5 }), 'neve');
});

test('atrito, lama drena mais estamina, gelo faz escorregar', () => {
  assert.ok(S.effectiveFriction('pedra', { wet: true }) < S.effectiveFriction('pedra'));
  assert.ok(S.staminaDrain('lama', 10) > S.staminaDrain('grama', 10));
  assert.ok(S.staminaDrain('grama', 10, { slope: 0.5 }) > S.staminaDrain('grama', 10));
  assert.equal(S.canSlip('pedra', 6, { frozen: true }), true);
  assert.equal(S.canSlip('pedra', 6), false);
  assert.ok(S.speedMultiplier('lama') < 1);
  assert.equal(S.getSurface('xyz').id, 'terra');
});
