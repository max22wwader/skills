'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const R = require('../src/reputation');
const Q = require('../src/quests');

const db = loadData();
const fresh = () => ({ rep: R.createReputationState(db), log: Q.createQuestLog(db) });
const finish = (log, rep, id) => {
  Q.startQuest(log, id, db);
  for (let i = 0; i < log.objectives[id].length; i++) Q.completeObjective(log, id, i, db, rep);
};
const mains = [...db.maps.quests.values()].filter((q) => q.type === 'main');

test('início: só QUEST_001 disponível; o resto bloqueado', () => {
  const { log } = fresh();
  const avail = Object.entries(log.status).filter(([, s]) => s === 'available').map(([id]) => id);
  assert.deepEqual(avail, ['QUEST_001']);
  assert.equal(Object.keys(log.status).length, 19);
});

test('startQuest: erros e requisito de nível', () => {
  const { log } = fresh();
  assert.equal(Q.startQuest(log, 'NADA', db).reason, 'missao_inexistente');
  assert.equal(Q.startQuest(log, 'QUEST_002', db).reason, 'bloqueada');
  assert.equal(Q.startQuest(log, 'QUEST_001', db, { level: 0 }).reason, 'nivel_insuficiente');
  assert.equal(Q.startQuest(log, 'QUEST_001', db, { level: 1 }).ok, true);
  assert.equal(Q.startQuest(log, 'QUEST_001', db).reason, 'ja_ativa');
});

test('objetivos: conclui na ordem que quiser e libera a próxima missão', () => {
  const { log, rep } = fresh();
  Q.startQuest(log, 'QUEST_001', db);
  assert.equal(log.objectives.QUEST_001.length, 3);
  assert.equal(Q.completeObjective(log, 'QUEST_001', 5, db, rep).reason, 'objetivo_invalido');
  assert.equal(Q.completeObjective(log, 'QUEST_001', 2, db, rep).completed, false);
  assert.equal(Q.completeObjective(log, 'QUEST_001', 2, db, rep).reason, 'objetivo_ja_concluido');
  Q.completeObjective(log, 'QUEST_001', 0, db, rep);
  const last = Q.completeObjective(log, 'QUEST_001', 1, db, rep);
  assert.equal(last.completed, true);
  assert.equal(log.status.QUEST_001, 'completed');
  assert.equal(log.status.QUEST_002, 'available');
  assert.equal(Q.completeObjective(log, 'QUEST_001', 0, db, rep).reason, 'nao_ativa');
});

test('conclusão devolve as recompensas da missão (QUEST_003)', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002']) finish(log, rep, id);
  Q.startQuest(log, 'QUEST_003', db);
  const n = log.objectives.QUEST_003.length;
  let r;
  for (let i = 0; i < n; i++) r = Q.completeObjective(log, 'QUEST_003', i, db, rep);
  assert.deepEqual([r.completed, r.rewards.copper], [true, 50]);
});

test('missão sem objetivos listados tem 1 objetivo implícito', () => {
  const d2 = loadData();
  d2.maps.quests.set('QUEST_TESTE', { id: 'QUEST_TESTE', name: 'x', act: 1, type: 'side' });
  const log = Q.createQuestLog(d2);
  assert.equal(log.status.QUEST_TESTE, 'available');
  Q.startQuest(log, 'QUEST_TESTE', d2);
  assert.equal(log.objectives.QUEST_TESTE.length, 1);
  assert.equal(Q.completeObjective(log, 'QUEST_TESTE', 0, d2, null).completed, true);
});

test('escolha (QUEST_005 A): bênção de Ysmara, favor e monstro amigável; só conclui com a escolha', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004']) finish(log, rep, id);
  Q.startQuest(log, 'QUEST_005', db);
  for (let i = 0; i < log.objectives.QUEST_005.length; i++) Q.completeObjective(log, 'QUEST_005', i, db, rep);
  assert.equal(log.status.QUEST_005, 'active');
  assert.equal(Q.applyQuestChoice(log, rep, 'QUEST_005', 'Z', db).reason, 'escolha_invalida');
  const r = Q.applyQuestChoice(log, rep, 'QUEST_005', 'A', db);
  assert.equal(r.completed, true);
  assert.equal(log.blessings[0].deity_id, 'DEITY_YSMARA');
  assert.equal(rep.deities.DEITY_YSMARA.favor, 1);
  assert.equal(log.monsterStates.MOB_003, 'neutro_amigavel');
  assert.equal(Q.applyQuestChoice(log, rep, 'QUEST_005', 'B', db).reason, 'nao_ativa');
});

