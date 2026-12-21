'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const K = require('../src/camera');
const tgt = (x, y, f = { x: 1, y: 0 }) => ({ pos: { x, y }, facing: f });
const run = (cam, t, n, dt, mode, opts) => { for (let i = 0; i < n; i++) K.stepCamera(cam, t, dt, mode, opts); return cam; };

test('modos têm distância/altura distintas', () => {
  const e = run(K.createCamera(), tgt(0, 0), 300, 0.05, 'exploration');
  const c = run(K.createCamera(), tgt(0, 0), 300, 0.05, 'combat');
  const n = run(K.createCamera(), tgt(0, 0), 300, 0.05, 'narrative');
  assert.ok(n.distance < e.distance && e.distance < c.distance);
  assert.ok(Math.abs(n.height - 2) < 1e-6 && Math.abs(c.height - 7) < 1e-6);
});

test('seguimento independente de FPS', () => {
  const a = run(K.createCamera(), tgt(10, 0, { x: 0, y: 0 }), 10, 0.1, 'exploration');
  const b = run(K.createCamera(), tgt(10, 0, { x: 0, y: 0 }), 100, 0.01, 'exploration');
  assert.ok(Math.abs(a.focus.x - b.focus.x) < 1e-9);
  assert.ok(a.focus.x > 0 && a.focus.x < 10);
});

test('enquadramento adianta o foco na direção do facing', () => {
  const c = run(K.createCamera(), tgt(0, 0, { x: 1, y: 0 }), 400, 0.05, 'exploration');
  assert.ok(Math.abs(c.focus.x - 1.5) < 1e-3);
});

test('colisão aproxima a câmera e depois recupera', () => {
  const cam = run(K.createCamera(), tgt(0, 0, { x: 0, y: 0 }), 100, 0.05, 'exploration');
  const wall = [{ type: 'rect', x: -5, y: -1, w: 1, h: 2 }];
  run(cam, tgt(0, 0, { x: 0, y: 0 }), 1, 0.05, 'exploration', { colliders: wall });
  assert.ok(cam.distance < 5 && cam.distance >= 1);
  run(cam, tgt(0, 0, { x: 0, y: 0 }), 400, 0.05, 'exploration');
  assert.ok(Math.abs(cam.distance - 8) < 1e-3);
});

test('shake decai e é limitado a 0..1', () => {
  const cam = K.createCamera();
  K.shake(cam, 5);
  assert.equal(cam.shake, 1);
  run(cam, tgt(0, 0), 1, 0.1, 'exploration');
  assert.ok(cam.shake < 1 && (cam.offset.x !== 0 || cam.offset.y !== 0));
  run(cam, tgt(0, 0), 20, 0.1, 'exploration');
  assert.equal(cam.shake, 0);
  assert.equal(Math.hypot(cam.offset.x, cam.offset.y) < 1e-12, true);
});

test('reduzir movimento: sem suavização e sem tremor', () => {
  const cam = K.createCamera();
  K.shake(cam, 1);
  K.stepCamera(cam, tgt(10, 4, { x: 0, y: 0 }), 0.016, 'exploration', { reduceMotion: true });
  assert.deepEqual(cam.focus, { x: 10, y: 4 });
  assert.equal(cam.shake, 0);
  assert.deepEqual(cam.offset, { x: 0, y: 0 });
});

test('rotação suave por yaw alvo (caminho mais curto)', () => {
  const cam = K.createCamera({ yaw: 3 });
  run(cam, tgt(0, 0), 200, 0.05, 'exploration', { yaw: -3 });
  const d = Math.abs(Math.atan2(Math.sin(cam.yaw + 3), Math.cos(cam.yaw + 3)));
  assert.ok(d < 1e-3);
});
