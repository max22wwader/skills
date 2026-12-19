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
  assert.strictEqual(C.castSpell(data, mkCaster(), spell('SPELL_001'), t, 0).damage, 198); // (100+35)*1.5 - 5 = 197.5
});
test('crítico: 1.5x antes da defesa (rng injetado) e 10% de chance base', () => {
  const t = C.spawnMonster(data, 'MOB_001');
  const r = C.castSpell(data, mkCaster({ rng: () => 0 }), spell('SPELL_001'), t, 0);
  assert.ok(r.isCrit && r.damage === 299); // 135*1.5*1.5 - 5 = 298.75
  assert.strictEqual(C.cfg(data).critChance, 0.10);
  assert.strictEqual(C.castSpell(data, mkCaster({ rng: () => 0.1 }), spell('SPELL_001'), C.spawnMonster(data, 'MOB_001'), 0).isCrit, false);
});
test('reação aplica damage_multiplier (Água+Eletricidade 1.35x) no golpe que a dispara', () => {
  const c = mkCaster({ mastery: { ELEM_ELECTRIC: 3 } }), t = C.spawnMonster(data, 'MOB_001');
  C.castSpell(data, c, spell('SPELL_002'), t, 0);
  const r = C.castSpell(data, c, spell('SPELL_004'), t, 4);
  assert.strictEqual(r.reaction.radius_m, 6);
  assert.strictEqual(r.damage, 267); // (100+55)*1.30*1.35 - 5 = 267.0
});
test('14 reações têm multiplicador definido', () => {
  assert.ok(data.raw.elements.reactions.every((r) => typeof r.damage_multiplier === 'number'));
  assert.strictEqual(data.raw.elements.reactions.length, 14);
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

test('base_power soma ao magic; base_power 0 e cura não causam dano', () => {
  assert.ok(data.raw.spells.spells.every((x) => typeof x.base_power === 'number'));
  for (const id of ['SPELL_005', 'SPELL_008', 'SPELL_010', 'SPELL_011', 'SPELL_012']) {
    const c = mkCaster({ defeated: ['MOB_001'], mastery: { ELEM_EARTH: 2, ELEM_LIGHT: 3, ELEM_SPIRIT: 4, ELEM_ARCANE: 5, ELEM_BLOOD: 6 } });
    assert.strictEqual(C.castSpell(data, c, spell(id), C.spawnMonster(data, 'MOB_001'), 0).damage, 0, id);
  }
  const c = mkCaster({ mastery: { ELEM_ICE: 2 } });
  assert.ok(C.castSpell(data, c, spell('SPELL_003'), C.spawnMonster(data, 'MOB_001'), 0).damage > 0);
});
test('Purificação Divina: +25% contra undead/demon (Oni é demon), sem bônus no Lobo', () => {
  const hit = (monster) => {
    const t = C.spawnMonster(data, monster), a = { stats: { attack: 100 } };
    C.physicalAttack(data, a, t, { element: 'ELEM_SPIRIT', now: 0, rng: () => 0.99 });
    return C.physicalAttack(data, a, t, { element: 'ELEM_LIGHT', now: 1, rng: () => 0.99 });
  };
  const oni = hit('MOB_009'), wolf = hit('MOB_001');
  assert.strictEqual(oni.reaction.name, 'Purificação Divina');
  assert.strictEqual(oni.damage, 133); // 100*1.45*1.25 - 96*0.5 = 133.25
  assert.strictEqual(wolf.damage, 213); // Lobo fraco a Luz: 100*1.5*1.45 - 5 = 212.5 (sem bônus de tag)
  assert.deepStrictEqual(data.maps.monsters.get('MOB_002').tags, ['undead']);
});

test('cura (Pulso de Aurora): (magic+base_power)*maestria, limitada ao HP máximo, em conjurador e aliados; remove maldição', () => {
  const ally = { stats: { hp: 1000 }, hp: 100, statuses: { hex: { until: 99, curse: true }, slow: { until: 99, debuff: true } } };
  const c = mkCaster({ mastery: { ELEM_LIGHT: 3 }, hp: 950 });
  const foe = C.spawnMonster(data, 'MOB_001');
  const r = C.castSpell(data, c, spell('SPELL_008'), foe, 0, { allies: [ally] });
  assert.ok(r.ok && r.damage === 0);
  assert.strictEqual(ally.hp, 100 + Math.round((100 + 45) * 1.30)); // 289
  assert.strictEqual(c.hp, 1000); // limitado ao máximo
  assert.deepStrictEqual(Object.keys(ally.statuses), ['slow']);
  assert.strictEqual(foe.hp, foe.stats.hp); // inimigo intocado
  assert.deepStrictEqual(foe.auras, {});    // sem aura no inimigo
  assert.strictEqual(c.mana, 500 - 32);     // 40 mana -20% (grau 3)
});
