'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const Eq = require('../src/equipment');
const St = require('../src/statuses');

const data = loadData();
const hero = (over = {}) => ({
  level: 50, attributes: { strength: 50, vitality: 50, resistance: 50, agility: 50, dexterity: 50, intelligence: 50, wisdom: 50, perception: 50, spirit: 50, luck: 10 },
  stats: { hp: 1000, mana: 5000, attack: 100000, defense: 10, magic: 100, speed: 10 }, equipment: {}, mana: 5000, hp: 1000,
  mastery: { ELEM_FIRE: 7, ELEM_ARCANE: 7, ELEM_WATER: 7 }, cooldowns: {}, rng: () => 0.99, ...over,
});
const NEW = {
  ITEM_CAJADO_DE_MADEIRA_SIMPLES: ['staff', 'magic', 'main_hand', 'ELEM_ARCANE'],
  ITEM_CAJADO_DE_BRASA_DO_BOITATA: ['staff', 'magic', 'main_hand', 'ELEM_FIRE'],
  ITEM_CAJADO_DAS_MARES_DE_IARA: ['staff', 'magic', 'main_hand', 'ELEM_WATER'],
  ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL: ['staff', 'magic', 'main_hand', 'ELEM_ELECTRIC'],
  ITEM_VARINHA_DE_CRISTAL_ARCANO: ['wand', 'magic', 'main_hand', 'ELEM_ARCANE'],
  ITEM_GRIMORIO_DE_PEDRA_VIVA: ['grimoire', 'magic', 'off_hand', 'ELEM_ARCANE'],
  ITEM_MACHADO_DE_GUERRA_NORDICO: ['axe', 'slashing', 'main_hand', undefined],
  ITEM_MARTELO_DE_FERROPROFUNDO: ['hammer', 'blunt', 'main_hand', undefined],
  ITEM_FOICE_DO_CREPUSCULO: ['scythe', 'slashing', 'main_hand', 'ELEM_DARK'],
  ITEM_ADAGAS_GEMEAS_DA_SOMBRA: ['dagger', 'piercing', 'main_hand', 'ELEM_DARK'],
};

test('os 10 itens novos existem com classe, tipo de dano, slot e elemento', () => {
  for (const [id, [wc, dt, slot, el]] of Object.entries(NEW)) {
    const it = data.maps.items.get(id);
    assert.ok(it, id);
    assert.deepStrictEqual([it.weapon_class, it.damage_type, it.slot, it.element], [wc, dt, slot, el], id);
    assert.ok(data.raw.items.weapon_classes[wc].range_m > 0);
  }
});

test('todas as armas (itens e relíquias) têm damage_type válido', () => {
  const ok = data.raw.items.damage_types;
  for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.type === 'weapon') assert.ok(ok.includes(it.damage_type), it.id);
  assert.deepStrictEqual(data.raw.items.damage_types, ['slashing', 'piercing', 'blunt', 'magic']);
});

test('requisitos de atributos dos itens novos', () => {
  const weak = hero({ attributes: {} });
  assert.strictEqual(Eq.canEquip(data, weak, 'ITEM_CAJADO_DE_MADEIRA_SIMPLES').reason, 'atributo_insuficiente:intelligence');
  assert.strictEqual(Eq.canEquip(data, hero({ attributes: { intelligence: 16, wisdom: 11 } }), 'ITEM_CAJADO_DE_BRASA_DO_BOITATA').reason, 'atributo_insuficiente:wisdom');
  assert.strictEqual(Eq.canEquip(data, hero({ attributes: { strength: 20, resistance: 11 } }), 'ITEM_MARTELO_DE_FERROPROFUNDO').reason, 'atributo_insuficiente:resistance');
  for (const id of Object.keys(NEW)) assert.ok(Eq.canEquip(data, hero(), id).ok, id);
});

test('grimório vai para a mão secundária e convive com o cajado', () => {
  const h = hero();
  assert.strictEqual(Eq.equip(data, h, 'ITEM_CAJADO_DE_BRASA_DO_BOITATA').slot, 'main_hand');
  assert.strictEqual(Eq.equip(data, h, 'ITEM_GRIMORIO_DE_PEDRA_VIVA').slot, 'off_hand');
  const cs = Eq.combatStats(data, h);
  assert.strictEqual(cs.magic, 100 + 65 + 55);
  assert.ok(Math.abs(cs.manaCostReduction - 0.22) < 1e-9);
});

test('cajado reduz o custo de mana da magia', () => {
  const sp = data.maps.spells.get('SPELL_001');
  const spend = (h) => { const m0 = h.mana; const r = C.castSpell(data, h, sp, C.spawnMonster(data, 'MOB_001'), 0); assert.ok(r.ok, r.reason); return m0 - h.mana; };
  const plain = spend(hero());
  const h = hero(); Eq.equip(data, h, 'ITEM_CAJADO_DA_TEMPESTADE_CELESTIAL');
  assert.ok(spend(h) < plain);
});

test('foice soma Espírito e adagas aumentam a velocidade em 8%', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_FOICE_DO_CREPUSCULO');
  assert.strictEqual(Eq.combatStats(data, h).attributeBonuses.spirit, 12);
  const d = hero(); Eq.equip(data, d, 'ITEM_ADAGAS_GEMEAS_DA_SOMBRA');
  assert.ok(Math.abs(Eq.combatStats(data, d).speedMultiplier - 1.08) < 1e-9);
});

