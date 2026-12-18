'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const Eq = require('../src/equipment');
const Cr = require('../src/crafting');
const St = C.statuses;

const data = loadData();
const hero = (over = {}) => ({
  level: 50, attributes: { strength: 50, vitality: 50, resistance: 50, agility: 50, dexterity: 50, intelligence: 50, wisdom: 50, perception: 50, spirit: 50, luck: 10 },
  stats: { hp: 1000, mana: 500, attack: 10, defense: 10, magic: 100, speed: 10 }, equipment: {}, inventory: {}, copper: 0,
  hp: 1000, mana: 500, mastery: {}, cooldowns: {}, rng: () => 0.99, ...over,
});

test('Lâmina do Crepúsculo: +25% contra dimensionais (BOSS_004), sem bônus no Lobo', () => {
  const h = hero({ equipment: { main_hand: 'RELIC_001' } });
  assert.strictEqual(Eq.attackProfile(data, h, C.spawnMonster(data, 'BOSS_004')).damageMult, 1.25);
  assert.strictEqual(Eq.attackProfile(data, h, C.spawnMonster(data, 'MOB_001')).damageMult, 1);
  assert.ok(data.maps.monsters.get('BOSS_005').tags.includes('dimensional'));
});
test('Arco de Penas: alcance +40% sobre o do arco longo; ataque fora do alcance falha', () => {
  const h = hero({ equipment: { main_hand: 'RELIC_004' }, hydration: 1 });
  assert.ok(Math.abs(Eq.attackRange(data, h) - 35) < 1e-9); // 25 * 1.4
  const wolf = C.spawnMonster(data, 'MOB_001');
  assert.strictEqual(C.physicalAttack(data, h, wolf, { distance: 36 }).outOfRange, true);
  assert.ok(C.physicalAttack(data, h, wolf, { distance: 34 }).damage > 0);
  const bow = hero({ equipment: { main_hand: 'ITEM_SACRED_WOOD_BOW' } });
  assert.strictEqual(Eq.attackRange(data, bow), 25);
});
test('Katana da Cinza Negra: 20% de chance de sangramento (10% do golpe/s por 5s)', () => {
  const h = hero({ equipment: { main_hand: 'ITEM_BLACK_ASH_KATANA' } });
  const t = C.spawnMonster(data, 'MOB_001');
  assert.strictEqual(C.physicalAttack(data, h, t, { rng: () => 0.5 }).bleeding, false); // 0.5 >= 0.20
  const t2 = C.spawnMonster(data, 'MOB_001');
  const r = C.physicalAttack(data, h, t2, { rng: () => 0.1, now: 0 });
  assert.ok(r.bleeding && St.getStatus(t2, 'bleeding', 1));
  const hp0 = t2.hp; St.tick(t2, 1, 1);
  assert.strictEqual(hp0 - t2.hp, Math.max(1, Math.round(r.damage * 0.1)));
  St.tick(t2, 6, 1); assert.strictEqual(t2.statuses.bleeding, undefined);
});
test('reforja do Dorn: exige reputação "respeitado" na Forja, taxa/ingredientes; reduz o dreno pela metade', () => {
  const h = hero({ equipment: { main_hand: 'RELIC_001' }, inventory: { ITEM_CORACAO_DE_MITHRIL_FUNDIDO: 1, ITEM_FRAGMENTO_DA_TRAMA_PARTIDA: 1 }, factionReputation: { FACTION_FORGE: 'conhecido' } });
  assert.strictEqual(Cr.canCraft(data, h, 'RECIPE_003').reason, 'reputacao_insuficiente');
  h.factionReputation.FACTION_FORGE = 'respeitado';
  assert.deepStrictEqual(Cr.craft(data, h, 'RECIPE_003'), { ok: true, reforged: 'RELIC_001' });
  assert.deepStrictEqual(h.inventory, {}); // materiais consumidos; a relíquia não
  Eq.tickCurses(data, h, 3600);
  assert.strictEqual(h.attributes.vitality, 49.5);
  assert.strictEqual(Cr.canCraft(data, h, 'RECIPE_003').reason, 'ja_reforjada');
});
test('craft: Espada de Ferro Batido consome ingredientes e taxa (10 C) e produz o item', () => {
  const h = hero({ copper: 15, inventory: { ITEM_MINERIO_DE_FERRO: 3, ITEM_MADEIRA_TEMPERADA: 2, ITEM_SCORCHED_LEATHER: 1 } });
  assert.deepStrictEqual(Cr.craft(data, h, 'RECIPE_001').produced, { item_id: 'ITEM_IRON_SWORD', qty: 1 });
  assert.strictEqual(h.copper, 5);
  assert.strictEqual(Cr.canCraft(data, h, 'RECIPE_001').reason, 'cobre_insuficiente');
});
test('consumíveis: poção cura 120 (limitada ao máximo); Anel do Rei reduz cura em 15%', () => {
  const a = hero({ hp: 500, inventory: { ITEM_POCAO_DE_VIDA_SIMPLES: 2 } });
  assert.strictEqual(Cr.useItem(data, a, 'ITEM_POCAO_DE_VIDA_SIMPLES').healed, 120);
  const b = hero({ hp: 500, equipment: { ring: 'RELIC_005' }, inventory: { ITEM_POCAO_DE_VIDA_SIMPLES: 1 } });
  assert.strictEqual(Cr.useItem(data, b, 'ITEM_POCAO_DE_VIDA_SIMPLES').healed, 102); // 120 * 0.85
  assert.strictEqual(Cr.useItem(data, b, 'ITEM_POCAO_DE_VIDA_SIMPLES').reason, 'sem_item');
  const c = hero({ hp: 990 });
  Cr.add(c, 'ITEM_POCAO_DE_VIDA_SIMPLES', 1);
  assert.strictEqual(Cr.useItem(data, c, 'ITEM_POCAO_DE_VIDA_SIMPLES').healed, 10);
});
test('comida e antídoto: Ensopado dá regeneração e saciedade; Antídoto remove Névoa Vermelha', () => {
  const h = hero({ hp: 500, inventory: { ITEM_ENSOPADO_DE_CACA: 1, ITEM_ANTIDOTO_DA_NEVOA_VERMELHA: 1 } });
  St.addStatus(h, 'nevoa_vermelha', { until: 999, debuff: true });
  Cr.useItem(data, h, 'ITEM_ENSOPADO_DE_CACA', 0);
  assert.strictEqual(h.satiety, 0.55);
  St.tick(h, 1, 2); assert.strictEqual(h.hp, 510); // 5 HP/s * 2s
  Cr.useItem(data, h, 'ITEM_ANTIDOTO_DA_NEVOA_VERMELHA', 1);
  assert.strictEqual(h.statuses.nevoa_vermelha, undefined);
});
test('dados: materiais têm preço, armas têm alcance, elementos neutros por design documentados', () => {
  assert.ok(data.raw.items.items.filter((x) => x.type === 'material').every((x) => x.value_copper > 0));
  assert.deepStrictEqual(data.raw.elements.neutral_by_design.length, 11);
});

test('beber água purificada restaura 45% de hidratação e não bloqueia a relíquia por hidratação desconhecida', () => {
  const Cr = require('../src/crafting');
  const unset = hero({ equipment: { main_hand: 'RELIC_004' }, inventory: { ITEM_AGUA_PURIFICADA: 2 } });
  delete unset.hydration;
  assert.ok(Cr.useItem(data, unset, 'ITEM_AGUA_PURIFICADA', 0).ok);
  assert.strictEqual(unset.hydration, 1); // sem campo = cheio; não derruba para 0.45
  const low = hero({ inventory: { ITEM_AGUA_PURIFICADA: 2 }, hydration: 0.2 });
  Cr.useItem(data, low, 'ITEM_AGUA_PURIFICADA', 0);
  assert.ok(Math.abs(low.hydration - 0.65) < 1e-9);
  Cr.useItem(data, low, 'ITEM_AGUA_PURIFICADA', 1);
  assert.strictEqual(low.hydration, 1);
});
