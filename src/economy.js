'use strict';
// Economia: tudo em Cobre (100 C = 1 P, 10.000 C = 1 O). wallet = { copper }.
// Valores provisórios (docs/STATUS.md): NPC vende por value_copper e compra por 50% dele.
const Inv = require('./inventory');

const COPPER_PER_SILVER = 100;
const COPPER_PER_GOLD = 10000;
const SELL_RATIO = 0.5;
const DEFAULT_AUCTION_TAX = 0.05;
const DEFAULT_MERCHANT_TAX = 0.02;

function toCopper({ gold = 0, silver = 0, copper = 0 } = {}) {
  return gold * COPPER_PER_GOLD + silver * COPPER_PER_SILVER + copper;
}

function formatCurrency(copper) {
  const c = Math.max(0, Math.floor(copper));
  const g = Math.floor(c / COPPER_PER_GOLD);
  const s = Math.floor((c % COPPER_PER_GOLD) / COPPER_PER_SILVER);
  const r = c % COPPER_PER_SILVER;
  const parts = [];
  if (g) parts.push(`${g} O`);
  if (s) parts.push(`${s} P`);
  if (r || parts.length === 0) parts.push(`${r} C`);
  return parts.join(' ');
}

const buyPrice = (def) => (def && Number.isFinite(def.value_copper) && def.value_copper > 0 ? def.value_copper : null);
const sellPrice = (def) => { const p = buyPrice(def); return p === null ? null : Math.max(1, Math.floor(p * SELL_RATIO)); };

// merchantRep é aceito para compatibilidade com a API; ainda não altera preços (sem regra na lore).
function buyFromNpc(wallet, inv, itemId, qty, db, merchantRep) { // eslint-disable-line no-unused-vars
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (db.maps.currencies && db.maps.currencies.has(itemId)) return { ok: false, reason: 'item_nao_negociavel' };
  const def = Inv.lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  const unit = buyPrice(def);
  if (unit === null) return { ok: false, reason: 'item_nao_negociavel' };
  const total = unit * qty;
  if (wallet.copper < total) return { ok: false, reason: 'saldo_insuficiente' };
  const r = Inv.addItem(inv, itemId, qty, db);
  if (!r.ok) return r;
  wallet.copper -= total;
  return { ok: true, spent: total };
}

function sellToNpc(wallet, inv, itemId, qty, db, merchantRep) { // eslint-disable-line no-unused-vars
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (db.maps.currencies && db.maps.currencies.has(itemId)) return { ok: false, reason: 'item_nao_negociavel' };
  const def = Inv.lookup(db, itemId);
  if (!def) return { ok: false, reason: 'item_inexistente' };
  const unit = sellPrice(def);
  if (unit === null) return { ok: false, reason: 'item_nao_negociavel' };
  const r = Inv.removeItem(inv, itemId, qty);
  if (!r.ok) return r;
  wallet.copper += unit * qty;
  return { ok: true, earned: unit * qty };
}

// Taxa de leilão: 5%, ou 2% com reputação 'honrado' ou melhor na Guilda dos Mercadores. Arredonda para cima.
function calculateAuctionTax(amountCopper, merchantRep, db) {
  const scale = db && db.raw.factions.reputation_scale;
  const svc = db && db.raw.recipes.services.find((s) => s.id === 'SERVICE_AUCTION_TAX');
  const base = svc ? svc.percent : DEFAULT_AUCTION_TAX;
  const reduced = svc ? svc.percent_with_merchants : DEFAULT_MERCHANT_TAX;
  const order = scale || ['inimigo_publico', 'desconhecido', 'visitante', 'conhecido', 'respeitado', 'honrado', 'heroi'];
  const honored = order.indexOf('honrado');
  const rate = order.indexOf(merchantRep) >= honored && order.indexOf(merchantRep) !== -1 ? reduced : base;
  return Math.ceil(Math.max(0, amountCopper) * rate);
}

module.exports = {
  COPPER_PER_SILVER, COPPER_PER_GOLD, SELL_RATIO,
  toCopper, formatCurrency, buyPrice, sellPrice, buyFromNpc, sellToNpc, calculateAuctionTax,
};
