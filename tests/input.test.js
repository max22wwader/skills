'use strict';
const test = require('node:test');
const assert = require('node:assert');
const I = require('../src/input');

test('teclado: WASD resolve em vetor normalizado e E interage', () => {
  const m = I.createInputMap();
  const cmds = I.resolve(m, [{ source: 'keyboard', key: 'w' }, { source: 'keyboard', key: 'd' }, { source: 'keyboard', key: 'e' }]);
  const mv = cmds.find(c => c.action === 'move').value;
  assert.ok(Math.abs(Math.hypot(mv.x, mv.y) - 1) < 1e-9);
  assert.ok(mv.x > 0 && mv.y < 0);
  assert.ok(cmds.some(c => c.action === 'interact'));
});
test('Espaço salta, 3 conjura, Esc abre o menu, toque também', () => {
  const m = I.createInputMap();
  const a = I.resolve(m, [{ source: 'keyboard', key: ' ' }, { source: 'keyboard', key: '3' }, { source: 'keyboard', key: 'Escape' }, { source: 'touch', key: 'btn_interact' }, { source: 'gamepad', key: 'button_a' }]).map(c => c.action);
  assert.deepStrictEqual(a, ['jump', 'spell_3', 'menu', 'interact', 'jump']);
});
test('rebind impede conflito', () => {
  const m = I.createInputMap();
  assert.deepStrictEqual(I.rebind(m, 'jump', 'keyboard', 'e').reason, 'conflito');
  assert.strictEqual(I.rebind(m, 'jump', 'keyboard', 'j').ok, true);
  assert.strictEqual(I.resolve(m, [{ source: 'keyboard', key: 'j' }])[0].action, 'jump');
  assert.strictEqual(I.resolve(m, [{ source: 'keyboard', key: ' ' }]).length, 0);
});
test('joystick: zona morta e magnitude 0..1', () => {
  assert.deepStrictEqual(I.joystick(2, 2, { deadzone: 0.2, radius: 50 }), { x: 0, y: 0 });
  const full = I.joystick(500, 0, { radius: 50 });
  assert.ok(Math.abs(full.x - 1) < 1e-9 && full.y === 0);
  const mid = I.joystick(30, 40, { deadzone: 0.1, radius: 100 });
  const mag = Math.hypot(mid.x, mid.y);
  assert.ok(mag > 0 && mag < 1);
});
test('resolve usa joystick virtual para movimento', () => {
  const m = I.createInputMap();
  const c = I.resolve(m, [{ source: 'joystick', dx: 0, dy: -50, radius: 50 }]);
  assert.strictEqual(c[0].action, 'move');
  assert.ok(c[0].value.y < -0.9);
});

test('resolve reutiliza o conjunto de teclas seguradas entre quadros', () => {
  const I = require('../src/input');
  const map = I.createInputMap(), held = new Set();
  assert.equal(I.resolve(map, [{ source: 'keyboard', key: 'd' }], held)[0].action, 'move');
  assert.equal(I.resolve(map, [], held)[0].value.x, 1);
  assert.equal(I.resolve(map, [{ source: 'keyboard', key: 'd', pressed: false }], held).length, 0);
});
