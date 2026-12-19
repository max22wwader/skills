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
const Prog = require('../src/progression');
const Surv = require('../src/survival');
const Sm = require('../src/summons');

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


// Cenários de progressão/sobrevivência (sem combate). Estado: ch (progressão) e st (sobrevivência).
function runSurv(data, sc) {
  let ch = Prog.createProgression();
  let st = Surv.createSurvival();
  const out = [];
  for (const s of sc.steps) {
    let r;
    switch (s.op) {
      case 'newProg': ch = Prog.createProgression(); r = {}; break;
      case 'setProg': Object.assign(ch, clone(s.fields)); r = {}; break;
      case 'addXp': r = Prog.addXp(ch, s.amount); break;
      case 'alloc': r = s.amount === undefined ? Prog.allocateAttributePoint(ch, s.attr) : Prog.allocateAttributePoint(ch, s.attr, s.amount); break;
      case 'tier': r = { tier: Prog.getLevelTier(s.level) }; break;
      case 'monXp': r = { xp: Prog.monsterXp(s.level, s.rarity, s.hero) }; break;
      case 'xpNext': r = { xp: Prog.xpForNextLevel(s.level) }; break;
      case 'newSurv': st = Surv.createSurvival(s.opts); r = {}; break;
      case 'setSurv': Object.assign(st, clone(s.fields)); r = {}; break;
      case 'tick': Surv.tickSurvival(st, s.dt, s.env); r = {}; break;
      case 'pen': r = Surv.getPenalties(st); break;
      case 'consume': r = Surv.consumeFoodOrPotion(st, s.item, data); break;
      default: throw new Error(s.op);
    }
    out.push(norm({ r, ch: clone(ch), st: clone(st) }));
  }
  return out;
}

