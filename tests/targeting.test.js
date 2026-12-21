'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/targeting');
const O = { x: 0, y: 0 }, F = { x: 1, y: 0 };

test('alvo atrás de parede não é selecionado; sem parede é', () => {
  const wall = { type: 'box', x: 4, y: -3, w: 1, h: 6 };
  const enemy = { id: 'a', pos: { x: 10, y: 0 } };
  const m1 = new T.TargetingManager({ colliders: [wall] });
  const r1 = m1.update(0.1, O, F, [enemy]);
  assert.equal(r1.target, null); assert.equal(r1.reason, 'sem_alvo');
  const m2 = new T.TargetingManager({});
  assert.equal(m2.update(0.1, O, F, [enemy]).target.id, 'a');
  assert.equal(T.hasLineOfSight(O, enemy.pos, [{ type: 'circle', x: 5, y: 0, r: 1 }]), false);
  assert.equal(T.hasLineOfSight(O, enemy.pos, [{ type: 'circle', x: 5, y: 3, r: 1 }]), true);
});

test('alcance máximo e campo de visão', () => {
  const m = new T.TargetingManager({ maxRange: 20, fovDeg: 90 });
  const r = m.update(0.1, O, F, [{ id: 'longe', pos: { x: 30, y: 0 } }, { id: 'atras', pos: { x: -5, y: 0 } }, { id: 'lado', pos: { x: 5, y: 8 } }]);
  assert.equal(r.target, null);
  assert.equal(m.update(0.1, O, F, [{ id: 'perto', pos: { x: 8, y: 2 } }]).target.id, 'perto');
});

test('prioridade vence ângulo; troca próximo/anterior por ângulo', () => {
  const m = new T.TargetingManager({});
  const c = [{ id: 'esq', pos: { x: 10, y: -5 } }, { id: 'meio', pos: { x: 10, y: 0 } }, { id: 'dir', pos: { x: 10, y: 5 } }];
  assert.equal(m.update(0.1, O, F, c).target.id, 'meio');
  assert.equal(m.cycle(O, F, 1).id, 'dir');
  assert.equal(m.cycle(O, F, 1).id, 'esq'); // dá a volta
  assert.equal(m.cycle(O, F, -1).id, 'dir');
  const p = new T.TargetingManager({});
  c[0].priority = 5;
  assert.equal(p.update(0.1, O, F, c).target.id, 'esq');
});

test('perda de alvo só após tempo de permanência', () => {
  const m = new T.TargetingManager({ lossTime: 1 });
  const e = { id: 'a', pos: { x: 10, y: 0 } };
  m.update(0.1, O, F, [e]);
  const away = { id: 'a', pos: { x: 100, y: 0 } };
  const r = m.update(0.5, O, F, [away]);
  assert.equal(r.target.id, 'a'); assert.equal(r.canHit, false); assert.equal(r.reason, 'fora_de_alcance');
  assert.equal(m.update(0.6, O, F, [away]).target, null);
  assert.equal(m.targetId, null);
  // voltou a tempo: zera contador
  const m2 = new T.TargetingManager({ lossTime: 1 });
  m2.update(0.1, O, F, [e]); m2.update(0.5, O, F, [away]); m2.update(0.1, O, F, [e]);
  assert.equal(m2.lostFor, 0);
});

test('projétil prevê interceptação de alvo em movimento', () => {
  const hit = T.interceptPoint(O, { x: 20, y: 0 }, { x: 0, y: 5 }, 25);
  assert.ok(hit);
  // projétil e alvo chegam ao mesmo ponto ao mesmo tempo
  assert.ok(Math.abs(Math.hypot(hit.point.x, hit.point.y) - 25 * hit.time) < 1e-6);
  assert.ok(hit.dir.y > 0);
  assert.equal(T.interceptPoint(O, { x: 20, y: 0 }, { x: 50, y: 0 }, 25), null); // alvo mais rápido fugindo
  const m = new T.TargetingManager({ projectileSpeed: 25, projectileRange: 40 });
  const r = m.update(0.1, O, F, [{ id: 'a', pos: { x: 20, y: 0 }, vel: { x: 0, y: 5 } }]);
  assert.equal(r.canHit, true); assert.ok(r.aimDir.y > 0.1);
  const far = new T.TargetingManager({ projectileSpeed: 25, projectileRange: 10 });
  const r2 = far.update(0.1, O, F, [{ id: 'a', pos: { x: 20, y: 0 } }]);
  assert.equal(r2.canHit, false); assert.equal(r2.reason, 'fora_do_alcance_projetil');
});

test('determinismo e linha de visão de caixa', () => {
  const run = () => new T.TargetingManager({}).update(0.1, O, F, [{ id: 'b', pos: { x: 5, y: 1 } }, { id: 'a', pos: { x: 5, y: -1 } }]).target.id;
  assert.equal(run(), run());
  assert.equal(T.segmentHits({ x: 0, y: 0 }, { x: 10, y: 0 }, { type: 'box', x: 4, y: -1, w: 2, h: 2 }), true);
  assert.equal(T.segmentHits({ x: 0, y: 5 }, { x: 10, y: 5 }, { type: 'box', x: 4, y: -1, w: 2, h: 2 }), false);
});
