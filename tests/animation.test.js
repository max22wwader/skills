'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const A = require('../src/animation');
const ch = (o = {}) => ({ vel: { x: 0, y: 0 }, facing: { x: 1, y: 0 }, z: 0, vz: 0, ...o });

test('escolhe idle/walk/run pela velocidade', () => {
  const a = A.createAnimation();
  A.updateAnimation(a, ch({ vel: { x: 2, y: 0 } }), 0.05);
  assert.equal(a.state, 'walk');
  A.updateAnimation(a, ch({ vel: { x: 4.5, y: 0 } }), 0.05);
  assert.equal(a.state, 'run');
  A.updateAnimation(a, ch(), 0.05);
  assert.equal(a.state, 'idle');
});

test('transições proibidas são recusadas', () => {
  const a = A.createAnimation();
  assert.equal(A.requestState(a, 'land').reason, 'transicao_proibida');
  assert.equal(A.requestState(a, 'xyz').reason, 'estado_invalido');
  assert.equal(A.requestState(a, 'idle').reason, 'mesmo_estado');
  A.requestState(a, 'jump');
  assert.equal(A.requestState(a, 'cast').ok, false);
});

test('death é terminal', () => {
  const a = A.createAnimation();
  assert.ok(A.requestState(a, 'death').ok);
  assert.equal(A.requestState(a, 'idle').reason, 'terminal');
  A.updateAnimation(a, ch({ vel: { x: 4, y: 0 } }), 0.5);
  assert.equal(a.state, 'death');
  A.updateAnimation(a, ch(), 1);
  assert.equal(a.progress, 1);
});

test('hurt interrompe cast; cast não interrompe hurt', () => {
  const a = A.createAnimation();
  assert.ok(A.requestState(a, 'cast').ok);
  assert.ok(A.requestState(a, 'hurt').ok);
  assert.equal(a.state, 'hurt');
  A.updateAnimation(a, ch(), 0.1);
  assert.equal(A.requestState(a, 'idle').reason, 'tempo_minimo');
});

test('tempo mínimo e progresso 0..1; estado único volta a idle', () => {
  const a = A.createAnimation();
  A.requestState(a, 'cast');
  A.updateAnimation(a, ch(), 0.25);
  assert.ok(Math.abs(a.progress - 0.5) < 1e-9);
  assert.equal(A.requestState(a, 'idle').reason, 'tempo_minimo');
  A.updateAnimation(a, ch(), 0.3);
  assert.equal(a.state, 'idle');
});

test('pulo -> queda -> land curto -> idle', () => {
  const a = A.createAnimation();
  A.updateAnimation(a, ch({ z: 0.2, vz: 3 }), 0.05);
  assert.equal(a.state, 'jump');
  A.updateAnimation(a, ch({ z: 0.5, vz: -1 }), 0.2);
  assert.equal(a.state, 'fall');
  A.updateAnimation(a, ch(), 0.05);
  assert.equal(a.state, 'land');
  A.updateAnimation(a, ch(), 0.05);
  assert.equal(a.state, 'land');
  A.updateAnimation(a, ch(), 0.15);
  assert.equal(a.state, 'idle');
});

test('inversão de direção em movimento dispara turn', () => {
  const a = A.createAnimation();
  A.updateAnimation(a, ch({ vel: { x: 2, y: 0 } }), 0.05);
  A.updateAnimation(a, ch({ vel: { x: -2, y: 0 }, facing: { x: -1, y: 0 } }), 0.05);
  assert.equal(a.state, 'turn');
  A.updateAnimation(a, ch({ vel: { x: -2, y: 0 }, facing: { x: -1, y: 0 } }), 0.25);
  assert.equal(a.state, 'walk');
});