function buildSurv(data) {
  const scs = [];
  const T = (id, steps) => scs.push({ id: `surv:${id}`, kind: 'surv', steps });
  const attrs = Prog.ATTRIBUTES;
  T('xp', [1, 50, 99, 100, 101, 250, 300, 5050, 1e5, 1e9, 1, 0, -5, 0.5].map((amount) => ({ op: 'addXp', amount })));
  T('xp-big', [{ op: 'addXp', amount: 1e9 }, { op: 'addXp', amount: 10 }, { op: 'alloc', attr: 'luck', amount: 300 }, { op: 'alloc', attr: 'luck', amount: 1 }]);
  T('monster-xp', [[3, 'comum', 1], [3, 'comum', 10], [3, 'comum', 50], [40, 'raro', 40], [40, 'raro', 30], [98, 'chefe_final', 98], [98, 'chefe_final', 9000], [50, 'desconhecida', 55], [1, 'comum', 1]].map(([level, rarity, hero]) => ({ op: 'monXp', level, rarity, hero })));
  T('xp-step', Array.from({ length: 40 }, () => ({ op: 'addXp', amount: 777 })));
  T('xp-from', [{ op: 'setProg', fields: { level: 99, xp: 9899 } }, { op: 'addXp', amount: 1 }, { op: 'addXp', amount: 1 }, { op: 'setProg', fields: { level: 100, xp: 5 } }, { op: 'addXp', amount: 5 }]);
  T('alloc', [{ op: 'alloc', attr: 'strength' }, { op: 'addXp', amount: 100 }, ...attrs.map((attr) => ({ op: 'alloc', attr })),
    { op: 'alloc', attr: 'strength', amount: 0 }, { op: 'alloc', attr: 'strength', amount: -1 }, { op: 'alloc', attr: 'strength', amount: 1.5 },
    { op: 'alloc', attr: 'strength', amount: 3 }, { op: 'alloc', attr: 'foo' }, { op: 'alloc', attr: 'endurance', amount: 1 }, { op: 'alloc', attr: 'agility', amount: 2 }, { op: 'alloc', attr: 'luck', amount: 2 }]);
  T('tier', [0, 1, 10, 11, 20, 21, 35, 36, 50, 51, 65, 66, 80, 81, 95, 96, 100, 101, -1, 5.5].map((level) => ({ op: 'tier', level })));
  T('xpNext', [1, 2, 99, 100, 101].map((level) => ({ op: 'xpNext', level })));
  const envs = [{}, { effort: 1 }, { effort: 0.5 }, { effort: 5 }, { effort: -1 }, { climate: 'cold' }, { climate: 'hot' }, { climate: 'cold', warm: true },
    { warm: true }, { underwater: true }, { underwater: true, effort: 0.7 }, { climate: 'weird' }, { climate: 'hot', effort: 1, underwater: true }];
  const dts = [0.3, 1, 60, 3600, 0, 0.0001, 2.5];
  envs.forEach((env, i) => {
    T(`tick:${i}`, [...dts.map((dt) => ({ op: 'tick', dt, env })), { op: 'pen' }, { op: 'tick', dt: 100000, env }, { op: 'pen' }]);
    T(`tick-from-hot:${i}`, [{ op: 'setSurv', fields: { temperature: 95, oxygen: 0, hunger: 0, thirst: 0, stamina: 10 } }, ...dts.map((dt) => ({ op: 'tick', dt, env })), { op: 'pen' }]);
    T(`tick-from-cold:${i}`, [{ op: 'setSurv', fields: { temperature: 5, hunger: 0, hp: 30 } }, ...dts.map((dt) => ({ op: 'tick', dt, env })), { op: 'pen' }]);
  });
  T('tick-invalid', [{ op: 'tick', dt: -1 }, { op: 'tick', dt: 5 }, { op: 'tick' }, { op: 'tick', dt: 5, env: {} }]);
  T('dead', [{ op: 'setSurv', fields: { oxygen: 0, hp: 3 } }, { op: 'tick', dt: 10, env: { underwater: true } }, { op: 'pen' }, { op: 'tick', dt: 10 }, { op: 'consume', item: 'ITEM_POCAO_DE_VIDA_SIMPLES' }]);
  T('maxes', [{ op: 'newSurv', opts: { maxHp: 250, maxMana: 40 } }, { op: 'setSurv', fields: { hp: 10, mana: 1 } }, { op: 'tick', dt: 30 }, { op: 'consume', item: 'ITEM_POCAO_DE_VIDA_SIMPLES' }]);
  const withEffect = [...data.maps.items.values()].filter((i) => i.effect).map((i) => i.id);
  const lowState = { hp: 10, mana: 5, hunger: 10, thirst: 5 };
  T('consume-all-low', [{ op: 'setSurv', fields: lowState }, ...withEffect.map((item) => ({ op: 'consume', item })), { op: 'tick', dt: 30 }, { op: 'tick', dt: 700 }]);
  T('consume-all-full', withEffect.map((item) => ({ op: 'consume', item })));
  for (const item of withEffect) T(`consume:${item}`, [{ op: 'setSurv', fields: lowState }, { op: 'consume', item }, { op: 'consume', item }, { op: 'tick', dt: 5 }, { op: 'tick', dt: 600 }]);
  T('consume-bad', [{ op: 'consume', item: 'NAO_EXISTE' }, { op: 'consume', item: [...data.maps.items.values()].find((i) => !i.effect).id }]);
  return scs;
}

