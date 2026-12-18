#!/usr/bin/env node
'use strict';
// Gera defold/tests/golden.json: cenários + resultados esperados produzidos pelo motor JS (src/).
// O teste em Lua (defold/tests/run.lua) reexecuta os cenários e exige o mesmo resultado.
const fs = require('fs');
const path = require('path');
const { loadData } = require('../src/dataLoader');
const combat = require('../src/combat');
const St = require('../src/statuses');
const Eq = require('../src/equipment');
const Cr = require('../src/crafting');
const Inv = require('../src/inventory');
const Eco = require('../src/economy');

const clone = (o) => JSON.parse(JSON.stringify(o));
const SEQ = [0.5, 0.05, 0.9, 0.3, 0.02, 0.7, 0.4];
function seqRng(seq) { let i = 0; return () => seq[i++ % seq.length]; }

function norm(v) {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number') return Math.round(v * 1e9) / 1e9;
  if (Array.isArray(v)) return v.map(norm);
  if (typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === 'target') continue;
      let n = x;
      if (k === 'reaction') n = x ? x.id : undefined;
      else if (k === 'healed' && Array.isArray(x)) n = x.map((h) => h.amount);
      n = norm(n);
      if (n !== undefined) o[k] = n;
    }
    return o;
  }
  return v;
}

// Cenários de inventário/economia (sem combate).
function runEco(data, sc) {
  const inv = Inv.createInventory(sc.maxWeight, sc.maxSlots);
  const w = { copper: sc.copper };
  const out = [];
  for (const s of sc.steps) {
    let r;
    switch (s.op) {
      case 'add': r = Inv.addItem(inv, s.item, s.qty, data); break;
      case 'remove': r = Inv.removeItem(inv, s.item, s.qty); break;
      case 'buy': r = Eco.buyFromNpc(w, inv, s.item, s.qty, data, s.rep); break;
      case 'sell': r = Eco.sellToNpc(w, inv, s.item, s.qty, data, s.rep); break;
      case 'tax': r = { tax: Eco.calculateAuctionTax(s.amount, s.rep, data) }; break;
      case 'fmt': r = { text: Eco.formatCurrency(s.amount) }; break;
      case 'toCopper': r = { copper: Eco.toCopper(s.value) }; break;
      default: throw new Error(s.op);
    }
    out.push(norm({ r, snap: { slots: clone(inv.slots), weight: Inv.getTotalWeight(inv, data), has: Inv.hasItem(inv, s.item || 'X', s.qty ?? 1), copper: w.copper } }));
  }
  return out;
}

function buildEco(data) {
  const ids = [...data.maps.items.keys(), ...data.maps.relics.keys(), ...data.maps.currencies.keys(), 'NAO_EXISTE'];
  const scs = [];
  for (const id of ids) {
    scs.push({ id: `eco:${id}`, kind: 'eco', maxWeight: 60, maxSlots: 6, copper: 100000, steps: [
      { op: 'buy', item: id, qty: 1, rep: 'visitante' }, { op: 'buy', item: id, qty: 150, rep: 'visitante' },
      { op: 'buy', item: id, qty: 5, rep: 'visitante' }, { op: 'add', item: id, qty: 2 }, { op: 'sell', item: id, qty: 2 },
      { op: 'sell', item: id, qty: 1 }, { op: 'remove', item: id, qty: 9 }, { op: 'sell', item: id, qty: 0 },
      { op: 'buy', item: id, qty: 1.5 }, { op: 'sell', item: id, qty: 100 }] });
    scs.push({ id: `eco-poor:${id}`, kind: 'eco', maxWeight: 2, maxSlots: 1, copper: 7, steps: [{ op: 'buy', item: id, qty: 1 }, { op: 'add', item: id, qty: 1 }, { op: 'add', item: id, qty: 1 }] });
  }
  scs.push({ id: 'eco-money', kind: 'eco', maxWeight: 1, maxSlots: 1, copper: 0, steps: [
    ...[0, 1, 99, 100, 150, 10000, 10203, 123456789].map((amount) => ({ op: 'fmt', amount })),
    { op: 'toCopper', value: { gold: 1, silver: 2, copper: 3 } }, { op: 'toCopper', value: { silver: 1 } },
    ...[0, 1, 8, 10, 1000, 123457].flatMap((amount) => data.raw.factions.reputation_scale.concat(['x']).map((rep) => ({ op: 'tax', amount, rep }))),
  ] });
  return scs;
}

