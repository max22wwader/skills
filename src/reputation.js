'use strict';
// Reputação de facções (escala de 7 níveis) e favor das divindades.
// repState = { factions: { FACTION_X: índice 0..6 }, deities: { DEITY_X: { favor, noticed } } }
// Provisórios (docs/STATUS.md): nível inicial 'desconhecido'; 'up'/'down' = +1/-1 nível (o JSON só traz direção, sem valores);
// favor divino é um inteiro (0 = neutro); 'notices'/'attention' só marcam que a divindade notou o jogador.
const START_LEVEL = 'desconhecido';
const DIRECTIONS = { up: 1, down: -1 };
const DEITY_DIRECTIONS = { up: 1, down: -1 };
const DEITY_MARKS = ['notices', 'attention'];

const scaleOf = (db) => db.raw.factions.reputation_scale;

function createReputationState(db) {
  const scale = scaleOf(db);
  const start = scale.indexOf(START_LEVEL);
  return {
    factions: Object.fromEntries([...db.maps.factions.keys()].map((id) => [id, start])),
    deities: Object.fromEntries([...db.maps.deities.keys()].map((id) => [id, { favor: 0, noticed: false }])),
  };
}

const levelIndex = (rep, factionId) => (factionId in rep.factions ? rep.factions[factionId] : -1);
function getLevel(rep, factionId, db) { const i = levelIndex(rep, factionId); return i < 0 ? null : scaleOf(db)[i]; }

// directionOrDelta: 'up' | 'down' | número inteiro (níveis). Limita à escala.
function changeReputation(rep, factionId, directionOrDelta, db) {
  if (!(factionId in rep.factions)) return { ok: false, reason: 'faccao_inexistente' };
  const delta = typeof directionOrDelta === 'number' ? directionOrDelta : DIRECTIONS[directionOrDelta];
  if (!Number.isInteger(delta)) return { ok: false, reason: 'direcao_invalida' };
  const max = scaleOf(db).length - 1;
  const before = rep.factions[factionId];
  rep.factions[factionId] = Math.max(0, Math.min(max, before + delta));
  return { ok: true, from: before, to: rep.factions[factionId], level: scaleOf(db)[rep.factions[factionId]] };
}

function changeDeityFavor(rep, deityId, direction) {
  const d = rep.deities[deityId];
  if (!d) return { ok: false, reason: 'divindade_inexistente' };
  if (direction in DEITY_DIRECTIONS) d.favor += DEITY_DIRECTIONS[direction];
  else if (DEITY_MARKS.includes(direction)) d.noticed = true;
  else if (Number.isInteger(direction)) d.favor += direction;
  else return { ok: false, reason: 'direcao_invalida' };
  return { ok: true, favor: d.favor, noticed: d.noticed };
}

// Estado da divindade no vocabulário de equipment.js ('hostil' é o único exigido hoje, por RELIC_00x).
function deityState(rep, deityId) {
  const d = rep.deities[deityId];
  if (!d) return null;
  return d.favor <= -1 ? 'hostil' : d.favor >= 1 ? 'favorecido' : 'neutro';
}
const toDeityReputation = (rep) => Object.fromEntries(Object.keys(rep.deities).map((id) => [id, deityState(rep, id)]));
const toFactionReputation = (rep, db) => Object.fromEntries(Object.keys(rep.factions).map((id) => [id, scaleOf(db)[rep.factions[id]]]));

// benefit: texto exato do benefício, recipe_id ou índice em faction.benefits.
function canAccessBenefit(rep, factionId, benefit, db) {
  const f = db.maps.factions.get(factionId);
  if (!f || !(factionId in rep.factions)) return { ok: false, reason: 'faccao_inexistente' };
  const list = f.benefits || [];
  const b = Number.isInteger(benefit) ? list[benefit] : list.find((x) => x.text === benefit || x.recipe_id === benefit);
  if (!b) return { ok: false, reason: 'beneficio_inexistente' };
  const need = scaleOf(db).indexOf(b.min_reputation);
  if (need < 0) return { ok: true };
  return rep.factions[factionId] >= need ? { ok: true } : { ok: false, reason: 'reputacao_insuficiente', required: b.min_reputation };
}

module.exports = {
  START_LEVEL, createReputationState, getLevel, levelIndex, changeReputation, changeDeityFavor,
  deityState, toDeityReputation, toFactionReputation, canAccessBenefit,
};
