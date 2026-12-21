'use strict';
// Inventário com slots, pilhas e peso. Independente de src/crafting.js (que usa { itemId: qty }).
// inv = { maxWeight, maxSlots, slots: [{ itemId, qty }] }
// Valores provisórios (docs/STATUS.md): peso padrão 1 e pilha máxima 99 quando o JSON não define.
const DEFAULT_WEIGHT = 1;
const DEFAULT_MAX_STACK = 99;

function createInventory(maxWeight = 100, maxSlots = 30) {
  return { maxWeight, maxSlots, slots: [] };
}

function lookup(db, itemId) {
  const m = db.maps;
  return (m.items && m.items.get(itemId)) || (m.relics && m.relics.get(itemId)) || null;
}

const isCurrency = (db, id) => !!(db.maps.currencies && db.maps.currencies.has(id));
const isUnique = (def) => !!(def && def.unique_per_server);
const isStackable = (def) => !!(def && def.stackable) && !isUnique(def);
const weightOf = (def) => (def && Number.isFinite(def.weight) && def.weight >= 0 ? def.weight : DEFAULT_WEIGHT);
const maxStackOf = (def) => (isStackable(def) ? (Number.isInteger(def.max_stack) && def.max_stack > 0 ? def.max_stack : DEFAULT_MAX_STACK) : 1);

function getItemCount(inv, itemId) {
  return inv.slots.reduce((n, s) => (s.itemId === itemId ? n + s.qty : n), 0);
}
const hasItem = (inv, itemId, qty = 1) => getItemCount(inv, itemId) >= qty;

function getTotalWeight(inv, db) {
  return inv.slots.reduce((w, s) => w + weightOf(lookup(db, s.itemId)) * s.qty, 0);
}

// Quantos slots novos seriam necessários para guardar qty (sem alterar nada).
function slotsNeeded(inv, itemId, qty, max) {
  const room = inv.slots.filter((s) => s.itemId === itemId).reduce((n, s) => n + (max - s.qty), 0);
  const rest = Math.max(0, qty - room);
  return Math.ceil(rest / max);
}

// Tudo ou nada: se não couber (peso/slots), nada é alterado.
function addItem(inv, itemId, qty, db) {
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (isCurrency(db, itemId)) return { ok: false, reason: 'moeda_vai_para_carteira' };
  const def = lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  if (isUnique(def) && (qty > 1 || getItemCount(inv, itemId) > 0)) return { ok: false, reason: 'item_unico' };
  if (getTotalWeight(inv, db) + weightOf(def) * qty > inv.maxWeight) return { ok: false, reason: 'peso_excedido' };
  const max = maxStackOf(def);
  if (inv.slots.length + slotsNeeded(inv, itemId, qty, max) > inv.maxSlots) return { ok: false, reason: 'sem_espaco' };
  let rest = qty;
  for (const s of inv.slots) {
    if (rest === 0) break;
    if (s.itemId === itemId && s.qty < max) { const n = Math.min(rest, max - s.qty); s.qty += n; rest -= n; }
  }
  while (rest > 0) { const n = Math.min(rest, max); inv.slots.push({ itemId, qty: n }); rest -= n; }
  return { ok: true, added: qty };
}

// Tudo ou nada. Retira das pilhas mais vazias primeiro (últimas do array).
function removeItem(inv, itemId, qty) {
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (getItemCount(inv, itemId) < qty) return { ok: false, reason: 'quantidade_insuficiente' };
  let rest = qty;
  for (let i = inv.slots.length - 1; i >= 0 && rest > 0; i--) {
    const s = inv.slots[i];
    if (s.itemId !== itemId) continue;
    const n = Math.min(rest, s.qty);
    s.qty -= n; rest -= n;
    if (s.qty === 0) inv.slots.splice(i, 1);
  }
  return { ok: true, removed: qty };
}

module.exports = {
  DEFAULT_WEIGHT, DEFAULT_MAX_STACK,
  createInventory, addItem, removeItem, hasItem, getTotalWeight, getItemCount, lookup,
};
