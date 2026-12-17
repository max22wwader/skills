'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const Eq = require('../src/equipment');

const data = loadData();
const hero = (over = {}) => ({
  level: 50, attributes: { strength: 50, vitality: 50, resistance: 50, agility: 50, dexterity: 50, intelligence: 50, wisdom: 50, perception: 50, spirit: 50, luck: 10 },
  stats: { hp: 1000, mana: 500, attack: 10, defense: 10, magic: 100, speed: 10 }, equipment: {}, mana: 500, hp: 1000, mastery: {}, cooldowns: {}, rng: () => 0.99, ...over,
});
const wolf = () => C.spawnMonster(data, 'MOB_001');

test('requisitos: katana exige Destreza 24 e Espírito 14; relíquia exige reputação divina', () => {
  assert.strictEqual(Eq.canEquip(data, hero({ attributes: { dexterity: 10, spirit: 14 } }), 'ITEM_BLACK_ASH_KATANA').reason, 'atributo_insuficiente:dexterity');
  assert.ok(Eq.canEquip(data, hero(), 'ITEM_BLACK_ASH_KATANA').ok);
  assert.strictEqual(Eq.canEquip(data, hero(), 'RELIC_005').reason, 'reputacao_divina');
  assert.ok(Eq.canEquip(data, hero({ deityReputation: { DEITY_SOLARA: 'hostil' } }), 'RELIC_005').ok);
  assert.strictEqual(Eq.canEquip(data, hero({ level: 1 }), 'RELIC_003').reason, 'nivel_insuficiente');
});
test('atributos somam equipamentos: espada +28 ATQ, peitoral +190 DEF, resist. fogo 25%, -5% velocidade', () => {
  const h = hero();
  Eq.equip(data, h, 'ITEM_IRON_SWORD'); Eq.equip(data, h, 'ITEM_DWARF_MITHRIL_BREASTPLATE');
  const s = Eq.combatStats(data, h);
  assert.strictEqual(s.attack, 38); assert.strictEqual(s.defense, 200);
  assert.strictEqual(s.resistances.ELEM_FIRE, 0.25); assert.strictEqual(s.speedMultiplier, 0.95);
});
test('ataque com arma usa ATQ do equipamento (Espada: (10+28) - def 10*0.5 = 33)', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_IRON_SWORD');
  assert.strictEqual(C.physicalAttack(data, h, wolf(), {}).damage, 33);
});
test('Manto do Boitatá: resistência a Fogo 60% reduz dano de fogo recebido', () => {
  const h = hero(); Eq.equip(data, h, 'ITEM_BOITATA_CLOAK');
  assert.ok(Math.abs(C.elementMultiplier('ELEM_FIRE', h, undefined, data) - 0.4) < 1e-9);
  assert.strictEqual(C.elementMultiplier('ELEM_WATER', h, undefined, data), 1);
});
test('Coroa das Mil Vozes: -20% mana global e bloqueio de magia ao morrer', () => {
  const h = hero({ equipment: { head: 'RELIC_003' } });
  assert.strictEqual(C.castSpell(data, h, data.maps.spells.get('SPELL_001'), wolf(), 0).cost.amount, 20);
  const blocked = Eq.onDeath(data, h, 100, () => 0); // 1ª magia
  assert.strictEqual(C.castSpell(data, h, data.maps.spells.get(blocked), wolf(), 200).reason, 'magia_bloqueada');
  assert.notStrictEqual(C.castSpell(data, h, data.maps.spells.get(blocked), wolf(), 3800).reason, 'magia_bloqueada'); // após 1h
});
test('Arco de Penas: -50% dano em caverna/subaquático e exige hidratação > 50%', () => {
  const h = hero({ equipment: { main_hand: 'RELIC_004' }, hydration: 0.9 });
  const open = C.physicalAttack(data, h, wolf(), { environment: 'open' }).damage;
  const cave = C.physicalAttack(data, h, wolf(), { environment: 'cave' }).damage;
  assert.ok(cave < open && cave >= Math.floor(open / 2) - 6);
  assert.strictEqual(C.physicalAttack(data, hero({ equipment: { main_hand: 'RELIC_004' }, hydration: 0.4 }), wolf(), {}).blocked, 'hidratacao_insuficiente');
});
test('Lâmina do Crepúsculo: alterna Luz/Trevas; drena 1 Vitalidade/hora (reforja = metade)', () => {
  const h = hero({ equipment: { main_hand: 'RELIC_001' } });
  assert.strictEqual(Eq.attackProfile(data, h, wolf()).element, 'ELEM_LIGHT');
  assert.strictEqual(Eq.attackProfile(data, h, wolf()).element, 'ELEM_DARK');
  Eq.tickCurses(data, h, 3600); assert.strictEqual(h.attributes.vitality, 49);
  h.reforged = { RELIC_001: true }; Eq.tickCurses(data, h, 3600); assert.strictEqual(h.attributes.vitality, 48.5);
});
test('Grilhão do Leviatã: -18% velocidade e dobra custo de stamina; Anel do Rei: +30% Trevas e cura de poção -15%', () => {
  const g = Eq.combatStats(data, hero({ equipment: { shield: 'RELIC_002' } }));
  assert.ok(Math.abs(g.speedMultiplier - 0.82) < 1e-9); assert.strictEqual(g.staminaCostMultiplier, 2);
  const r = Eq.combatStats(data, hero({ equipment: { ring: 'RELIC_005' } }));
  assert.strictEqual(r.damageBonus.ELEM_DARK, 0.30); assert.ok(Math.abs(r.potionHealMultiplier - 0.85) < 1e-9); assert.ok(r.blessingsBlocked);
});
test('Anel do Rei bloqueia cura de Luz; Lança de Obsidiana ignora 15% da defesa de alvos de Fogo', () => {
  const h = hero({ equipment: { ring: 'RELIC_005' }, mastery: { ELEM_LIGHT: 3 } });
  assert.strictEqual(C.castSpell(data, h, data.maps.spells.get('SPELL_008'), wolf(), 0).reason, 'bencao_bloqueada');
  const spear = hero({ equipment: { main_hand: 'ITEM_INCA_OBSIDIAN_SPEAR' } });
  assert.strictEqual(Eq.attackProfile(data, spear, C.spawnMonster(data, 'MOB_002')).ignoreDefensePercent, 0.15);
  assert.strictEqual(Eq.attackProfile(data, spear, wolf()).ignoreDefensePercent, 0);
});
