'use strict';
// Missões, escolhas e finais (data/quests.json). Estados: locked, available, active, completed.
// Provisórios (docs/STATUS.md): missão do ato A só fica disponível quando todas as missões principais do ato A-1 estão concluídas;
// principais do mesmo ato seguem a ordem dos IDs; missão com `choices` só conclui após objetivos E escolha; missão sem objetivos tem 1 objetivo implícito.
// questLog = { status, objectives, choices, blessings, hooks, knowledge, rewardFlags, monsterStates, help, flags }
const Rep = require('./reputation');

const questList = (db) => [...db.maps.quests.values()];
const isMain = (q) => q.type === 'main';

function createQuestLog(db) {
  const log = {
    status: {}, objectives: {}, choices: {}, blessings: [], hooks: [], knowledge: [], rewardFlags: [],
    monsterStates: {}, help: [], flags: {},
  };
  for (const q of questList(db)) log.status[q.id] = 'locked';
  refreshAvailability(log, db);
  return log;
}

function unlocked(log, db, q) {
  const mains = questList(db).filter(isMain);
  if (isMain(q)) {
    const prev = mains.filter((m) => m.act === q.act && m.id < q.id);
    const actOk = q.act <= 1 || mains.filter((m) => m.act === q.act - 1).every((m) => log.status[m.id] === 'completed');
    return actOk && prev.every((m) => log.status[m.id] === 'completed');
  }
  return q.act <= 1 || mains.filter((m) => m.act === q.act - 1).every((m) => log.status[m.id] === 'completed');
}

// Promove locked -> available quando as condições são atendidas. Nunca rebaixa.
function refreshAvailability(log, db) {
  for (const q of questList(db)) if (log.status[q.id] === 'locked' && unlocked(log, db, q)) log.status[q.id] = 'available';
}

function startQuest(log, questId, db, character) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  const st = log.status[questId];
  if (st === 'completed') return { ok: false, reason: 'ja_concluida' };
  if (st === 'active') return { ok: false, reason: 'ja_ativa' };
  if (st !== 'available') return { ok: false, reason: 'bloqueada' };
  if (character && q.level_range && character.level < q.level_range[0]) return { ok: false, reason: 'nivel_insuficiente', required: q.level_range[0] };
  log.status[questId] = 'active';
  log.objectives[questId] = Array.from({ length: Math.max(1, (q.objectives || []).length) }, () => false);
  return { ok: true, objectives: log.objectives[questId].length };
}

function tryComplete(log, rep, q, db) {
  const done = log.objectives[q.id].every(Boolean);
  const needsChoice = (q.choices || []).length > 0 && !(q.id in log.choices);
  if (!done || needsChoice) return { completed: false };
  log.status[q.id] = 'completed';
  if (q.reputation_effects) for (const e of q.reputation_effects) log.help.push({ quest_id: q.id, faction_id: e.faction_id, help: e.help });
  refreshAvailability(log, db);
  return { completed: true, rewards: q.rewards || null };
}

function completeObjective(log, questId, objIndex, db, rep) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  if (log.status[questId] !== 'active') return { ok: false, reason: 'nao_ativa' };
  const objs = log.objectives[questId];
  if (!Number.isInteger(objIndex) || objIndex < 0 || objIndex >= objs.length) return { ok: false, reason: 'objetivo_invalido' };
  if (objs[objIndex]) return { ok: false, reason: 'objetivo_ja_concluido' };
  objs[objIndex] = true;
  return { ok: true, ...tryComplete(log, rep, q, db) };
}

// Aplica os efeitos da escolha: reputação de facções e divindades, bênção, estado de monstros, ganchos e conhecimento.
function applyQuestChoice(log, rep, questId, choiceId, db) {
  const q = db.maps.quests.get(questId);
  if (!q) return { ok: false, reason: 'missao_inexistente' };
  if (log.status[questId] !== 'active') return { ok: false, reason: 'nao_ativa' };
  const c = (q.choices || []).find((x) => x.id === choiceId);
  if (!c) return { ok: false, reason: 'escolha_invalida' };
  if (questId in log.choices) return { ok: false, reason: 'ja_escolhida' };
  log.choices[questId] = choiceId;
  const e = c.effects || {};
  const applied = { reputation: [], deities: [] };
  for (const r of e.reputation || []) applied.reputation.push({ faction_id: r.faction_id, ...Rep.changeReputation(rep, r.faction_id, r.direction, db) });
  for (const r of e.deity_reputation || []) applied.deities.push({ deity_id: r.deity_id, ...Rep.changeDeityFavor(rep, r.deity_id, r.direction) });
  if (e.blessing) {
    log.blessings.push({ quest_id: questId, deity_id: e.deity_id || null, text: e.blessing });
    if (e.deity_id) Rep.changeDeityFavor(rep, e.deity_id, 'up');
  }
  if (e.flag) setFlag(log, e.flag); // decisão narrativa (ex.: QUEST_014 escolha A -> aceitou_maldicao_vhaelor -> ENDING_003)
  if (e.monster_state) Object.assign(log.monsterStates, e.monster_state);
  if (e.hook) log.hooks.push({ quest_id: questId, hook: e.hook });
  if (e.knowledge) log.knowledge.push({ quest_id: questId, knowledge: e.knowledge });
  if (e.rewards) log.rewardFlags.push({ quest_id: questId, reward: e.rewards });
  return { ok: true, choice: choiceId, applied, ...tryComplete(log, rep, q, db) };
}

// Decisões narrativas sem missão própria nos dados (ex.: 'trama_destruida', 'aceitou_maldicao_vhaelor').
function setFlag(log, name, value = true) { log.flags[name] = value; return log; }

// Regras provisórias dos 4 finais (as condições em quests.json são texto livre). 'alta' = favor >= 2.
// Prioridade quando mais de um bate: decisão explícita (003) > 002 > 001 > 004.
const HIGH = 2;
function evaluateEnding(rep, log, db) {
  const favor = (id) => (rep.deities[id] ? rep.deities[id].favor : 0);
  const lvl = (id) => rep.factions[id];
  const scale = db.raw.factions.reputation_scale;
  const respected = scale.indexOf('respeitado');
  const rules = {
    ENDING_003: !!log.flags.aceitou_maldicao_vhaelor,
    ENDING_002: favor('DEITY_MALAKOR') >= HIGH && lvl('FACTION_ASSASSINS') >= respected && !!log.flags.trama_destruida,
    ENDING_001: favor('DEITY_YSMARA') >= HIGH && favor('DEITY_NYXALIA') >= HIGH,
    ENDING_004: Object.keys(rep.deities).every((id) => favor(id) < 1) && lvl('FACTION_ASH_ORDER') >= respected,
  };
  const order = ['ENDING_003', 'ENDING_002', 'ENDING_001', 'ENDING_004'];
  const matches = order.filter((id) => rules[id] && db.maps.endings && db.maps.endings.has(id));
  return { ending: matches[0] || null, matches };
}

module.exports = {
  createQuestLog, refreshAvailability, startQuest, completeObjective, applyQuestChoice, setFlag, evaluateEnding,
};