function runScenario(data, sc) {
  if (sc.kind === 'eco') return runEco(data, sc);
  if (sc.kind === 'surv') return runSurv(data, sc);
  const caster = clone(sc.caster); caster.rng = seqRng(sc.rng);
  const target = combat.spawnMonster(data, sc.target.monster);
  if (sc.target.equipment) target.equipment = clone(sc.target.equipment);
  if (sc.target.carapaceBroken) target.state.carapaceBroken = true;
  if (sc.target.hp !== undefined) target.hp = sc.target.hp;
  if (sc.target.pos) target.pos = clone(sc.target.pos);
  if (sc.target.facing) target.facing = clone(sc.target.facing);
  const allies = clone(sc.allies || []); const nearby = clone(sc.nearby || []);
  const who = (w) => (w === 'target' ? target : caster);
  const out = [];
  for (const s of sc.steps) {
    let r;
    switch (s.op) {
      case 'cast': r = combat.castSpell(data, caster, data.maps.spells.get(s.spell), target, s.now, { allies, nearby, ...(s.opts || {}) }); break;
      case 'attack': r = combat.physicalAttack(data, caster, target, { ...s.opts, allies, nearby }); break;
      case 'defeat': Sm.recordDefeat(caster, s.monster); r = {}; break;
      case 'tickSummons': r = Sm.tickSummons(data, caster, target, s.now); break;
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
      c: ['craft', 'use'].includes(s.op) ? { hp: caster.hp, mana: caster.mana, inv: caster.inventory, copper: caster.copper, hyd: caster.hydration } : { hp: caster.hp, mana: caster.mana },
      t: { hp: target.hp, st: Object.keys(target.statuses || {}).sort(), au: Object.keys(target.auras || {}).sort() },
      a: allies.map((a) => a.hp),
      as: allies.map((a) => Object.keys(a.statuses || {}).sort()),
      cs: Object.keys(caster.statuses || {}).sort(),
      cp: caster.pos, tp: target.pos, sm: caster.summons, n: nearby.map((x) => x.hp), np: nearby.map((x) => x.pos || 0), nst: nearby.map((x) => Object.keys(x.statuses || {}).sort()), nau: nearby.map((x) => Object.keys(x.auras || {}).sort()),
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
  // 1b) efeitos próprios das magias novas: roubo de vida, bônus contra molhado e contra tags.
  const allMobs = [...data.maps.monsters.keys()];
  for (const mid of allMobs) {
    scs.push({ id: `lifesteal:${mid}`, caster: { ...baseChar(7), hp: 100 }, target: { monster: mid }, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_024', now: 0 }, { op: 'cast', spell: 'SPELL_024', now: 20 }] });
    scs.push({ id: `wetbonus:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_016', now: 0 }, { op: 'cast', spell: 'SPELL_002', now: 30 }, { op: 'cast', spell: 'SPELL_016', now: 31 },
      { op: 'cast', spell: 'SPELL_002', now: 60 }, { op: 'cast', spell: 'SPELL_016', now: 70 }] });
    scs.push({ id: `overkill:${mid}`, caster: { ...baseChar(7), hp: 100 }, target: { monster: mid, hp: 5 }, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_024', now: 0 }] });
    scs.push({ id: `dot:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_018', now: 0 }, { op: 'tick', who: 'target', now: 1, dt: 1 }, { op: 'tick', who: 'target', now: 3, dt: 2 }, { op: 'tick', who: 'target', now: 7, dt: 4 }] });
    scs.push({ id: `tags:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_020', now: 0 }, { op: 'cast', spell: 'SPELL_019', now: 1 }] });
  }
  scs.push({ id: 'cleanse-poison', caster: { ...baseChar(7), hp: 100, statuses: { poison: { until: 99, debuff: true } } }, target: { monster: 'MOB_001' }, rng: SEQ,
    allies: [{ stats: { hp: 300 }, hp: 100, statuses: { poison: { until: 99, debuff: true }, other: { until: 99, debuff: true } } }], steps: [{ op: 'cast', spell: 'SPELL_019', now: 0 }] });
  // 1b2) reações das escolas novas (nos dois sentidos).
  const bySchool = (e) => spells.find((x) => x.school === e).id;
  for (const [x, y] of [['ELEM_SOUND', 'ELEM_CRYSTAL'], ['ELEM_GRAVITY', 'ELEM_FIRE'], ['ELEM_TIME', 'ELEM_ICE'], ['ELEM_VOID', 'ELEM_ARCANE'], ['ELEM_DREAM', 'ELEM_DARK'], ['ELEM_ASTRAL', 'ELEM_LIGHT']]) {
    for (const [a1, b1] of [[x, y], [y, x]]) for (const mid of ['MOB_001', 'BOSS_003']) {
      scs.push({ id: `react:${a1}:${b1}:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, ...extras, steps: [{ op: 'cast', spell: bySchool(a1), now: 0 }, { op: 'cast', spell: bySchool(b1), now: 1 }] });
    }
  }
  const at = (x, y, o = {}) => ({ pos: { x, y }, ...o });
  // 1b3) propagação de reações de área (vizinhos com posição) e redução de armadura.
  const nb = () => [at(1, 1, { id: 'n1', hp: 500, stats: { hp: 500, defense: 5 } }), at(4, 3, { id: 'n2', hp: 500, stats: { hp: 500, defense: 5 } }),
    at(9, 0, { id: 'n3', hp: 500, stats: { hp: 500, defense: 5 } }), at(0, 2, { id: 'n4', hp: 0, stats: { hp: 500, defense: 5 } }), { id: 'n5', hp: 100 }];
  const spellOf = (e) => spells.find((x) => x.school === e).id;
  for (const [a1, b1] of [['ELEM_WATER', 'ELEM_ELECTRIC'], ['ELEM_AIR', 'ELEM_FIRE'], ['ELEM_FIRE', 'ELEM_AIR'], ['ELEM_SOUND', 'ELEM_CRYSTAL'], ['ELEM_GRAVITY', 'ELEM_FIRE'], ['ELEM_VOID', 'ELEM_ARCANE'], ['ELEM_TIME', 'ELEM_ICE']]) {
    for (const mid of ['MOB_001', 'BOSS_003']) {
      scs.push({ id: `prop:${a1}:${b1}:${mid}`, caster: baseChar(7), target: { monster: mid, pos: { x: 0, y: 0 } }, rng: SEQ, nearby: nb(), steps: [
        { op: 'cast', spell: spellOf(a1), now: 0 }, { op: 'cast', spell: spellOf(b1), now: 1 }, { op: 'cast', spell: spellOf(b1), now: 40 }, { op: 'attack', opts: { now: 41 } }] });
      scs.push({ id: `prop-nopos:${a1}:${b1}:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, nearby: nb(), steps: [
        { op: 'cast', spell: spellOf(a1), now: 0 }, { op: 'cast', spell: spellOf(b1), now: 1 }] });
    }
  }
  // 1c) posição e invocações: Passo das Sombras, Fenda Dimensional, AoE com raio, Convocar Sombra, Legião do Abismo.
  for (const mid of ['MOB_001', 'BOSS_003']) {
    const tgt = { monster: mid, pos: { x: 6, y: 8 } };
    const withPos = (c) => ({ ...c, pos: { x: 0, y: 0 } });
    scs.push({ id: `pos:behind-face:${mid}`, caster: withPos(baseChar(7)), target: tgt, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_021', now: 0 }] });
    scs.push({ id: `pos:behind-nopos:${mid}`, caster: baseChar(7), target: tgt, rng: SEQ, steps: [{ op: 'cast', spell: 'SPELL_021', now: 0 }] });
    scs.push({ id: `pos:stealth-break:${mid}`, caster: withPos(baseChar(7)), target: tgt, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_021', now: 0 }, { op: 'tick', who: 'caster', now: 1, dt: 1 }, { op: 'attack', opts: { now: 2 } },
      { op: 'cast', spell: 'SPELL_021', now: 30 }, { op: 'cast', spell: 'SPELL_001', now: 31 }, { op: 'tick', who: 'caster', now: 40, dt: 1 }] });
    scs.push({ id: `pos:blink:${mid}`, caster: withPos(baseChar(7)), target: tgt, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_011', now: 0 }, { op: 'cast', spell: 'SPELL_011', now: 100, opts: { destination: { x: 3, y: 4 } } },
      { op: 'cast', spell: 'SPELL_011', now: 200, opts: { destination: { x: 100, y: 0 } } }] });
    scs.push({ id: `pos:blink-nopos:${mid}`, caster: baseChar(7), target: tgt, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_011', now: 0 }, { op: 'cast', spell: 'SPELL_011', now: 100, opts: { destination: { x: 3, y: 4 } } }] });
  }
  scs.push({ id: 'pos:behind-facing', caster: { ...baseChar(7), pos: { x: 0, y: 0 } }, target: { monster: 'MOB_001', pos: { x: 4, y: 0 }, facing: { x: 0, y: 2 } }, rng: SEQ, steps: [
    { op: 'cast', spell: 'SPELL_021', now: 0 }] });
  for (const sid of ['SPELL_013', 'SPELL_014', 'SPELL_016', 'SPELL_017', 'SPELL_020', 'SPELL_023']) {
    scs.push({ id: `aoe:${sid}`, caster: baseChar(7), target: { monster: 'MOB_001', pos: { x: 0, y: 0 } }, rng: SEQ, steps: [{ op: 'cast', spell: sid, now: 0 }, { op: 'cast', spell: sid, now: 500 }],
      nearby: [at(1, 1, { id: 'n1', hp: 500, stats: { hp: 500, defense: 5 } }), at(3, 3, { id: 'n2', hp: 500, stats: { hp: 500, defense: 5 } }),
        at(10, 0, { id: 'n3', hp: 500, stats: { hp: 500, defense: 5 } }), at(0, 2, { id: 'n4', hp: 0, stats: { hp: 500, defense: 5 } }), { id: 'n5', hp: 100 },
        at(2, 0, { id: 'n6', hp: 50, stats: { hp: 50, defense: 0 }, elements: { weak_to: ['ELEM_FIRE', 'ELEM_ELECTRIC'], resistant_to: ['ELEM_LIGHT'] } })] });
    scs.push({ id: `aoe-nopos:${sid}`, caster: baseChar(7), target: { monster: 'MOB_001' }, rng: SEQ, steps: [{ op: 'cast', spell: sid, now: 0 }],
      nearby: [at(1, 1, { id: 'n1', hp: 500, stats: { hp: 500, defense: 5 } })] });
  }
  for (const mid of ['MOB_001', 'MOB_005', 'BOSS_003']) {
    scs.push({ id: `summon:shadow:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_010', now: 0 }, { op: 'defeat', monster: 'MOB_003' }, { op: 'cast', spell: 'SPELL_010', now: 1 },
      { op: 'defeat', monster: mid }, { op: 'cast', spell: 'SPELL_010', now: 100 },
      { op: 'tickSummons', now: 101 }, { op: 'tickSummons', now: 110 }, { op: 'tickSummons', now: 400 }] });
    scs.push({ id: `summon:legion:${mid}`, caster: baseChar(7), target: { monster: mid }, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_022', now: 0 }, { op: 'tickSummons', now: 1 }, { op: 'tickSummons', now: 2 }, { op: 'tickSummons', now: 9 },
      { op: 'cast', spell: 'SPELL_022', now: 100 }, { op: 'cast', spell: 'SPELL_022', now: 1000 },
      { op: 'tickSummons', now: 1020 }, { op: 'tickSummons', now: 1034.9 }, { op: 'tickSummons', now: 1100 }] });
    scs.push({ id: `summon:armored:${mid}`, caster: baseChar(7), target: { monster: mid, equipment: { chest: 'ITEM_DWARF_MITHRIL_BREASTPLATE' } }, rng: SEQ, steps: [
      { op: 'cast', spell: 'SPELL_022', now: 0 }, { op: 'tickSummons', now: 20 }] });
  }
  // 2) armas/relíquias: equipar, atacar (corpo a corpo, à distância, caverna), maldições.
  const slots = {};
  for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.slot) (slots[it.slot] = slots[it.slot] || []).push(it.id);
  const deities = [...data.maps.deities.keys()];
  const strong = (extra = {}) => ({ ...baseChar(1), equipment: {}, deityReputation: Object.fromEntries(deities.map((d) => [d, 'hostil'])), ...extra });
  for (const w of slots.main_hand) {
    for (const mid of ['MOB_001', 'MOB_003', 'MOB_004', 'MOB_005', 'MOB_007', 'BOSS_001', 'BOSS_002', 'BOSS_003', 'BOSS_004']) {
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
  for (const [name, hyd] of [['unset', undefined], ['low', 0.2], ['full', 1]]) {
    const c = { ...baseChar(1), inventory: { ITEM_AGUA_PURIFICADA: 3 } };
    if (hyd === undefined) delete c.hydration; else c.hydration = hyd;
    scs.push({ id: `use-water:${name}`, caster: c, target: { monster: 'MOB_001' }, rng: SEQ, steps: [{ op: 'use', item: 'ITEM_AGUA_PURIFICADA', now: 0 }, { op: 'use', item: 'ITEM_AGUA_PURIFICADA', now: 1 }, { op: 'use', item: 'ITEM_AGUA_PURIFICADA', now: 2 }] });
  }
  scs.push({ id: 'use-items-cursed', caster: strong({ hp: 100, inventory: { [usable[0]]: 2 } }), target: { monster: 'MOB_001' }, rng: SEQ, steps: [...['RELIC_005'].map((item) => ({ op: 'equip', item })), { op: 'use', item: usable[0], now: 0 }] });
  return scs;
}

function main() {
  const data = loadData();
  if (data.errors.length) throw new Error('Banco inválido');
  const scenarios = [...build(data), ...buildEco(data), ...buildSurv(data)].map((sc) => ({ ...sc, expected: runScenario(data, sc) }));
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