test('escolha B de QUEST_005: Ysmara hostil, Malakor nota, gancho da escola de Trevas', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004']) finish(log, rep, id);
  Q.startQuest(log, 'QUEST_005', db);
  Q.applyQuestChoice(log, rep, 'QUEST_005', 'B', db);
  assert.equal(R.deityState(rep, 'DEITY_YSMARA'), 'hostil');
  assert.equal(rep.deities.DEITY_MALAKOR.noticed, true);
  assert.equal(log.hooks[0].hook, 'escola_trevas');
  assert.equal(log.monsterStates.MOB_003, 'hostil_na_regiao');
  assert.equal(log.status.QUEST_005, 'active'); // faltam os objetivos
  Q.completeObjective(log, 'QUEST_005', 0, db, rep);
  assert.equal(log.status.QUEST_005, 'completed');
});

test('escolha não pode ser repetida', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004']) finish(log, rep, id);
  Q.startQuest(log, 'QUEST_005', db);
  for (let i = 0; i < log.objectives.QUEST_005.length; i++) Q.completeObjective(log, 'QUEST_005', i, db, rep);
  Q.applyQuestChoice(log, rep, 'QUEST_005', 'A', db);
  assert.equal(Q.applyQuestChoice(log, rep, 'QUEST_005', 'A', db).ok, false);
});

test('Ato 2 só abre depois de todo o Ato 1; QUEST_006 muda reputação das facções', () => {
  const { log, rep } = fresh();
  for (const q of mains.filter((m) => m.act === 1)) {
    assert.equal(log.status.QUEST_006, 'locked');
    Q.startQuest(log, q.id, db);
    for (let i = 0; i < log.objectives[q.id].length; i++) Q.completeObjective(log, q.id, i, db, rep);
    if (q.choices) Q.applyQuestChoice(log, rep, q.id, 'A', db);
  }
  assert.equal(log.status.QUEST_006, 'available');
  assert.equal(log.status.QUEST_015, 'available'); // secundária do Ato 2
  Q.startQuest(log, 'QUEST_006', db);
  const r = Q.applyQuestChoice(log, rep, 'QUEST_006', 'IRRA', db);
  assert.equal(R.getLevel(rep, 'FACTION_ASSASSINS', db), 'visitante');
  assert.equal(rep.deities.DEITY_MALAKOR.noticed, true);
  assert.equal(log.rewardFlags[0].reward, 'espionagem');
  assert.equal(r.applied.reputation[0].ok, true);
});

test('missão principal só abre depois da anterior', () => {
  const { log } = fresh();
  assert.equal(Q.startQuest(log, 'QUEST_014', db).reason, 'bloqueada');
});

test('marco QUEST_010 registra a ajuda das facções ao concluir', () => {
  const { log, rep } = fresh();
  for (const q of mains.filter((m) => m.id <= 'QUEST_010')) {
    log.status[q.id] = 'available';
    Q.startQuest(log, q.id, db);
    for (let i = 0; i < log.objectives[q.id].length; i++) Q.completeObjective(log, q.id, i, db, rep);
    if (q.choices && !(q.id in log.choices)) Q.applyQuestChoice(log, rep, q.id, q.choices[0].id, db);
  }
  assert.equal(log.status.QUEST_010, 'completed');
  assert.deepEqual(log.help.map((h) => h.faction_id).sort(), ['FACTION_ASSASSINS', 'FACTION_FORGE', 'FACTION_GOLDEN_VEIL', 'FACTION_MERCHANTS']);
});

test('finais: nenhum no início; regras dos 4 finais e prioridade', () => {
  const { log, rep } = fresh();
  assert.deepEqual(Q.evaluateEnding(rep, log, db), { ending: null, matches: [] });
  // 001: alta reputação com Ysmara e Nyxalia
  R.changeDeityFavor(rep, 'DEITY_YSMARA', 2); R.changeDeityFavor(rep, 'DEITY_NYXALIA', 2);
  assert.equal(Q.evaluateEnding(rep, log, db).ending, 'ENDING_001');
  // 002: Malakor + Assassinos + Trama destruída
  R.changeDeityFavor(rep, 'DEITY_MALAKOR', 2); R.changeReputation(rep, 'FACTION_ASSASSINS', 3, db);
  assert.equal(Q.evaluateEnding(rep, log, db).ending, 'ENDING_001');
  Q.setFlag(log, 'trama_destruida');
  assert.deepEqual(Q.evaluateEnding(rep, log, db).matches, ['ENDING_002', 'ENDING_001']);
  // 003: aceitar a maldição vence tudo
  Q.setFlag(log, 'aceitou_maldicao_vhaelor');
  assert.equal(Q.evaluateEnding(rep, log, db).ending, 'ENDING_003');
});

test('final 004: ninguém favorece e a Ordem das Cinzas é respeitada', () => {
  const { log, rep } = fresh();
  R.changeReputation(rep, 'FACTION_ASH_ORDER', 3, db);
  for (const d of Object.keys(rep.deities)) R.changeDeityFavor(rep, d, 'down');
  assert.equal(Q.evaluateEnding(rep, log, db).ending, 'ENDING_004');
  R.changeDeityFavor(rep, 'DEITY_SOLARA', 2);
  assert.equal(Q.evaluateEnding(rep, log, db).ending, null);
});
