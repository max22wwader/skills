'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { detectDevice } = require('../src/device');

test('sem entradas usa padrões', () => {
  const d = detectDevice();
  assert.strictEqual(d.kind, 'desktop');
  assert.deepStrictEqual(d.input, ['keyboard_mouse']);
  assert.strictEqual(d.orientation, 'landscape');
  assert.strictEqual(d.capability, 'medium');
  assert.deepStrictEqual(d.screen, { width: 1280, height: 720 });
  assert.doesNotThrow(() => detectDevice(null));
});
test('iPhone retrato é phone com toque', () => {
  const d = detectDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', maxTouchPoints: 5, width: 390, height: 844, pixelRatio: 3 });
  assert.strictEqual(d.kind, 'phone');
  assert.strictEqual(d.orientation, 'portrait');
  assert.deepStrictEqual(d.input, ['touch']);
});
test('iPad (Macintosh com toque) e Android sem Mobile são tablet', () => {
  assert.strictEqual(detectDevice({ userAgent: 'Macintosh', maxTouchPoints: 5, width: 820, height: 1180 }).kind, 'tablet');
  assert.strictEqual(detectDevice({ userAgent: 'Linux; Android 13; SM-X', maxTouchPoints: 5 }).kind, 'tablet');
});
test('desktop com gamepad: entradas ordenadas', () => {
  const d = detectDevice({ userAgent: 'Windows NT 10', hasGamepad: true, maxTouchPoints: 10, width: 1920, height: 1080 });
  assert.strictEqual(d.kind, 'desktop');
  assert.deepStrictEqual(d.input, ['touch', 'keyboard_mouse', 'gamepad']);
});
test('capacidade por memória e núcleos', () => {
  assert.strictEqual(detectDevice({ deviceMemory: 2, hardwareConcurrency: 2 }).capability, 'low');
  assert.strictEqual(detectDevice({ deviceMemory: 4, hardwareConcurrency: 4 }).capability, 'medium');
  assert.strictEqual(detectDevice({ deviceMemory: 8, hardwareConcurrency: 8 }).capability, 'high');
});
