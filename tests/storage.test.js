'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const S = require('../src/storage');
const Save = require('../src/save');
const db = loadData();
const mk = (lvl) => { const s = Save.defaultState(db); s.progression.level = lvl; s.discovered = ['MOB_001', 'MOB_001']; return s; };

test('salvar e carregar em adaptador de memória, com descobertas sem duplicar', () => {
  const a = S.memoryAdapter();
  assert.deepEqual(S.saveGame(a, 'slot1', mk(5), db).ok, true);
  const r = S.loadGame(a, 'slot1', db);
  assert.ok(r.ok); assert.equal(r.state.progression.level, 5); assert.deepEqual(r.state.discovered, ['MOB_001']);
  assert.deepEqual(S.listSlots(a), ['slot1']);
});
test('save inexistente e slot inválido', () => {
  const a = S.memoryAdapter();
  assert.equal(S.loadGame(a, 'x', db).reason, 'sem_save'); assert.equal(S.saveGame(a, '../x', mk(1), db).reason, 'slot_invalido');
});
test('save principal corrompido recupera a cópia anterior', () => {
  const a = S.memoryAdapter();
  S.saveGame(a, 's', mk(3), db); S.saveGame(a, 's', mk(4), db);
  a.setItem(S.PREFIX + 's', '{corrompido');
  const r = S.loadGame(a, 's', db);
  assert.ok(r.ok && r.recovered); assert.equal(r.state.progression.level, 3);
  a.setItem(S.PREFIX + 's.bak', 'lixo'); assert.equal(S.loadGame(a, 's', db).ok, false);
});
test('exportar e importar: texto inválido não toca no slot', () => {
  const a = S.memoryAdapter(), b = S.memoryAdapter();
  S.saveGame(a, 's', mk(9), db);
  const ex = S.exportSave(a, 's');
  assert.ok(S.importSave(b, 'novo', ex.text, db).ok); assert.equal(S.loadGame(b, 'novo', db).state.progression.level, 9);
  assert.equal(S.importSave(b, 'novo', 'nada', db).reason, 'json_invalido'); assert.equal(S.loadGame(b, 'novo', db).state.progression.level, 9);
  assert.equal(S.importSave(b, 'novo', JSON.stringify({ schema_version: 9, state: {} }), db).reason, 'versao_futura');
  S.deleteSave(b, 'novo'); assert.equal(S.loadGame(b, 'novo', db).reason, 'sem_save');
});
test('falha de armazenamento é reportada sem lançar', () => {
  const a = { getItem: () => null, setItem: () => { throw new Error('cheio'); }, removeItem() {} };
  assert.equal(S.saveGame(a, 's', mk(1), db).reason, 'falha_armazenamento');
});
test('importar não substitui a cópia boa por um save principal corrompido', () => {
  const a = S.memoryAdapter(); S.saveGame(a, 's', mk(3), db); S.saveGame(a, 's', mk(4), db);
  a.setItem(S.PREFIX + 's', '{lixo');
  assert.ok(S.importSave(a, 's', S.exportSave(S.memoryAdapter({ [S.PREFIX + 'x']: Save.serialize(mk(8), {}) }), 'x').text, db).ok);
  assert.equal(S.loadGame(a, 's', db).state.progression.level, 8);
  a.setItem(S.PREFIX + 's', '{lixo'); assert.equal(S.loadGame(a, 's', db).state.progression.level, 3);
});
test('save com hp acima do máximo é limitado', () => {
  const s = mk(1); s.survival.hp = 99999; s.survival.mana = 99999;
  const r = Save.load(Save.serialize(s, {}), db);
  assert.equal(r.state.survival.hp, 100); assert.equal(r.state.survival.mana, 100);
});
