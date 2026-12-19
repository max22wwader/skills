'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/spellbookUi');

const U = ['SPELL_001', 'SPELL_002', 'SPELL_006'];

test('loadout padrão: magias destravadas em ordem, 9 posições', () => {
  const l = L.createLoadout(U);
  assert.deepStrictEqual(l, ['SPELL_001', 'SPELL_002', 'SPELL_006', null, null, null, null, null, null]);
  assert.strictEqual(L.createLoadout(Array.from({ length: 12 }, (_, i) => 'S' + i)).filter(Boolean).length, 9);
});

test('equipar em slot vazio e em slot ocupado (substitui) sem mutar o original', () => {
  const l = L.createLoadout(U), u = U.concat('SPELL_010');
  const r = L.equip(l, u, 'SPELL_010', 5);
  assert.ok(r.ok); assert.strictEqual(r.loadout[5], 'SPELL_010'); assert.strictEqual(l[5], null);
  const r2 = L.equip(r.loadout, u, 'SPELL_010', 0);
  assert.strictEqual(r2.loadout[0], 'SPELL_010'); assert.strictEqual(r2.loadout[5], 'SPELL_001'); // mover troca com o ocupante
});

test('sem duplicata: equipar magia já equipada move', () => {
  const l = L.createLoadout(U);
  const r = L.equip(l, U, 'SPELL_001', 4);
  assert.strictEqual(r.loadout.filter((x) => x === 'SPELL_001').length, 1);
  assert.strictEqual(r.loadout[4], 'SPELL_001'); assert.strictEqual(r.loadout[0], null);
  assert.ok(L.equip(l, U, 'SPELL_001', 0).noop);
});

test('magia bloqueada e slot inválido são rejeitados', () => {
  const l = L.createLoadout(U);
  assert.deepStrictEqual([L.equip(l, U, 'SPELL_031', 3).ok, L.equip(l, U, 'SPELL_031', 3).reason], [false, 'bloqueada']);
  assert.strictEqual(L.equip(l, U, 'SPELL_001', 9).reason, 'slot_invalido');
  assert.strictEqual(L.equip(l, U, 'SPELL_001', -1).ok, false);
});

test('limpar slot', () => {
  const l = L.createLoadout(U);
  const r = L.clear(l, 1); assert.ok(r.ok); assert.strictEqual(r.loadout[1], null); assert.strictEqual(r.removed, 'SPELL_002');
  assert.strictEqual(L.clear(r.loadout, 1).reason, 'slot_vazio');
});

test('magia nova entra no primeiro slot livre sem sobrescrever a escolha do jogador', () => {
  let l = L.createLoadout(U); l = L.clear(l, 0).loadout; // jogador esvaziou o slot 1 de propósito
  const r = L.autoPlace(l, ['SPELL_010']);
  assert.strictEqual(r.loadout[0], 'SPELL_010'); // primeiro livre
  assert.deepStrictEqual(r.loadout.slice(1, 3), ['SPELL_002', 'SPELL_006']);
  const full = L.createLoadout(Array.from({ length: 9 }, (_, i) => 'S' + i));
  const r2 = L.autoPlace(full, ['NEW']);
  assert.deepStrictEqual(r2.loadout, full); assert.strictEqual(r2.placed.length, 0);
});

test('serialização e restauração; save antigo (sem HOT) devolve null', () => {
  let l = L.createLoadout(U); l = L.equip(l, U, 'SPELL_006', 7).loadout; l = L.clear(l, 1).loadout;
  const s = L.serialize(l);
  assert.ok(s.startsWith('HOT:'));
  assert.deepStrictEqual(L.restore(['SPELL_001', 'REGION_X', s], U), l);
  assert.strictEqual(L.restore(['SPELL_001', 'EXPL:0:1-2'], U), null);
});

test('restaurar descarta ids bloqueados, desconhecidos e duplicados', () => {
  const r = L.restore(['HOT:SPELL_001,SPELL_001,SPELL_099,-,SPELL_006,,,,,EXTRA'], U);
  assert.deepStrictEqual(r, ['SPELL_001', null, null, null, 'SPELL_006', null, null, null, null]);
});

test('schools e evolução provisória (mesmo elemento, próximo grau)', () => {
  const sp = [{ id: 'a', school: 'F', grade: 1 }, { id: 'b', school: 'F', grade: 5 }, { id: 'c', school: 'W', grade: 2 }, { id: 'd', school: 'F', grade: 3 }];
  assert.deepStrictEqual(L.schools(sp, ['W', 'F']), ['W', 'F']);
  assert.strictEqual(L.nextInSchool(sp, sp[0]).id, 'd');
  assert.strictEqual(L.nextInSchool(sp, sp[1]), null);
});