function runScenario(data, sc) {
  if (sc.kind === 'eco') return runEco(data, sc);
  const caster = clone(sc.caster); caster.rng = seqRng(sc.rng);
  const target = combat.spawnMonster(data, sc.target.monster);
  if (sc.target.equipment) target.equipment = clone(sc.target.equipment);
  if (sc.target.carapaceBroken) target.state.carapaceBroken = true;
  const allies = clone(sc.allies || []); const nearby = clone(sc.nearby || []);
  const who = (w) => (w === 'target' ? target : caster);
  const out = [];
  for (const s of sc.steps) {
    let r;
    switch (s.op) {
      case 'cast': r = combat.castSpell(data, caster, data.maps.spells.get(s.spell), target, s.now, { allies, nearby }); break;
      case 'attack': r = combat.physicalAttack(data, caster, target, { ...s.opts, allies, nearby }); break;
      case 'equip': r = Eq.equip(data, who(s.who), s.item); break;
      case 'stats': r = Eq.combatStats(data, who(s.who)); break;
      case 'tick': St.tick(who(s.who), s.now, s.dt); r = {}; break;
      case 'tickCurses': Eq.tickCurses(data, caster, s.dt); r = { vitality: caster.attributes.vitality, drained: caster.curseState.drained }; break;
      case 'onDeath': r = { pick: Eq.onDeath(data, caster, s.now, caster.rng), blocked: caster.blockedSpells }; break;
      case 'canCraft': r = Cr.canCraft(data, caster, s.recipe); break;
      case 'craft': r = Cr.craft(data, caster, s.recipe); break;
      case 'use': r = Cr.useItem(data, caster, s.item, s.now); break;
      default: throw new Error(s.op);
    }
    const snap = {
      c: ['craft', 'use'].includes(s.op) ? { hp: caster.hp, mana: caster.mana, inv: caster.inventory, copper: caster.copper } : { hp: caster.hp, mana: caster.mana },
      t: { hp: target.hp, st: Object.keys(target.statuses || {}).sort(), au: Object.keys(target.auras || {}).sort() },
      a: allies.map((a) => a.hp),
    };
    out.push(norm({ r, snap }));
  }
  return out;
}

