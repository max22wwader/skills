'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');

const data = loadData();
const spell = (id) => data.maps.spells.get(id);
const mkCaster = (over = {}) => ({ stats: { magic: 100, hp: 1000 }, hp: 1000, mana: 500, mastery: {}, cooldowns: {}, rng: () => 0.99, ...over });

test('Fogo é 1.5x contra Lobo-de-Cinza (fraco a Fogo) e 0 contra Mula-sem-Cabeça (imune)', () => {
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', C.spawnMonster(data, 'MOB_001')), 1.5);
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', C.spawnMonster(data, 'MOB_002')), 0);
  assert.strictEqual(C.elementMultiplier('ELEM_EARTH', C.spawnMonster(data, 'MOB_001')), 0.5);
});
test('matriz elemento vs elemento', () => {
  const el = data.raw.elements;
  assert.strictEqual(C.matrixMultiplier(el, 'ELEM_WATER', 'ELEM_FIRE'), 1.5);
  assert.strictEqual(C.matrixMultiplier(el, 'ELEM_FIRE', 'ELEM_WATER'), 0.5);
  assert.strictEqual(C.matrixMultiplier(el, 'ELEM_PHYSICAL', 'ELEM_FIRE'), 1.0);
});
test('redução de mana por grau: Lança Solar (25) no grau 5 custa 15; grau 7 custa 9', () => {
  assert.strictEqual(C.spellCost(data, spell('SPELL_001'), 1).amount, 25);
  assert.strictEqual(C.spellCost(data, spell('SPELL_001'), 5).amount, 15);
  assert.strictEqual(C.spellCost(data, spell('SPELL_001'), 7).amount, 9);
});
test('conjuração: gasta mana, causa dano, respeita recarga', () => {
  const c = mkCaster(), t = C.spawnMonster(data, 'MOB_001');
  const r = C.castSpell(data, c, spell('SPELL_001'), t, 0);
  assert.ok(r.ok && r.damage > 0 && c.mana === 475 && t.hp < t.stats.hp);
  assert.strictEqual(C.castSpell(data, c, spell('SPELL_001'), t, 1).reason, 'em_recarga');
  assert.ok(C.castSpell(data, c, spell('SPELL_001'), t, 4).ok);
});
test('maestria maior aumenta o dano', () => {
  const lo = C.castSpell(data, mkCaster(), spell('SPELL_001'), C.spawnMonster(data, 'MOB_001'), 0);
  const hi = C.castSpell(data, mkCaster({ mastery: { ELEM_FIRE: 5 } }), spell('SPELL_001'), C.spawnMonster(data, 'MOB_001'), 0);
  assert.ok(hi.damage > lo.damage);
});
test('imune não sofre dano; mana insuficiente e domínio insuficiente falham', () => {
  const t = C.spawnMonster(data, 'MOB_002');
  assert.strictEqual(C.castSpell(data, mkCaster(), spell('SPELL_001'), t, 0).damage, 0);
  assert.strictEqual(C.castSpell(data, mkCaster({ mana: 1 }), spell('SPELL_002'), t, 0).reason, 'mana_insuficiente');
  assert.strictEqual(C.castSpell(data, mkCaster(), spell('SPELL_004'), t, 0).reason, 'dominio_insuficiente');
});
test('reação Água + Eletricidade (Descarga em Área) dentro de 5s; fora da janela, não', () => {
  const caster = mkCaster({ mastery: { ELEM_ELECTRIC: 3 } });
  let t = C.spawnMonster(data, 'MOB_001');
  C.castSpell(data, caster, spell('SPELL_002'), t, 0);
  const r = C.castSpell(data, caster, spell('SPELL_004'), t, 4);
  assert.strictEqual(r.reaction && r.reaction.name, 'Descarga em Área');
  assert.deepStrictEqual(Object.keys(t.auras), []);
  t = C.spawnMonster(data, 'MOB_001');
  const c2 = mkCaster({ mastery: { ELEM_ELECTRIC: 3 } });
  C.castSpell(data, c2, spell('SPELL_002'), t, 0);
  assert.strictEqual(C.castSpell(data, c2, spell('SPELL_004'), t, 6).reaction, null);
});
test('Pacto Carmesim custa 15% de HP', () => {
  const c = mkCaster({ mastery: { ELEM_BLOOD: 6 } });
  const r = C.castSpell(data, c, spell('SPELL_012'), C.spawnMonster(data, 'MOB_001'), 0);
  assert.ok(r.ok && c.hp === 850);
});

test('fórmula: (base*maestria*elem*reação) - defesa*0.5, arredondada', () => {
  const t = C.spawnMonster(data, 'MOB_001'); // def 10, fraco a Fogo
  assert.strictEqual(C.castSpell(data, mkCaster(), spell('SPELL_001'), t, 0).damage, 145); // 100*1*1.5 - 5
});
test('crítico: 1.5x antes da defesa (rng injetado) e 10% de chance base', () => {
  const t = C.spawnMonster(data, 'MOB_001');
  const r = C.castSpell(data, mkCaster({ rng: () => 0 }), spell('SPELL_001'), t, 0);
  assert.ok(r.isCrit && r.damage === 220); // 150*1.5 - 5
  assert.strictEqual(C.cfg(data).critChance, 0.10);
  assert.strictEqual(C.castSpell(data, mkCaster({ rng: () => 0.1 }), spell('SPELL_001'), C.spawnMonster(data, 'MOB_001'), 0).isCrit, false);
});
test('reação aplica damage_multiplier (Água+Eletricidade 1.35x) no golpe que a dispara', () => {
  const c = mkCaster({ mastery: { ELEM_ELECTRIC: 3 } }), t = C.spawnMonster(data, 'MOB_001');
  C.castSpell(data, c, spell('SPELL_002'), t, 0);
  const r = C.castSpell(data, c, spell('SPELL_004'), t, 4);
  assert.strictEqual(r.reaction.radius_m, 6);
  assert.strictEqual(r.damage, 171); // 100*1.30*1.0*1.35 - 5 = 170.5
});
test('8 reações têm multiplicador definido', () => {
  assert.ok(data.raw.elements.reactions.every((r) => typeof r.damage_multiplier === 'number'));
  assert.strictEqual(data.raw.elements.reactions.length, 8);
});
test('BOSS_003: Fogo 1.0x com carapaça de Terra, 1.5x depois de quebrada', () => {
  const t = C.spawnMonster(data, 'BOSS_003');
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', t), 1.0);
  t.state.carapaceBroken = true;
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', t), 1.5);
});
test('ataque físico: dano mínimo 1 e imunidade real = 0', () => {
  const wolf = C.spawnMonster(data, 'MOB_001');
  assert.strictEqual(C.physicalAttack(data, wolf, C.spawnMonster(data, 'BOSS_003'), { rng: () => 0.99 }).damage, 1);
  assert.strictEqual(C.computeDamage(data, { base: 100, elemMult: 0, defense: 0, rng: () => 0.99 }).damage, 0);
});
