'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const R = require('../src/reputation');
const Q = require('../src/quests');
const J = require('../src/questJournal');
const Save = require('../src/save');

const db = loadData();
const cat = J.createCatalog(db);
const fresh = () => ({ log: Q.createQuestLog(db), rep: R.createReputationState(db) });
const kinds = (id) => cat.specs[id].map((s) => s.kind);

// cumpre todos os objetivos pelos eventos reais (ou confirmação manual quando o jogo não tem evento)
function finish(log, rep, id) {
  J.accept(log, cat, db, rep, id, { level: 99 }, {});
  cat.specs[id].forEach((s, i) => {
    if (s.kind === 'manual') J.confirmManual(log, cat, db, rep, id, i);
    else for (const t of s.targets) J.applyEvent(log, cat, db, rep, { type: { gather: 'item', hunt: 'kill', explore: 'struct', region: 'region', npc: 'npc' }[s.kind], id: t.id, qty: t.need });
  });
  const ch = db.maps.quests.get(id).choices;
  if (log.status[id] === 'active' && ch && ch.length) J.chooseAndFinish(log, cat, db, rep, id, ch[0].id);
}

test('especificações: objetivos de texto livre viram eventos reais (ou manual)', () => {
  assert.deepEqual(kinds('QUEST_001'), ['gather', 'manual', 'manual']);
  assert.deepEqual(cat.specs.QUEST_003[0].targets.map((t) => [t.id, t.need]), [['ITEM_MADEIRA_TEMPERADA', 10], ['ITEM_PEDRA', 8]]);
  assert.deepEqual(cat.specs.QUEST_002[0].targets.map((t) => t.id), ['MOB_001']);
  assert.equal(cat.specs.QUEST_022[0].targets[0].id, 'STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA');
  assert.equal(cat.specs.QUEST_004[0].kind, 'explore');
  assert.deepEqual(cat.specs.QUEST_007.map((s) => s.kind), ['manual', 'region']);
  assert.equal(cat.specs.QUEST_024[1].targets[0].need, 4);
  for (const q of db.maps.quests.values()) assert.equal(cat.specs[q.id].length, Math.max(1, (q.objectives || []).length));
});

test('classificação em abas: principais, dominante dos secundários, concluídas', () => {
  const { log, rep } = fresh();
  assert.equal(J.TABS.length, 6);
  assert.equal(J.tabOf(log, cat, 'QUEST_001'), 'main');
  assert.equal(J.tabOf(log, cat, 'QUEST_016'), 'gather');
  assert.equal(J.tabOf(log, cat, 'QUEST_020'), 'hunt');
  assert.equal(J.tabOf(log, cat, 'QUEST_029'), 'explore');
  assert.equal(J.tabOf(log, cat, 'QUEST_017'), 'side');
  const c = J.tabCounts(log, cat);
  assert.equal(Object.values(c).reduce((a, b) => a + b, 0), 29);
  assert.equal(c.done, 0);
  finish(log, rep, 'QUEST_001');
  assert.equal(J.tabOf(log, cat, 'QUEST_001'), 'done');
  assert.equal(J.tabCounts(log, cat).done, 1);
});

test('progresso automático por evento; abrir/aceitar não conclui; progresso x/y', () => {
  const { log, rep } = fresh();
  assert.equal(J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_FRUTA_DE_CINZA' }).changed.length, 0, 'missão não aceita não progride');
  const r = J.accept(log, cat, db, rep, 'QUEST_001', { level: 1 }, {});
  assert.ok(r.ok);
  assert.equal(log.status.QUEST_001, 'active');
  assert.equal(J.objectiveProgress(log, cat, 'QUEST_001', 0).have, 0);
  assert.equal(J.currentObjective(log, cat, 'QUEST_001').index, 0);
  const ev = J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_FRUTA_DE_CINZA', qty: 1 });
  assert.equal(ev.done.length, 1);
  assert.equal(J.currentObjective(log, cat, 'QUEST_001').index, 1, 'próximo objetivo (manual)');
  assert.equal(log.status.QUEST_001, 'active', 'ainda há objetivos');
  // item errado / evento de outro tipo não conta
  assert.equal(J.applyEvent(log, cat, db, rep, { type: 'kill', id: 'ITEM_FRUTA_DE_CINZA' }).changed.length, 0);
  // x/y de coleta parcial
  assert.equal(J.accept(log, cat, db, rep, 'QUEST_001', {}, {}).ok, false, 'já ativa: sem efeito');
});

test('coleta com várias quantidades acumula x/y e só cumpre ao fechar todos os alvos', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002']) finish(log, rep, id);
  assert.ok(J.accept(log, cat, db, rep, 'QUEST_003', { level: 5 }, {}).ok);
  J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_MADEIRA_TEMPERADA', qty: 4 });
  J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_MADEIRA_TEMPERADA', qty: 20 });
  let p = J.objectiveProgress(log, cat, 'QUEST_003', 0);
  assert.deepEqual([p.have, p.need, p.done], [10, 18, false], 'excesso de um alvo não paga o outro');
  J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_PEDRA', qty: 8 });
  p = J.objectiveProgress(log, cat, 'QUEST_003', 0);
  assert.deepEqual([p.have, p.need, p.done], [18, 18, true]);
  assert.equal(log.status.QUEST_003, 'active');
});

