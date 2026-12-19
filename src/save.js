'use strict';
// Salvamento com versão. save = { schema_version, saved_at, game_time, state }.
// state = { progression, survival, inventory, wallet, equipment, reputation, quests, position, summons, defeated, cooldowns }
// Regras: JSON inválido ou versão futura são recusados; campos ausentes (save antigo) recebem o padrão atual;
// itens/facções/missões que não existem mais no banco são descartados com aviso (nunca quebram a carga).
// Tempos de jogo (invocações, recargas) são guardados relativos a `game_time` e reajustados ao carregar.
const Prog = require('./progression');
const Surv = require('./survival');
const Inv = require('./inventory');
const Rep = require('./reputation');
const Q = require('./quests');

const SCHEMA_VERSION = 1;
const QUEST_STATES = ['locked', 'available', 'active', 'completed'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d, min = -Infinity, max = Infinity) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const clone = (o) => JSON.parse(JSON.stringify(o));

// state completo -> texto JSON. `gameTime` = relógio do jogo no momento de salvar; `savedAt` injetável (testes).
function serialize(state, { gameTime = 0, savedAt = new Date().toISOString() } = {}) {
  return JSON.stringify({ schema_version: SCHEMA_VERSION, saved_at: savedAt, game_time: gameTime, state: clone(state) });
}

function defaultState(db) {
  return {
    progression: Prog.createProgression(), survival: Surv.createSurvival(), inventory: Inv.createInventory(), wallet: { copper: 0 },
    equipment: {}, reputation: Rep.createReputationState(db), quests: Q.createQuestLog(db), position: { x: 0, y: 0 },
    summons: [], defeated: [], cooldowns: {}, discovered: [],
  };
}

const itemKnown = (db, id) => db.maps.items.has(id) || db.maps.relics.has(id);

// Mescla `src` sobre o padrão chave a chave, validando tipo numérico dos campos numéricos do padrão.
function mergeNumeric(def, src, warn, where) {
  const out = clone(def);
  if (!isObj(src)) { if (src !== undefined) warn(`${where}: formato inválido, usado o padrão`); return out; }
  for (const k of Object.keys(def)) {
    if (src[k] === undefined) continue;
    if (typeof def[k] === 'number') out[k] = num(src[k], def[k]); else if (typeof def[k] === 'boolean') out[k] = !!src[k]; else if (Array.isArray(def[k])) out[k] = Array.isArray(src[k]) ? clone(src[k]) : def[k];
  }
  return out;
}