test('elemento do cajado define o elemento do ataque', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_CAJADO_DE_BRASA_DO_BOITATA');
  assert.strictEqual(Eq.attackProfile(data, h, C.spawnMonster(data, 'MOB_001')).element, 'ELEM_FIRE');
});

test('tipo de dano da arma usa resistências e fraquezas do monstro (MOB_004 resiste a cortante)', () => {
  const atk = (weapon, mid, opts) => { const h = hero(); Eq.equip(data, h, weapon); return C.physicalAttack(data, h, C.spawnMonster(data, mid), opts).damage; };
  const slash = atk('ITEM_MACHADO_DE_GUERRA_NORDICO', 'MOB_004', {});
  const blunt = atk('ITEM_MACHADO_DE_GUERRA_NORDICO', 'MOB_004', { damageType: 'blunt' });
  assert.ok(Math.abs(slash / blunt - 0.5) < 0.01, `${slash} / ${blunt}`);
  // MOB_007 resiste a perfurante
  const pierce = atk('ITEM_ADAGAS_GEMEAS_DA_SOMBRA', 'MOB_007', { element: 'ELEM_PHYSICAL' });
  const slash7 = atk('ITEM_ADAGAS_GEMEAS_DA_SOMBRA', 'MOB_007', { element: 'ELEM_PHYSICAL', damageType: 'slashing' });
  assert.ok(pierce < slash7);
});

test('martelo: +20% contra congelado ou Terra (uma vez só); machado não tem esse bônus', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_MARTELO_DE_FERROPROFUNDO');
  const t = (over) => ({ elements: { primary: ['ELEM_FIRE'] }, statuses: {}, ...over });
  assert.strictEqual(Eq.attackProfile(data, h, t()).damageMult, 1);
  assert.ok(Math.abs(Eq.attackProfile(data, h, t({ elements: { primary: ['ELEM_EARTH'] } })).damageMult - 1.2) < 1e-9);
  const frozen = t(); St.addStatus(frozen, 'frozen', { until: 99, debuff: true });
  assert.ok(Math.abs(Eq.attackProfile(data, h, frozen).damageMult - 1.2) < 1e-9);
  frozen.elements.primary = ['ELEM_EARTH'];
  assert.ok(Math.abs(Eq.attackProfile(data, h, frozen).damageMult - 1.2) < 1e-9);
  const a = hero(); Eq.equip(data, a, 'ITEM_MACHADO_DE_GUERRA_NORDICO');
  assert.strictEqual(Eq.attackProfile(data, a, frozen).damageMult, 1);
});

test('martelo (contundente) estilhaça alvo congelado', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_MARTELO_DE_FERROPROFUNDO');
  const boss = C.spawnMonster(data, 'BOSS_002');
  St.addStatus(boss, 'frozen', { until: 99, debuff: true, shatterAvailable: true, shatterBonus: 0.5 });
  const first = C.physicalAttack(data, h, boss, {}).damage;
  const second = C.physicalAttack(data, h, boss, {}).damage;
  assert.ok(first > second * 1.5, `${first} vs ${second}`);
});

function mutated(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'data'))) fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(dir, f));
  const p = path.join(dir, 'items.json'); const j = JSON.parse(fs.readFileSync(p, 'utf8')); fn(j); fs.writeFileSync(p, JSON.stringify(j));
  return loadData(dir).errors;
}

test('validador exige slot, stats e damage_type nas armas', () => {
  const w = (j) => j.items.find((i) => i.id === 'ITEM_MACHADO_DE_GUERRA_NORDICO');
  assert.ok(mutated((j) => { delete w(j).damage_type; }).some((e) => e.includes('damage_type')));
  assert.ok(mutated((j) => { w(j).damage_type = 'fogo'; }).some((e) => e.includes('damage_type')));
  assert.ok(mutated((j) => { delete w(j).slot; }).some((e) => e.includes('sem slot')));
  assert.ok(mutated((j) => { delete w(j).stats; }).some((e) => e.includes('stats')));
  assert.ok(mutated((j) => { w(j).weapon_class = 'tridente'; }).some((e) => e.includes('weapon_class')));
  assert.deepStrictEqual(mutated(() => {}), []);
});

test('validador checa tipos de dano dos monstros e o bônus damage_bonus_vs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'data'))) fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(dir, f));
  const p = path.join(dir, 'monsters.json'); const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  j.monsters[0].resistant_to_damage_types = ['fogo']; fs.writeFileSync(p, JSON.stringify(j));
  assert.ok(loadData(dir).errors.some((e) => e.includes('tipo de dano desconhecido fogo')));
  assert.ok(mutated((x) => { delete x.items.find((i) => i.id === 'ITEM_MARTELO_DE_FERROPROFUNDO').special.damage_bonus_vs.value; }).some((e) => e.includes('damage_bonus_vs')));
  assert.ok(mutated((x) => { x.items.find((i) => i.id === 'ITEM_MARTELO_DE_FERROPROFUNDO').special.damage_bonus_vs.elements = ['ELEM_X']; }).length > 0);
});
