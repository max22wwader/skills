'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const St = C.statuses;

const data = loadData();
const spell = (id) => data.maps.spells.get(id);
const caster = (mastery = {}, over = {}) => ({ stats: { magic: 100, attack: 100, hp: 1000, mana: 600 }, hp: 1000, mana: 500, mastery, cooldowns: {}, rng: () => 0.99, defeated: ['MOB_001'], ...over });
const wolf = () => C.spawnMonster(data, 'MOB_001');
const react = (first, second, mastery, t = wolf(), c = caster(mastery), opts) => {
  C.castSpell(data, c, spell(first), t, 0);
  return { r: C.castSpell(data, c, spell(second), t, 3, opts), t, c };
};

test('Congelamento Profundo: imobiliza por 4s e expira', () => {
  const { r, t } = react('SPELL_002', 'SPELL_003', { ELEM_ICE: 2 });
  assert.strictEqual(r.reaction.name, 'Congelamento Profundo');
  assert.ok(St.isImmobilized(t, 4) && St.moveSpeedMultiplier(t, 4) === 0);
  assert.ok(!St.isImmobilized(t, 7)); // 3 + 4s
});
test('Estilhaço: +50% só no 1º golpe contundente em alvo congelado', () => {
  const { t, c } = react('SPELL_002', 'SPELL_003', { ELEM_ICE: 2 });
  const hit = () => C.physicalAttack(data, c, t, { now: 4, damageType: 'blunt', rng: () => 0.99 }).damage;
  assert.strictEqual(hit(), 145); // 100*1.5 - 5
  assert.strictEqual(hit(), 95);
});
test('Lama Pesada: lentidão 40% e esquiva bloqueada', () => {
  const { t } = react('SPELL_002', 'SPELL_005', { ELEM_EARTH: 2 });
  assert.strictEqual(St.moveSpeedMultiplier(t, 4), 0.6);
  assert.ok(!St.canDodge(t, 4) && St.canDodge(t, 10));
});
test('Vapor Cegante: alvo cego não acerta ataque à distância', () => {
  const { t, c } = react('SPELL_001', 'SPELL_003', { ELEM_ICE: 2 });
  assert.strictEqual(C.physicalAttack(data, t, c, { now: 4, ranged: true }).missed, true);
  assert.strictEqual(C.physicalAttack(data, t, c, { now: 8, ranged: true, rng: () => 0.99 }).missed, undefined);
});
test('Crescimento Selvagem: regenera 3%/s de HP em conjurador e aliados', () => {
  const ally = { stats: { hp: 1000 }, hp: 500 };
  const { c } = react('SPELL_002', 'SPELL_007', { ELEM_NATURE: 2 }, wolf(), caster({ ELEM_NATURE: 2 }), { allies: [ally] });
  St.tick(ally, 4, 1);
  assert.strictEqual(ally.hp, 530);
  c.hp = 900; St.tick(c, 4, 2);
  assert.strictEqual(c.hp, 960);
  St.tick(ally, 9, 1); // expirado
  assert.strictEqual(ally.statuses.regen, undefined);
});
test('Purificação Divina: remove debuffs do conjurador e aliados', () => {
  const c = caster({ ELEM_LIGHT: 3, ELEM_SPIRIT: 4 });
  St.addStatus(c, 'slowed', { until: 99, debuff: true, slowPercent: 0.4 });
  const ally = { stats: { hp: 100 }, hp: 100 };
  St.addStatus(ally, 'blinded', { until: 99, debuff: true });
  const t = wolf();
  C.physicalAttack(data, c, t, { element: 'ELEM_LIGHT', now: 0, rng: () => 0.99 }); // aura de Luz (a cura não marca inimigos)
  const r = C.castSpell(data, c, spell('SPELL_010'), t, 3, { allies: [ally] });
  assert.strictEqual(r.reaction.name, 'Purificação Divina');
  assert.strictEqual(r.effects[0].removed, 2);
  assert.ok(!St.getStatus(c, 'slowed', 4) && !St.getStatus(ally, 'blinded', 4));
});
test('Corrupção Espiritual: -25% defesa mágica por 6s e 10% do dano vira mana', () => {
  const { r, t } = react('SPELL_010', 'SPELL_009', { ELEM_SPIRIT: 4, ELEM_DARK: 4 });
  assert.strictEqual(r.reaction.name, 'Corrupção Espiritual');
  assert.strictEqual(St.magicDefenseMultiplier(t, 4), 0.75);
  assert.strictEqual(St.magicDefenseMultiplier(t, 10), 1);
  const c = caster(); c.mana = 100;
  St.applyReactionEffects(data.raw.elements.reactions.find((x) => x.id === 'REACT_008'), { caster: c, target: wolf(), now: 0, damage: 200 });
  assert.strictEqual(c.mana, 120);
});
test('Corrupção reduz a defesa nos golpes mágicos seguintes', () => {
  const t = C.spawnMonster(data, 'BOSS_004'); // def 195
  const base = C.castSpell(data, caster({ ELEM_ELECTRIC: 3 }), spell('SPELL_004'), t, 0).damage;
  const t2 = C.spawnMonster(data, 'BOSS_004');
  St.addStatus(t2, 'corrupted', { until: 99, debuff: true, magicDefenseReduction: 0.25 });
  const reduced = C.castSpell(data, caster({ ELEM_ELECTRIC: 3 }), spell('SPELL_004'), t2, 0).damage;
  assert.ok(reduced > base);
});
test('Descarga em Área: choque também nos alvos próximos', () => {
  const near = wolf();
  const { r } = react('SPELL_002', 'SPELL_004', { ELEM_ELECTRIC: 3 }, wolf(), caster({ ELEM_ELECTRIC: 3 }), { nearby: [near] });
  assert.strictEqual(r.effects[0].targets, 2);
  assert.ok(St.getStatus(near, 'shocked', 4));
});
test('Tempestade de Chamas: empurrão', () => {
  const { r } = react('SPELL_001', 'SPELL_006', {});
  assert.strictEqual(r.reaction.name, 'Tempestade de Chamas');
  assert.strictEqual(r.effects[0].knockback, true);
});
