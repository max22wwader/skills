'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const S = require('../src/summons');
const data = loadData();
const spell = (id) => data.maps.spells.get(id);
const mkHero = () => ({ stats: { hp: 200, magic: 40, attack: 20, defense: 5 }, hp: 200, mana: 900, mastery: { ELEM_SPIRIT: 6 }, auras: {}, rng: () => 0.99 });
const mkMon = () => ({ id: 'M', stats: { hp: 1000, defense: 0, attack: 10 }, hp: 1000, auras: {}, elements: { primary: [], weak: [], resist: [], immune: [] } });
const firstMonster = [...data.maps.monsters.keys()][0];

test('Convocar Sombra exige criatura derrotada e não gasta mana sem ela', () => {
  const h = mkHero();
  const r = C.castSpell(data, h, spell('SPELL_010'), mkMon(), 0);
  assert.deepEqual([r.ok, r.reason, h.mana], [false, 'sem_criatura_derrotada', 900]);
});
test('Convocar Sombra cria sombra com 40% dos atributos e respeita max_active 1', () => {
  const h = mkHero(); S.recordDefeat(h, firstMonster);
  const m = data.maps.monsters.get(firstMonster);
  const r = C.castSpell(data, h, spell('SPELL_010'), mkMon(), 0);
  assert.ok(r.ok); assert.equal(h.summons.length, 1);
  assert.equal(h.summons[0].maxHp, Math.max(1, Math.round(m.stats.hp * 0.4)));
  assert.equal(h.summons[0].expiresAt, 45);
  C.castSpell(data, h, spell('SPELL_010'), mkMon(), 30);
  assert.equal(h.summons.length, 1); assert.equal(h.summons[0].createdAt, 2);
});
test('Legião do Abismo invoca 2 por 35 s e expiram', () => {
  const h = mkHero();
  const r = C.castSpell(data, h, spell('SPELL_022'), mkMon(), 0);
  assert.ok(r.ok); assert.equal(r.summoned.created.length, 2); assert.equal(h.summons.length, 2);
  assert.equal(S.active(h, 34).length, 2); assert.equal(S.active(h, 35).length, 0);
});
test('tickSummons: cada sombra ataca no intervalo e para ao expirar', () => {
  const h = mkHero(), t = mkMon();
  C.castSpell(data, h, spell('SPELL_022'), t, 0);
  const log = S.tickSummons(data, h, t, 4);
  assert.equal(log.length, 4); // 2 sombras × ataques em 2 s e 4 s
  assert.ok(t.hp < 1000);
  const n = S.tickSummons(data, h, t, 100).length;
  assert.equal(n, 2 * 15); // até 35 s: ataques em 6..34 (15 por sombra)
  assert.equal(h.summons.length, 0);
});
test('hitSummon remove sombra morta; pickMonsterTarget escolhe dono ou sombra', () => {
  const h = mkHero(); C.castSpell(data, h, spell('SPELL_022'), mkMon(), 0);
  const id = h.summons[0].id;
  assert.equal(S.pickMonsterTarget(h, 1, () => 0).kind, 'owner');
  assert.deepEqual(S.pickMonsterTarget(h, 1, () => 0.99).kind, 'summon');
  assert.ok(S.hitSummon(h, id, 9999).dead); assert.equal(h.summons.length, 1);
  assert.equal(S.hitSummon(h, 'x', 1).reason, 'invocacao_inexistente');
});
