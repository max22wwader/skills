'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const S = require('../src/save');
const Prog = require('../src/progression');
const Inv = require('../src/inventory');
const Rep = require('../src/reputation');
const Q = require('../src/quests');
const db = loadData();
const richState = () => {
  const st = S.defaultState(db);
  Prog.addXp(st.progression, 5000);
  st.survival.hp = 42; st.survival.thirst = 12.5;
  const itemId = [...db.maps.items.keys()][0];
  Inv.addItem(st.inventory, itemId, 3, db);
  st.wallet.copper = 12345; st.equipment.main_hand = 'RELIC_001';
  Rep.changeReputation(st.reputation, 'FACTION_MERCHANTS', 'up', db);
  st.quests.status.QUEST_001 = 'active'; st.quests.flags.trama_destruida = true;
  st.position = { x: 3.5, y: -2 }; st.defeated = ['MOB_001'];
  st.cooldowns = { SPELL_001: 130 };
  st.summons = [{ id: 'SPELL_022#1', spellId: 'SPELL_022', name: 'Sombra', hp: 20, maxHp: 30, attack: 5, element: 'ELEM_SPIRIT', attackInterval: 2, expiresAt: 150, nextActionAt: 112, createdAt: 1 }];
  return st;
};

test('ida e volta preserva o estado completo (mesmo relógio)', () => {
  const st = richState();
  const r = S.load(S.serialize(st, { gameTime: 100, savedAt: 'x' }), db, { now: 100 });
  assert.ok(r.ok); assert.deepEqual(r.warnings, []);
  assert.deepEqual(r.state, st);
});
test('tempos de invocação e recarga são reajustados ao novo relógio', () => {
  const r = S.load(S.serialize(richState(), { gameTime: 100 }), db, { now: 10 });
  assert.equal(r.state.summons[0].expiresAt, 60); assert.equal(r.state.summons[0].nextActionAt, 22); assert.equal(r.state.cooldowns.SPELL_001, 40);
});
test('invocação que já havia expirado ao salvar não volta; o tempo parado do save não a expira', () => {
  const st = richState(); st.summons[0].expiresAt = 90;
  assert.equal(S.load(S.serialize(st, { gameTime: 100 }), db, { now: 100 }).state.summons.length, 0);
  assert.equal(S.load(S.serialize(richState(), { gameTime: 100 }), db, { now: 100 + 1000 }).state.summons.length, 1);
});
test('recusa JSON inválido, formato inválido e versão futura', () => {
  assert.equal(S.load('{nao-json', db).reason, 'json_invalido');
  assert.equal(S.load('[1]', db).reason, 'formato_invalido');
  assert.equal(S.load(JSON.stringify({ schema_version: 99, state: {} }), db).reason, 'versao_futura');
  assert.equal(S.load(JSON.stringify({ schema_version: 0, state: {} }), db).reason, 'versao_invalida');
});
test('save antigo sem campos novos recebe os padrões', () => {
  const r = S.load(JSON.stringify({ schema_version: 1, state: { progression: { level: 7 } } }), db);
  assert.ok(r.ok); assert.equal(r.state.progression.level, 7);
  assert.deepEqual(r.state.survival, S.defaultState(db).survival);
  assert.equal(r.state.quests.status.QUEST_001, 'available');
  assert.deepEqual(r.state.reputation, S.defaultState(db).reputation);
});
test('dados corrompidos são corrigidos ou descartados com aviso', () => {
  const bad = { progression: { level: 99999, xp: -5, attributes: { strength: 'x' } }, survival: { hp: 'abc', dead: true }, inventory: { slots: [{ itemId: 'ITEM_FANTASMA', qty: 2 }, { itemId: [...db.maps.items.keys()][0], qty: -1 }] },
    equipment: { main_hand: 'ITEM_FANTASMA' }, reputation: { factions: { FACTION_MERCHANTS: 999 } }, quests: { status: { QUEST_002: 'inventado' } }, defeated: ['MOB_FALSO', 'MOB_001'] };
  const r = S.load(JSON.stringify({ schema_version: 1, state: bad }), db);
  assert.ok(r.ok);
  assert.equal(r.state.progression.level, 10000); assert.equal(r.state.progression.xp, 0); assert.equal(r.state.progression.attributes.strength, 5);
  assert.equal(r.state.survival.hp, 100); assert.equal(r.state.survival.dead, true);
  assert.equal(r.state.inventory.slots.length, 0); assert.deepEqual(r.state.equipment, {});
  assert.equal(r.state.reputation.factions.FACTION_MERCHANTS, db.raw.factions.reputation_scale.length - 1);
  assert.equal(r.state.quests.status.QUEST_002, 'locked'); assert.deepEqual(r.state.defeated, ['MOB_001']);
  assert.ok(r.warnings.length >= 3);
});
