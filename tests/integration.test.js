'use strict';
// Varre o banco inteiro exercitando todo o código já feito (carregador, combate, status, equipamentos, crafting).
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const Eq = require('../src/equipment');
const Cr = require('../src/crafting');
const St = C.statuses;

const data = loadData();
const ATTRS = ['strength', 'vitality', 'resistance', 'agility', 'dexterity', 'intelligence', 'wisdom', 'perception', 'spirit', 'luck'];
const maxed = () => ({ level: 100, attributes: Object.fromEntries(ATTRS.map((a) => [a, 100])), stats: { hp: 5000, mana: 9999, attack: 100, defense: 50, magic: 200, speed: 20 },
  equipment: {}, inventory: {}, copper: 1e6, hp: 5000, mana: 9999, cooldowns: {}, rng: () => 0.99, hydration: 1,
  mastery: Object.fromEntries(data.raw.elements.elements.map((e) => [e.id, 7])), deityReputation: { DEITY_SOLARA: 'hostil' }, factionReputation: Object.fromEntries([...data.maps.factions.keys()].map((f) => [f, 'heroi'])) });

test('banco válido e contagens esperadas', () => {
  assert.deepStrictEqual(data.errors, []);
  assert.deepStrictEqual(data.counts, { elementos: 20, itens: data.counts.itens, reliquias: 5, magias: 31, monstros: 15, receitas: 7, faccoes: 8, missoes: 29, biomas: 11, fauna: 25, npcs: 20, estruturas: 20, construcoes_magicas: 8 });
});
test('toda magia x todo monstro: sem exceção, dano finito >= 0, mana/HP consumidos', () => {
  for (const spell of data.raw.spells.spells) {
    for (const monster of data.raw.monsters.monsters) {
      const c = { ...maxed(), defeated: ['MOB_001'] }, t = C.spawnMonster(data, monster.id);
      const r = C.castSpell(data, c, spell, t, 0);
      assert.ok(r.ok, `${spell.id} vs ${monster.id}: ${r.reason}`);
      assert.ok(Number.isFinite(r.damage) && r.damage >= 0, `${spell.id} vs ${monster.id}`);
      if (r.elementMultiplier === 0 && spell.base_power > 0) assert.strictEqual(r.damage, 0);
    }
  }
});
test('todo monstro é instanciável e todo drop referencia item existente com chance válida', () => {
  for (const m of data.raw.monsters.monsters) {
    const t = C.spawnMonster(data, m.id);
    assert.strictEqual(t.hp, m.stats.hp);
    assert.ok(Number.isInteger(m.respawn_seconds) && m.respawn_seconds >= 0 && m.regions.length > 0, m.id);
    for (const d of m.drops) assert.ok(data.maps.items.has(d.item_id) && d.chance > 0 && d.chance <= 1 && d.min <= d.max);
  }
});
test('toda reação é disparável (par de elementos) e seus efeitos aplicam sem erro', () => {
  for (const r of data.raw.elements.reactions) {
    const [a, b] = r.elements;
    const t = C.spawnMonster(data, 'MOB_001'), att = maxed();
    C.physicalAttack(data, att, t, { element: a, now: 0 });
    const out = C.physicalAttack(data, att, t, { element: b, now: 2, allies: [maxed()], nearby: [C.spawnMonster(data, 'MOB_001')] });
    assert.strictEqual(out.reaction && out.reaction.id, r.id, r.name);
    assert.ok(out.effects.length === 1 || r.effect === undefined, r.name);
  }
});
test('toda reação expira fora da janela de 5s', () => {
  for (const r of data.raw.elements.reactions) {
    const t = C.spawnMonster(data, 'MOB_001'), att = maxed();
    C.physicalAttack(data, att, t, { element: r.elements[0], now: 0 });
    assert.strictEqual(C.physicalAttack(data, att, t, { element: r.elements[1], now: 6 }).reaction, null);
  }
});
test('toda relíquia: equipável com requisitos, stats finitos, maldição aplicável', () => {
  for (const r of data.raw.relics.relics) {
    const h = maxed(), res = Eq.equip(data, h, r.id);
    assert.ok(res.ok, `${r.id}: ${res.reason}`);
    const s = Eq.combatStats(data, h);
    for (const k of ['attack', 'defense', 'magic', 'speedMultiplier', 'manaCostReduction', 'staminaCostMultiplier', 'potionHealMultiplier']) assert.ok(Number.isFinite(s[k]), `${r.id}.${k}`);
    Eq.tickCurses(data, h, 7200); Eq.onDeath(data, h, 0, () => 0);
    assert.ok(Number.isFinite(h.attributes.vitality));
    assert.strictEqual(C.physicalAttack(data, h, C.spawnMonster(data, 'MOB_001'), { rng: () => 0.99 }).damage >= 0, true);
  }
});
test('todo equipamento oficial: equipável e soma ao combate', () => {
  for (const it of data.raw.items.items.filter((x) => ['weapon', 'armor'].includes(x.type))) {
    const h = maxed();
    assert.ok(Eq.equip(data, h, it.id).ok, it.id);
    const s = Eq.combatStats(data, h);
    assert.ok(s.attack + s.defense >= 100 + 50, it.id);
  }
});
test('toda receita é fabricável com os ingredientes e a taxa corretos', () => {
  for (const r of data.raw.recipes.recipes) {
    const h = maxed();
    h.inventory = {};
    for (const g of r.ingredients) { if (g.item_id.startsWith('RELIC_')) h.inventory[g.item_id] = 1; else h.inventory[g.item_id] = g.qty; }
    assert.ok(Cr.craft(data, h, r.id).ok, r.id);
    if (r.output.item_id) assert.strictEqual(Cr.qty(h, r.output.item_id), r.output.qty, r.id);
  }
});
test('todo consumível com efeito é utilizável', () => {
  for (const it of data.raw.items.items.filter((x) => x.effect)) {
    const h = maxed(); h.hp = 100; Cr.add(h, it.id, 1);
    assert.ok(Cr.useItem(data, h, it.id).ok, it.id);
  }
});
test('cenário: herói equipado derrota o Lobo-de-Cinza com magia + arma, e recebe drops válidos', () => {
  const h = maxed(); Eq.equip(data, h, 'ITEM_IRON_SWORD');
  const wolf = C.spawnMonster(data, 'MOB_001');
  let t = 0;
  while (wolf.hp > 0 && t < 60) {
    C.castSpell(data, h, data.maps.spells.get('SPELL_001'), wolf, t);
    C.physicalAttack(data, h, wolf, { now: t });
    t += 1;
  }
  assert.ok(wolf.hp <= 0);
  for (const d of wolf.drops) Cr.add(h, d.item_id, d.min);
  assert.ok(Cr.qty(h, 'ITEM_RAW_MEAT') >= 1);
});
test('combate contra Colosso: carapaça de Terra, depois dano pleno de Fogo', () => {
  const t = C.spawnMonster(data, 'BOSS_003');
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', t), 1.0);
  t.state.carapaceBroken = true;
  assert.strictEqual(C.elementMultiplier('ELEM_FIRE', t), 1.5);
});
