'use strict';
// Fase narrativa (FILA seção 5): regras do servidor para objetivos verificáveis, escolha do QUEST_014 e dreno da maldição.
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const Inv = require('../src/inventory');
const Q = require('../src/quests');
const Rep = require('../src/reputation');
const G = require('../server/game');

const data = loadData();
const mk = () => G.createPlayer(data, 'Teste', 1000);

// Mata um monstro do tipo pedido pelas rotas de regra do servidor (encontro + ataques com recarga real).
function kill(p, monsterId, t0) {
  const world = new Map(); let n = 0, t = t0;
  const s = G.spawnEncounter(data, p, world, monsterId, t, 'dono', () => 'm' + (++n));
  assert.ok(s.ok, JSON.stringify(s));
  const inst = world.get(s.monster.instanceId); inst.hp = 1; inst.pos = { ...p.position };
  for (let i = 0; i < 20; i++) {
    t += 1000;
    const a = G.attack(data, p, world, inst.instanceId, t);
    if (a.ok && a.killed) return t;
  }
  assert.fail('o monstro não morreu');
}

test('abate: objetivo só conclui com morte registrada pelo servidor depois de aceitar a missão', () => {
  const p = mk();
  kill(p, 'MOB_001', 2000); // antes de aceitar: não conta
  p.quests.status.QUEST_002 = 'available'; // QUEST_002 vem depois de QUEST_001 na cadeia principal
  assert.ok(G.startQuest(data, p, 'QUEST_002').ok);
  const r0 = G.completeQuestObjective(data, p, 'QUEST_002', 0);
  assert.strictEqual(r0.ok, false);
  assert.strictEqual(r0.reason, 'objetivo_nao_cumprido');
  assert.strictEqual(r0.falta, 'MOB_001');
  kill(p, 'MOB_001', 60000);
  const r1 = G.completeQuestObjective(data, p, 'QUEST_002', 0);
  assert.ok(r1.ok, JSON.stringify(r1));
  assert.strictEqual(p.kills.MOB_001, 2, 'mortes contadas por tipo de monstro');
});

test('coleta: objetivo exige o item no inventário do servidor', () => {
  const p = mk();
  assert.ok(G.startQuest(data, p, 'QUEST_001').ok);
  const r0 = G.completeQuestObjective(data, p, 'QUEST_001', 0);
  assert.strictEqual(r0.reason, 'objetivo_nao_cumprido');
  assert.strictEqual(r0.falta, 'ITEM_FRUTA_DE_CINZA');
  assert.ok(Inv.addItem(p.inventory, 'ITEM_FRUTA_DE_CINZA', 1, data).ok);
  assert.ok(G.completeQuestObjective(data, p, 'QUEST_001', 0).ok);
});

test('objetivo manual continua confirmado pelo cliente; índice inválido é recusado', () => {
  const p = mk();
  assert.ok(G.startQuest(data, p, 'QUEST_001').ok);
  const r = G.completeQuestObjective(data, p, 'QUEST_001', 99);
  assert.strictEqual(r.ok, false);
  const kinds = G.objectiveKinds(data);
  assert.ok(kinds.gather >= 5 && kinds.hunt >= 8, JSON.stringify(kinds));
});

test('QUEST_014: aceitar a maldição de Vhaelor liga a flag e leva ao ENDING_003', () => {
  const q = data.maps.quests.get('QUEST_014');
  assert.ok(Array.isArray(q.choices) && q.choices.length >= 2, 'QUEST_014 tem escolhas');
  const log = Q.createQuestLog(data), rep = Rep.createReputationState(data);
  log.status.QUEST_014 = 'active'; log.objectives.QUEST_014 = q.objectives.map(() => false);
  const accept = q.choices.find((c) => (c.effects || {}).flag === 'aceitou_maldicao_vhaelor');
  assert.ok(accept, 'uma escolha liga aceitou_maldicao_vhaelor');
  const r = Q.applyQuestChoice(log, rep, 'QUEST_014', accept.id, data);
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(log.flags.aceitou_maldicao_vhaelor, true);
  assert.strictEqual(Q.evaluateEnding(rep, log, data).ending, 'ENDING_003');
  // a outra escolha não liga a flag
  const log2 = Q.createQuestLog(data), rep2 = Rep.createReputationState(data);
  log2.status.QUEST_014 = 'active'; log2.objectives.QUEST_014 = q.objectives.map(() => false);
  const refuse = q.choices.find((c) => c !== accept);
  assert.ok(Q.applyQuestChoice(log2, rep2, 'QUEST_014', refuse.id, data).ok);
  assert.ok(!log2.flags.aceitou_maldicao_vhaelor);
});

test('maldição da RELIC_001 drena vitalidade no servidor pelo tempo; reforjada drena metade', () => {
  const p = mk();
  p.equipment.main_hand = 'RELIC_001';
  p.progression.attributes.vitality = 10;
  G.tickCurses(data, p, 0); // primeira chamada só marca o relógio
  G.tickCurses(data, p, 2 * 3600 * 1000);
  assert.ok(Math.abs(p.progression.attributes.vitality - 8) < 1e-9, String(p.progression.attributes.vitality));
  p.reforged = { RELIC_001: true };
  G.tickCurses(data, p, 4 * 3600 * 1000);
  assert.ok(Math.abs(p.progression.attributes.vitality - 7) < 1e-9, String(p.progression.attributes.vitality));
  // sem relíquia equipada: nada muda
  p.equipment.main_hand = null;
  G.tickCurses(data, p, 10 * 3600 * 1000);
  assert.ok(Math.abs(p.progression.attributes.vitality - 7) < 1e-9);
});
