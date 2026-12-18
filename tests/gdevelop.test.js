'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

test('gdevelop/aethelgard-core.js carrega isolado e conjura uma magia', () => {
  const file = path.join(__dirname, '..', 'gdevelop', 'aethelgard-core.js');
  const ctx = { console };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
  const A = ctx.Aethelgard;
  assert.ok(A && A.data && A.Combat && A.Summons && A.Position);
  assert.equal(A.data.maps.elements.size, 20);
  const hero = { stats: { hp: 600, magic: 60, attack: 35, defense: 20 }, hp: 600, mana: 400, mastery: { ELEM_FIRE: 5 }, cooldowns: {}, auras: {}, rng: () => 0.99 };
  const mon = A.Combat.spawnMonster(A.data, 'MOB_001');
  const r = A.Combat.castSpell(A.data, hero, A.data.maps.spells.get('SPELL_001'), mon, 0, { allies: [], nearby: [] });
  assert.ok(r.ok && r.damage > 0 && mon.hp < mon.stats.hp);
});
test('módulos de jogo e salvamento funcionam no arquivo do GDevelop', () => {
  const file = path.join(__dirname, '..', 'gdevelop', 'aethelgard-core.js');
  const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
  const A = ctx.Aethelgard;
  const st = A.Save.defaultState(A.data);
  A.Progression.addXp(st.progression, 5000);
  A.Inventory.addItem(st.inventory, [...A.data.maps.items.keys()][0], 2, A.data);
  A.Reputation.changeReputation(st.reputation, 'FACTION_MERCHANTS', 'up', A.data);
  st.wallet.copper = 777;
  const r = A.Save.load(A.Save.serialize(st, { gameTime: 5 }), A.data, { now: 5 });
  assert.ok(r.ok, r.reason); assert.equal(r.warnings.length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(r.state)), JSON.parse(JSON.stringify(st)));
  assert.equal(A.Economy.calculateAuctionTax(1000, 'honrado', A.data), 20);
  assert.equal(A.Quests.startQuest(r.state.quests, 'QUEST_001', A.data, r.state.progression).ok, true);
});
test('o arquivo gerado está em dia com src/ e data/', () => {
  const { execFileSync } = require('child_process');
  const file = path.join(__dirname, '..', 'gdevelop', 'aethelgard-core.js');
  const before = fs.readFileSync(file, 'utf8');
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'build-gdevelop.js')], { stdio: 'ignore' });
  assert.ok(before === fs.readFileSync(file, 'utf8'), 'rode npm run build-gdevelop');
});