test('conclusão só com todos os objetivos cumpridos; manual só para objetivos sem evento', () => {
  const { log, rep } = fresh();
  J.accept(log, cat, db, rep, 'QUEST_001', { level: 1 }, {});
  assert.equal(J.confirmManual(log, cat, db, rep, 'QUEST_001', 0).reason, 'tem_evento', 'objetivo com evento não se marca à mão');
  assert.equal(J.confirmManual(log, cat, db, rep, 'QUEST_001', 9).reason, 'objetivo_invalido');
  assert.ok(J.confirmManual(log, cat, db, rep, 'QUEST_001', 1).ok);
  assert.ok(J.confirmManual(log, cat, db, rep, 'QUEST_001', 2).ok);
  assert.equal(log.status.QUEST_001, 'active');
  assert.equal(J.allObjectivesMet(log, cat, 'QUEST_001'), false);
  const out = J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_FRUTA_DE_CINZA' });
  assert.equal(out.completed.length, 1);
  assert.equal(log.status.QUEST_001, 'completed');
  assert.ok(J.allObjectivesMet(log, cat, 'QUEST_001'));
  assert.equal(J.confirmManual(log, cat, db, rep, 'QUEST_001', 1).ok, false, 'concluída não aceita mais');
});

test('recompensa entregue uma única vez; dependentes são desbloqueados', () => {
  const { log, rep } = fresh();
  assert.equal(log.status.QUEST_002, 'locked');
  finish(log, rep, 'QUEST_001');
  assert.equal(log.status.QUEST_002, 'available', 'desbloqueio por src/quests');
  log.status.QUEST_020 = 'available'; // secundária com recompensa (provisório do ato 2 no banco)
  J.accept(log, cat, db, rep, 'QUEST_020', { level: 99 }, {});
  J.confirmManual(log, cat, db, rep, 'QUEST_020', 0); J.confirmManual(log, cat, db, rep, 'QUEST_020', 2);
  const ev = J.applyEvent(log, cat, db, rep, { type: 'kill', id: 'MOB_001' });
  assert.equal(ev.completed.length, 1);
  const rw = ev.completed[0].rewards;
  assert.deepEqual(rw.find((r) => r.kind === 'copper'), { kind: 'copper', amount: 120 });
  assert.deepEqual(rw.find((r) => r.kind === 'item'), { kind: 'item', id: 'ITEM_ENSOPADO_DE_CACA', qty: 2 });
  assert.equal(J.claimRewards(log, cat, 'QUEST_020'), null, 'segunda entrega não existe');
  assert.equal(J.applyEvent(log, cat, db, rep, { type: 'kill', id: 'MOB_001' }).completed.length, 0);
  assert.equal(log.journal.rewarded.filter((x) => x === 'QUEST_020').length, 1);
  // todos os principais do ato 1 concluídos -> as do ato 2 ficam disponíveis
  for (const id of ['QUEST_002', 'QUEST_003', 'QUEST_004', 'QUEST_005']) finish(log, rep, id);
  assert.equal(log.status.QUEST_006, 'available');
  const r3 = J.applyEvent(log, cat, db, rep, { type: 'kill', id: 'MOB_001' });
  assert.deepEqual(r3.completed, []);
});

test('escolha final entrega a recompensa uma vez', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004', 'QUEST_005']) finish(log, rep, id);
  J.accept(log, cat, db, rep, 'QUEST_006', { level: 99 }, {});
  J.confirmManual(log, cat, db, rep, 'QUEST_006', 0);
  assert.equal(log.status.QUEST_006, 'active', 'precisa da escolha');
  const c = db.maps.quests.get('QUEST_006').choices[0].id;
  const r = J.chooseAndFinish(log, cat, db, rep, 'QUEST_006', c);
  assert.ok(r.ok && r.completed.length === 1);
  assert.equal(J.chooseAndFinish(log, cat, db, rep, 'QUEST_006', c).ok, false);
});

test('descobertas já feitas contam ao aceitar; novas estruturas/regiões progridem por evento', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004', 'QUEST_005']) finish(log, rep, id);
  log.status.QUEST_022 = 'available'; log.status.QUEST_007 = 'available';
  const r = J.accept(log, cat, db, rep, 'QUEST_022', { level: 99 }, { structs: ['STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA'] });
  assert.ok(r.ok && r.done.length === 1, 'estrutura já conhecida');
  J.accept(log, cat, db, rep, 'QUEST_007', { level: 99 }, {});
  assert.equal(J.applyEvent(log, cat, db, rep, { type: 'region', id: 'REGION_PANTANO_DAS_VOZES_ESQUECIDAS' }).done.length, 1);
  assert.equal(J.applyEvent(log, cat, db, rep, { type: 'npc', id: 'NPC_BERTA_PASTORA' }).changed.length, 0);
});