// texto JSON -> { ok, state, warnings } ou { ok:false, reason }. `now` = relógio do jogo ao carregar.
function load(text, db, { now = 0 } = {}) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'json_invalido' }; }
  if (!isObj(raw) || !isObj(raw.state)) return { ok: false, reason: 'formato_invalido' };
  const version = raw.schema_version === undefined ? 1 : raw.schema_version;
  if (!Number.isInteger(version) || version < 1) return { ok: false, reason: 'versao_invalida' };
  if (version > SCHEMA_VERSION) return { ok: false, reason: 'versao_futura', version };
  const warnings = [];
  const warn = (m) => warnings.push(m);
  const s = raw.state, def = defaultState(db), out = defaultState(db);
  const shift = now - num(raw.game_time, 0);

  // progressão: nível 1..MAX_LEVEL, 10 atributos
  const p = isObj(s.progression) ? s.progression : {};
  out.progression.level = Math.round(num(p.level, 1, 1, Prog.MAX_LEVEL));
  out.progression.xp = Math.max(0, Math.round(num(p.xp, 0)));
  out.progression.attributePoints = Math.max(0, Math.round(num(p.attributePoints, 0)));
  for (const a of Object.keys(def.progression.attributes)) out.progression.attributes[a] = Math.max(0, Math.round(num((p.attributes || {})[a], def.progression.attributes[a])));
  // sobrevivência
  out.survival = mergeNumeric(def.survival, s.survival, warn, 'survival');
  out.survival.dead = !!(isObj(s.survival) && s.survival.dead);
  for (const [v, m] of [['hp', 'maxHp'], ['mana', 'maxMana']]) out.survival[v] = Math.max(0, Math.min(out.survival[m], out.survival[v]));
  for (const v of ['stamina', 'hunger', 'thirst', 'oxygen']) out.survival[v] = Math.max(0, Math.min(100, out.survival[v]));
  // inventário (descarta itens desconhecidos e quantidades inválidas)
  const inv = isObj(s.inventory) ? s.inventory : {};
  out.inventory.maxWeight = num(inv.maxWeight, def.inventory.maxWeight, 1);
  out.inventory.maxSlots = Math.round(num(inv.maxSlots, def.inventory.maxSlots, 1));
  for (const sl of Array.isArray(inv.slots) ? inv.slots : []) {
    if (!isObj(sl) || !Number.isInteger(sl.qty) || sl.qty < 1) { warn('inventory: pilha inválida descartada'); continue; }
    if (!itemKnown(db, sl.itemId)) { warn(`inventory: item desconhecido descartado (${sl.itemId})`); continue; }
    out.inventory.slots.push({ itemId: sl.itemId, qty: sl.qty });
  }
  out.wallet = { copper: Math.max(0, Math.round(num((s.wallet || {}).copper, 0))) };
  // equipamento: slot -> id existente
  for (const [slot, id] of Object.entries(isObj(s.equipment) ? s.equipment : {})) {
    if (itemKnown(db, id)) out.equipment[slot] = id; else warn(`equipment: item desconhecido descartado (${id})`);
  }
  // reputação
  const rep = isObj(s.reputation) ? s.reputation : {};
  const max = db.raw.factions.reputation_scale.length - 1;
  for (const f of Object.keys(def.reputation.factions)) {
    const v = (rep.factions || {})[f];
    if (v !== undefined) out.reputation.factions[f] = Number.isInteger(v) ? Math.min(max, Math.max(0, v)) : def.reputation.factions[f];
  }
  for (const d of Object.keys(def.reputation.deities)) {
    const v = (rep.deities || {})[d];
    if (isObj(v)) out.reputation.deities[d] = { favor: Math.round(num(v.favor, 0)), noticed: !!v.noticed };
  }
  // missões: estados válidos; missões novas no banco ficam com o padrão
  const q = isObj(s.quests) ? s.quests : {};
  for (const id of Object.keys(def.quests.status)) {
    const v = (q.status || {})[id];
    if (QUEST_STATES.includes(v)) out.quests.status[id] = v;
  }
  for (const k of ['objectives', 'choices', 'monsterStates', 'flags']) if (isObj(q[k])) out.quests[k] = clone(q[k]);
  for (const k of ['blessings', 'hooks', 'knowledge', 'rewardFlags', 'help']) if (Array.isArray(q[k])) out.quests[k] = clone(q[k]);
  if (isObj(q.journal)) out.quests.journal = clone(q.journal); // diário (src/questJournal.js): rastreadas, progresso por objetivo, recompensas entregues; saves antigos não têm
  Q.refreshAvailability(out.quests, db);
  // posição, derrotados, recargas e invocações (tempos reajustados)
  out.position = { x: num((s.position || {}).x, 0), y: num((s.position || {}).y, 0) };
  out.defeated = (Array.isArray(s.defeated) ? s.defeated : []).filter((id) => db.maps.monsters.has(id)).slice(-5);
  out.discovered = [...new Set((Array.isArray(s.discovered) ? s.discovered : []).filter((x) => typeof x === 'string'))];
  for (const [id, t] of Object.entries(isObj(s.cooldowns) ? s.cooldowns : {})) if (db.maps.spells.has(id) && Number.isFinite(t)) out.cooldowns[id] = t + shift;
  for (const sm of Array.isArray(s.summons) ? s.summons : []) {
    if (!isObj(sm) || !(sm.hp > 0) || !Number.isFinite(sm.expiresAt) || !db.maps.spells.has(sm.spellId)) { warn('summons: invocação inválida descartada'); continue; }
    const r = { ...clone(sm), expiresAt: sm.expiresAt + shift, nextActionAt: num(sm.nextActionAt, sm.expiresAt) + shift };
    if (r.expiresAt > now) out.summons.push(r);
  }
  return { ok: true, state: out, warnings, version };
}

module.exports = { SCHEMA_VERSION, serialize, load, defaultState };
