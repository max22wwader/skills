'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const E = require('../src/encyclopedia');
const db = loadData();
const enc = E.buildEncyclopedia(db);

test('enciclopédia cobre 7 seções e todo o banco (elementos, magias, criaturas, itens, relíquias, facções, divindades)', () => {
  assert.equal(enc.sections.length, 7);
  const n = (s) => enc.entries.filter((e) => e.section === s).length;
  assert.equal(n('elements'), 20); assert.equal(n('spells'), db.maps.spells.size); assert.equal(n('monsters'), db.maps.monsters.size);
  assert.equal(n('items'), db.maps.items.size); assert.equal(n('relics'), db.maps.relics.size); assert.equal(n('factions'), db.maps.factions.size); assert.equal(n('deities'), db.maps.deities.size);
  assert.equal(new Set(enc.entries.map((e) => e.id)).size, enc.entries.length);
  assert.ok(enc.entries.every((e) => e.name && e.section));
});
test('entradas derivam do banco: relações de elemento, reações, fraquezas de criatura', () => {
  const fire = enc.entries.find((e) => e.id === 'ELEM_FIRE');
  assert.ok(fire.details.eficiente_contra.includes('Gelo') && fire.details.fraco_a.includes('Água'));
  assert.ok(fire.details.reacoes.some((r) => r.nome === 'Tempestade de Chamas' && r.com[0] === 'Ar'));
  const wolf = enc.entries.find((e) => e.id === 'MOB_001');
  assert.deepEqual(wolf.details.fraco_a, ['Fogo', 'Luz']);
  assert.equal(enc.entries.find((e) => e.id === 'SPELL_010').details.categoria, 'Invocação');
});
test('descoberta: entradas ocultas não vazam detalhes; descobrir revela; ID inválido recusado', () => {
  const seen = [];
  const v = E.view(enc, seen);
  assert.ok(v.every((e) => e.hidden && e.name === '???' && !e.details));
  assert.equal(E.discover(enc, seen, 'MOB_001').added, true); assert.equal(E.discover(enc, seen, 'MOB_001').added, false);
  assert.equal(E.discover(enc, seen, 'X').reason, 'entrada_inexistente');
  assert.equal(E.sectionEntries(enc, 'monsters', seen).filter((e) => !e.hidden).length, 1);
  assert.equal(E.view(enc, null).filter((e) => e.hidden).length, 0);
});
test('busca ignora acento e caixa e respeita descoberta', () => {
  assert.ok(E.search(enc, 'agua').some((e) => e.id === 'ELEM_WATER'));
  assert.ok(E.search(enc, 'LOBO').some((e) => e.id === 'MOB_001'));
  assert.deepEqual(E.search(enc, 'lobo', []), []); assert.deepEqual(E.search(enc, ''), []);
});
