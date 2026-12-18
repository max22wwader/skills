'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadData } = require('../src/dataLoader');

const SRC = path.join(__dirname, '..', 'data');
const db = loadData(SRC);
const list = (k) => [...db.maps[k].values()];

function mutated(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-world-'));
  for (const f of fs.readdirSync(SRC)) fs.copyFileSync(path.join(SRC, f), path.join(dir, f));
  fn((file, cb) => {
    const p = path.join(dir, file);
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    cb(j);
    fs.writeFileSync(p, JSON.stringify(j));
  });
  return loadData(dir).errors;
}

test('banco do mundo é válido e tem as contagens esperadas', () => {
  assert.deepEqual(db.errors, []);
  assert.equal(list('fauna').length, 25);
  assert.equal(list('npcs').length, 20);
  assert.equal(list('structures').length, 20);
  assert.equal(list('magic_constructions').length, 8);
  assert.equal(list('quests').length, 29);
  assert.equal(db.counts.fauna, 25);
});

test('tudo que é invenção é provisional', () => {
  for (const k of ['fauna', 'npcs', 'structures', 'magic_constructions', 'biomes']) {
    for (const r of list(k)) assert.equal(r.provisional, true, `${k} ${r.id}`);
  }
  for (const f of ['fauna', 'npcs', 'structures']) assert.equal(db.raw[f].provisional, true);
  const novas = list('quests').filter((q) => /^QUEST_0(2\d)$/.test(q.id) && q.id > 'QUEST_019');
  assert.equal(novas.length, 10);
  for (const q of novas) { assert.equal(q.provisional, true); assert.equal(q.type, 'side'); }
});

test('IDs seguem o padrão e as missões originais continuam intactas', () => {
  for (const f of list('fauna')) assert.match(f.id, /^FAUNA_[A-Z0-9_]+$/);
  for (const n of list('npcs')) assert.match(n.id, /^NPC_[A-Z0-9_]+$/);
  for (const s of list('structures')) assert.match(s.id, /^STRUCT_[A-Z0-9_]+$/);
  const orig = list('quests').filter((q) => q.id <= 'QUEST_019');
  assert.equal(orig.length, 19);
  assert.equal(orig.filter((q) => q.type === 'side').length, 5);
  assert.ok(orig.every((q) => !q.provisional));
});

test('cada região tem fauna, e NPCs e estruturas apontam para entidades existentes', () => {
  for (const r of list('regions')) {
    assert.ok(list('fauna').some((f) => f.regions.includes(r.id)), `fauna em ${r.id}`);
    assert.ok(list('structures').some((s) => s.region === r.id), `estrutura em ${r.id}`);
  }
  for (const n of list('npcs')) assert.ok(db.maps.structures.get(n.home_structure_id).npcs.includes(n.id));
  for (const q of list('quests').filter((x) => x.provisional)) {
    for (const id of q.npcs) assert.ok(db.maps.npcs.has(id));
    for (const id of q.structures) assert.ok(db.maps.structures.has(id));
    for (const id of q.fauna) assert.ok(db.maps.fauna.has(id));
    assert.ok(db.maps.npcs.has(q.giver));
  }
});

test('missões novas espalham níveis e não quebram o desbloqueio', () => {
  const novas = list('quests').filter((q) => q.provisional);
  const minimos = novas.map((q) => q.level_range[0]);
  assert.ok(Math.min(...minimos) <= 20 && Math.max(...minimos) >= 70);
  assert.ok(novas.every((q) => q.act >= 2));
});

test('lojas usam itens e moedas existentes; NPC com loja ou nenhuma', () => {
  const comLoja = list('npcs').filter((n) => n.shop);
  assert.ok(comLoja.length >= 10 && comLoja.length < 20);
  for (const n of comLoja) for (const s of n.shop.sells) {
    assert.ok(db.maps.items.has(s.item_id));
    assert.ok(db.maps.currencies.has(s.currency));
  }
});

test('construções mágicas referenciam escola e magia existentes', () => {
  for (const c of list('magic_constructions')) {
    const sp = db.maps.spells.get(c.spell_id);
    assert.equal(sp.school, c.school);
    assert.ok(c.min_grade >= sp.grade);
  }
  assert.deepEqual([...new Set(list('magic_constructions').map((c) => c.type))].sort(), ['barreira', 'escada', 'parede_de_raizes', 'pilar', 'ponte']);
});

test('validador recusa referências quebradas', () => {
  const has = (errs, txt) => assert.ok(errs.some((e) => e.includes(txt)), txt + ' :: ' + errs.join(' | '));
  has(mutated((ed) => ed('fauna.json', (j) => { j.fauna[0].drops = [{ item_id: 'ITEM_FANTASMA', chance: 0.5, min: 1, max: 1 }]; })), 'ITEM_FANTASMA');
  has(mutated((ed) => ed('fauna.json', (j) => { j.fauna[0].regions = ['REGION_NADA']; })), 'REGION_NADA');
  has(mutated((ed) => ed('fauna.json', (j) => { j.fauna[0].provisional = false; })), 'provisional');
  has(mutated((ed) => ed('fauna.json', (j) => { j.fauna[0].reacts_to[0].effect = 'explodir'; })), 'explodir');
  has(mutated((ed) => ed('npcs.json', (j) => { j.npcs[0].faction_id = 'FACTION_NADA'; })), 'FACTION_NADA');
  has(mutated((ed) => ed('npcs.json', (j) => { j.npcs[1].shop.sells[0].currency = 'ITEM_COIN_PLATINA'; })), 'ITEM_COIN_PLATINA');
  has(mutated((ed) => ed('npcs.json', (j) => { j.npcs[0].routine.chuva.structure_id = 'STRUCT_NADA'; })), 'STRUCT_NADA');
  has(mutated((ed) => ed('structures.json', (j) => { j.structures[0].monsters = ['MOB_999']; })), 'MOB_999');
  has(mutated((ed) => ed('structures.json', (j) => { j.magic_constructions[0].spell_id = 'SPELL_999'; })), 'SPELL_999');
  has(mutated((ed) => ed('structures.json', (j) => { j.magic_constructions[0].school = 'ELEM_FIRE'; })), 'escola difere');
  has(mutated((ed) => ed('quests.json', (j) => { j.quests[19].npcs = ['NPC_NADA']; })), 'NPC_NADA');
  has(mutated((ed) => ed('quests.json', (j) => { j.quests[19].giver = 'NPC_NADA'; })), 'NPC inexistente');
});