function build(data) {
  const elements = [...data.maps.elements.keys()];
  const baseChar = (mastery) => ({
    stats: { hp: 1000, mana: 5000, attack: 50, defense: 20, magic: 80, speed: 10 }, hp: 1000, mana: 5000, level: 99,
    attributes: Object.fromEntries(['strength', 'dexterity', 'vitality', 'intelligence', 'wisdom', 'spirit', 'luck', 'agility', 'endurance', 'charisma'].map((a) => [a, 99])),
    mastery: Object.fromEntries(elements.map((e) => [e, mastery])), cooldowns: {}, inventory: {}, copper: 1000000, hydration: 1,
    deityReputation: {}, factionReputation: {},
  });
  const spells = [...data.maps.spells.values()];
  const monsters = ['MOB_001', 'MOB_003', 'MOB_005', 'MOB_008', 'BOSS_002', 'BOSS_003', 'BOSS_004', 'BOSS_005'];
  const scs = [];
  const extras = { allies: [{ stats: { hp: 400 }, hp: 100 }, { stats: { hp: 300 }, hp: 300, statuses: { shocked: { until: 99, debuff: true } } }], nearby: [{ hp: 100 }] };
  // 1) magia x monstro: lançamento, combo com a magia seguinte (reações), recarga e nova conjuração.
  spells.forEach((sp, i) => {
    const next = spells[(i + 1) % spells.length];
    for (const mid of monsters) {
      scs.push({ id: `cast:${sp.id}:${mid}`, caster: baseChar(sp.grade), target: { monster: mid }, rng: SEQ, ...extras, steps: [
        { op: 'cast', spell: sp.id, now: 0 }, { op: 'cast', spell: sp.id, now: 1 },
        { op: 'cast', spell: next.id, now: 2 }, { op: 'tick', who: 'target', now: 3, dt: 1 },
        { op: 'cast', spell: sp.id, now: 500 }] });
    }
    for (const mid of ['MOB_001', 'BOSS_003', 'BOSS_005']) {
      scs.push({ id: `cast7:${sp.id}:${mid}`, caster: baseChar(7), target: { monster: mid, carapaceBroken: true }, rng: SEQ, ...extras, steps: [{ op: 'cast', spell: sp.id, now: 0 }, { op: 'cast', spell: next.id, now: 1 }] });
    }
  });
  // 2) armas/relíquias: equipar, atacar (corpo a corpo, à distância, caverna), maldições.
  const slots = {};
  for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.slot) (slots[it.slot] = slots[it.slot] || []).push(it.id);
  const deities = [...data.maps.deities.keys()];
  const strong = (extra = {}) => ({ ...baseChar(1), equipment: {}, deityReputation: Object.fromEntries(deities.map((d) => [d, 'hostil'])), ...extra });
  for (const w of slots.main_hand) {
    for (const mid of ['MOB_001', 'MOB_005', 'BOSS_003', 'BOSS_004']) {
      scs.push({ id: `weapon:${w}:${mid}`, caster: strong(), target: { monster: mid }, rng: SEQ, steps: [
        { op: 'equip', item: w }, { op: 'stats', who: 'caster' },
        { op: 'attack', opts: { now: 0 } }, { op: 'attack', opts: { now: 1 } }, { op: 'attack', opts: { now: 2, damageType: 'blunt' } },
        { op: 'attack', opts: { now: 3, ranged: true, distance: 10 } }, { op: 'attack', opts: { now: 4, distance: 1 } },
        { op: 'attack', opts: { now: 5, environment: 'cave' } }, { op: 'attack', opts: { now: 6, element: 'ELEM_FIRE' } },
        { op: 'attack', opts: { now: 7, element: 'ELEM_WATER' } }, { op: 'tick', who: 'target', now: 8, dt: 1 },
        { op: 'tickCurses', dt: 7200 }, { op: 'onDeath', now: 10 }] });
    }
    scs.push({ id: `weapon-dry:${w}`, caster: strong({ hydration: 0.3 }), target: { monster: 'MOB_001' }, rng: SEQ, steps: [{ op: 'equip', item: w }, { op: 'attack', opts: { now: 0 } }, { op: 'attack', opts: { now: 1, environment: 'underwater' } }] });
  }
  // 3) conjunto completo equipado: atributos, resistências, redução de mana, bênçãos bloqueadas.
  const full = [];
  for (const s of Object.keys(slots)) for (const id of slots[s]) full.push(id);
  const equipAll = full.map((item) => ({ op: 'equip', item }));
  for (const mid of ['MOB_002', 'BOSS_001', 'BOSS_005']) {
    scs.push({ id: `fullset:${mid}`, caster: strong(), target: { monster: mid, equipment: { chest: 'ITEM_DWARF_MITHRIL_BREASTPLATE', back: 'ITEM_BOITATA_CLOAK' } }, rng: SEQ, ...extras, steps: [
      ...equipAll, { op: 'stats', who: 'caster' }, { op: 'stats', who: 'target' },
      ...spells.map((sp, i) => ({ op: 'cast', spell: sp.id, now: i * 100 })),
      { op: 'attack', opts: { now: 2000 } }, { op: 'attack', opts: { now: 2001, element: 'ELEM_FIRE' } }, { op: 'tickCurses', dt: 3600 }] });
  }
  // 4) requisitos de equipar (personagem fraco).
  scs.push({ id: 'equip-weak', caster: { ...baseChar(1), level: 1, attributes: {}, equipment: {} }, target: { monster: 'MOB_001' }, rng: SEQ, steps: full.map((item) => ({ op: 'equip', item })) });
  // 5) receitas e consumíveis.
  const rep = data.raw.factions.reputation_scale;
  const richInv = {};
  for (const r of data.maps.recipes.values()) for (const g of r.ingredients) richInv[g.item_id] = 5;
  for (const r of data.maps.recipes.values()) {
    scs.push({ id: `craft:${r.id}`, caster: { ...baseChar(1), equipment: {}, inventory: richInv, factionReputation: Object.fromEntries([...data.maps.factions.keys()].map((f) => [f, rep[rep.length - 1]])) }, target: { monster: 'MOB_001' }, rng: SEQ,
      steps: [{ op: 'canCraft', recipe: r.id }, { op: 'craft', recipe: r.id }, { op: 'craft', recipe: r.id }, { op: 'canCraft', recipe: r.id }] });
    scs.push({ id: `craft-poor:${r.id}`, caster: { ...baseChar(1), copper: 0, inventory: {}, factionReputation: {} }, target: { monster: 'MOB_001' }, rng: SEQ, steps: [{ op: 'canCraft', recipe: r.id }, { op: 'craft', recipe: r.id }] });
  }
  const usable = [...data.maps.items.values()].filter((i) => i.effect).map((i) => i.id);
  scs.push({ id: 'use-items', caster: { ...baseChar(1), hp: 100, mana: 50, inventory: Object.fromEntries(usable.map((u) => [u, 1])), statuses: { fog: { until: 999, debuff: true }, 'nevoa_vermelha': { until: 999, debuff: true } } }, target: { monster: 'MOB_001' }, rng: SEQ,
    steps: [...usable.map((item) => ({ op: 'use', item, now: 0 })), { op: 'use', item: usable[0], now: 1 }, { op: 'tick', who: 'caster', now: 5, dt: 1 }] });
  scs.push({ id: 'use-items-cursed', caster: strong({ hp: 100, inventory: { [usable[0]]: 2 } }), target: { monster: 'MOB_001' }, rng: SEQ, steps: [...['RELIC_005'].map((item) => ({ op: 'equip', item })), { op: 'use', item: usable[0], now: 0 }] });
  return scs;
}

function main() {
  const data = loadData();
  if (data.errors.length) throw new Error('Banco inválido');
  const scenarios = [...build(data), ...buildEco(data)].map((sc) => ({ ...sc, expected: runScenario(data, sc) }));
  return JSON.stringify({ format_version: 1, scenarios });
}
module.exports = { main };
if (require.main === module) {
  const out = path.join(__dirname, '..', 'defold', 'tests', 'golden.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const s = main();
  fs.writeFileSync(out, s);
  console.log(`Golden gerado: ${out} (${s.length} bytes)`);
}
