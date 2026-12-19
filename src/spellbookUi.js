'use strict';
// Regras puras do Grimório (sem DOM): atalhos (loadout) das magias nos slots 1-9.
// Um loadout é um array de 9 posições: id da magia ou null. Todas as operações devolvem um NOVO loadout.
// Regras: só magia destravada pode ser equipada; a mesma magia nunca ocupa dois slots (equipar em outro slot MOVE; se o destino
// estava ocupado, as duas trocam de lugar); magia recém-destravada entra no primeiro slot livre sem sobrescrever a escolha do jogador.
// Serialização: uma única linha "HOT:SPELL_001,-,SPELL_006,..." (9 campos; "-" = vazio) guardada em `discovered` do save (src/save.js só guarda strings).
const SLOTS = 9;
const PREFIX = 'HOT:';

const empty = () => new Array(SLOTS).fill(null);
const slotOf = (loadout, id) => loadout.indexOf(id);

// Padrão (jogo novo ou save antigo sem loadout): as primeiras magias destravadas na ordem em que foram destravadas.
function createLoadout(unlockedIds) {
  const out = empty();
  (unlockedIds || []).slice(0, SLOTS).forEach((id, i) => { out[i] = id; });
  return out;
}

// Remove ids não destravados e duplicatas; garante tamanho 9.
function sanitize(loadout, unlockedIds) {
  const ok = new Set(unlockedIds || []), seen = new Set(), out = empty();
  for (let i = 0; i < SLOTS; i++) {
    const id = loadout && loadout[i];
    if (id && ok.has(id) && !seen.has(id)) { seen.add(id); out[i] = id; }
  }
  return out;
}

function equip(loadout, unlockedIds, id, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return { ok: false, reason: 'slot_invalido', loadout };
  if (!(unlockedIds || []).includes(id)) return { ok: false, reason: 'bloqueada', loadout };
  const cur = loadout.indexOf(id);
  if (cur === slot) return { ok: true, noop: true, loadout, slot };
  const out = loadout.slice(), displaced = out[slot];
  if (cur >= 0) out[cur] = displaced; // mover: o ocupante do destino (se houver) vai para o slot de origem
  out[slot] = id;
  return { ok: true, loadout: out, slot, from: cur >= 0 ? cur : null, displaced: cur >= 0 ? null : displaced || null };
}

function clear(loadout, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS || !loadout[slot]) return { ok: false, reason: 'slot_vazio', loadout };
  const out = loadout.slice(); const id = out[slot]; out[slot] = null;
  return { ok: true, loadout: out, removed: id };
}

// Coloca magias recém-destravadas nos primeiros slots livres (em ordem); as que não couberem ficam só no Grimório.
function autoPlace(loadout, freshIds) {
  const out = loadout.slice(), placed = [];
  for (const id of freshIds || []) {
    if (out.includes(id)) continue;
    const i = out.indexOf(null);
    if (i < 0) break;
    out[i] = id; placed.push({ id, slot: i });
  }
  return { loadout: out, placed };
}

const serialize = (loadout) => PREFIX + loadout.slice(0, SLOTS).map((id) => id || '-').join(',');

// Procura a linha HOT: em `lines`; devolve o loadout sanitizado, ou null se não houver (save antigo => chamador usa o padrão).
function restore(lines, unlockedIds) {
  const ln = (lines || []).find((x) => typeof x === 'string' && x.startsWith(PREFIX));
  if (!ln) return null;
  const parts = ln.slice(PREFIX.length).split(',').slice(0, SLOTS);
  return sanitize(parts.map((p) => (p && p !== '-' ? p : null)), unlockedIds);
}

// Elementos presentes (na ordem de `elementOrder`, se dada), para as abas do Grimório.
function schools(spells, elementOrder) {
  const set = new Set(spells.map((s) => s.school));
  const order = (elementOrder || []).filter((e) => set.has(e));
  for (const e of set) if (!order.includes(e)) order.push(e);
  return order;
}
// Evolução PROVISÓRIA: os dados não ligam magias entre si; usa-se a magia do mesmo elemento no próximo grau acima.
function nextInSchool(spells, sp) {
  const up = spells.filter((s) => s.school === sp.school && s.grade > sp.grade).sort((a, b) => a.grade - b.grade || (a.id < b.id ? -1 : 1));
  return up[0] || null;
}

module.exports = { SLOTS, PREFIX, createLoadout, sanitize, equip, clear, autoPlace, serialize, restore, slotOf, schools, nextInSchool };