test('rastreio: máximo de 3, só missões ativas, some ao concluir', () => {
  const { log, rep } = fresh();
  assert.equal(J.track(log, 'QUEST_001').reason, 'nao_ativa');
  for (const id of ['QUEST_001']) finish(log, rep, id);
  for (const id of ['QUEST_002', 'QUEST_003', 'QUEST_004', 'QUEST_005']) { log.status[id] = 'available'; J.accept(log, cat, db, rep, id, { level: 99 }, {}); }
  assert.deepEqual(J.trackedList(log), ['QUEST_002', 'QUEST_003', 'QUEST_004'], 'aceitar rastreia até 3');
  assert.equal(J.track(log, 'QUEST_005').reason, 'limite');
  assert.equal(J.track(log, 'QUEST_002').reason, 'ja_rastreada');
  assert.ok(J.untrack(log, 'QUEST_002').ok);
  assert.equal(J.untrack(log, 'QUEST_002').reason, 'nao_rastreada');
  assert.ok(J.track(log, 'QUEST_005').ok);
  J.applyEvent(log, cat, db, rep, { type: 'kill', id: 'MOB_001' });
  assert.ok(!J.trackedList(log).includes('QUEST_002') && log.status.QUEST_002 === 'active' || log.status.QUEST_002 === 'completed');
});

test('marcador: só com coordenada real (estrutura/NPC); sem coordenada = sem marcador', () => {
  const { log, rep } = fresh();
  const res = { structPos: (id) => (id === 'STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA' ? { x: 10, z: -20 } : null), npcPos: (id) => (id === 'NPC_ELDA_VIGIA' ? { x: 3, z: 4 } : null) };
  log.status.QUEST_022 = 'available';
  assert.deepEqual(J.markerFor(log, cat, 'QUEST_022', res), { x: 3, z: 4, label: 'Elda Falcão', kind: 'npc', targetId: 'NPC_ELDA_VIGIA' }, 'disponível: quem pede');
  J.accept(log, cat, db, rep, 'QUEST_022', { level: 99 }, {});
  assert.equal(J.markerFor(log, cat, 'QUEST_022', res).kind, 'struct', 'ativa: objetivo atual');
  assert.equal(J.markerFor(log, cat, 'QUEST_001', res), null, 'bloqueada/sem local');
  assert.equal(J.markerFor(log, cat, 'QUEST_022', { structPos: () => null, npcPos: () => null }), null);
});

test('save: diário (rastreio, progresso, recompensas) persiste; saves antigos e dados inválidos são tolerados', () => {
  const { log, rep } = fresh();
  for (const id of ['QUEST_001', 'QUEST_002']) finish(log, rep, id);
  log.status.QUEST_003 = 'available'; J.accept(log, cat, db, rep, 'QUEST_003', { level: 99 }, {});
  J.applyEvent(log, cat, db, rep, { type: 'item', id: 'ITEM_PEDRA', qty: 3 });
  const st = Save.defaultState(db); st.quests = JSON.parse(JSON.stringify(log));
  const back = Save.load(Save.serialize(st, { gameTime: 1 }), db, { now: 1 });
  assert.ok(back.ok);
  const j = J.restore(back.state.quests, cat);
  assert.deepEqual(j.tracked, ['QUEST_003']);
  assert.equal(J.objectiveProgress(back.state.quests, cat, 'QUEST_003', 0).have, 3);
  assert.deepEqual(j.rewarded, log.journal.rewarded);
  // save antigo (sem journal)
  const old = Save.defaultState(db); delete old.quests.journal;
  const o = Save.load(Save.serialize(old, { gameTime: 1 }), db, { now: 1 });
  assert.ok(o.ok); assert.deepEqual(J.restore(o.state.quests, cat), { tracked: [], progress: {}, rewarded: [] });
  // lixo
  const bad = Q.createQuestLog(db); bad.journal = { tracked: ['QUEST_001', 'X', 1], progress: { QUEST_003: { 0: { ITEM_PEDRA: 999, ITEM_X: 5 }, 7: {} }, NADA: {} }, rewarded: ['NADA', 'QUEST_001', 'QUEST_001'] };
  const jj = J.restore(bad, cat);
  assert.deepEqual(jj.tracked, [], 'só ativas'); assert.deepEqual(jj.progress, { QUEST_003: { 0: { ITEM_PEDRA: 8 } } }); assert.deepEqual(jj.rewarded, ['QUEST_001']);
  const many = Q.createQuestLog(db); for (const id of ['QUEST_001', 'QUEST_002']) many.status[id] = 'active'; many.status.QUEST_003 = 'active'; many.status.QUEST_004 = 'active';
  many.journal = { tracked: ['QUEST_001', 'QUEST_002', 'QUEST_003', 'QUEST_004'] };
  assert.equal(J.restore(many, cat).tracked.length, 3);
});
