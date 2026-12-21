'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const Inv = require('../src/inventory');
const Eco = require('../src/economy');

const db = loadData();
const item = db.raw.items.items.find((i) => i.stackable && i.value_copper >= 2);

test('conversão de moedas', () => {
  assert.equal(Eco.toCopper({ gold: 1, silver: 2, copper: 3 }), 10203);
  assert.equal(Eco.toCopper({ silver: 1 }), 100);
  assert.equal(Eco.formatCurrency(10203), '1 O 2 P 3 C');
  assert.equal(Eco.formatCurrency(10000), '1 O');
  assert.equal(Eco.formatCurrency(0), '0 C');
  assert.equal(Eco.formatCurrency(150), '1 P 50 C');
});

test('compra: debita saldo e entrega o item', () => {
  const w = { copper: 1000 }; const inv = Inv.createInventory(1000, 10);
  const r = Eco.buyFromNpc(w, inv, item.id, 3, db, 'visitante');
  assert.equal(r.ok, true);
  assert.equal(w.copper, 1000 - item.value_copper * 3);
  assert.equal(Inv.getItemCount(inv, item.id), 3);
});

test('compra recusada: sem saldo, sem espaço ou sem peso, sem alterar carteira nem inventário', () => {
  const inv = Inv.createInventory(1000, 10);
  const poor = { copper: item.value_copper * 2 - 1 };
  assert.equal(Eco.buyFromNpc(poor, inv, item.id, 2, db).reason, 'saldo_insuficiente');
  assert.equal(poor.copper, item.value_copper * 2 - 1);
  const rich = { copper: 1e6 };
  assert.equal(Eco.buyFromNpc(rich, Inv.createInventory(1000, 0), item.id, 1, db).reason, 'sem_espaco');
  assert.equal(Eco.buyFromNpc(rich, Inv.createInventory(0, 10), item.id, 1, db).reason, 'peso_excedido');
  assert.equal(rich.copper, 1e6);
});

test('venda: paga 50% do valor; não vende o que não possui', () => {
  const w = { copper: 0 }; const inv = Inv.createInventory(1000, 10);
  assert.equal(Eco.sellToNpc(w, inv, item.id, 1, db).reason, 'quantidade_insuficiente');
  Inv.addItem(inv, item.id, 4, db);
  const r = Eco.sellToNpc(w, inv, item.id, 4, db);
  assert.equal(r.ok, true);
  assert.equal(w.copper, Math.max(1, Math.floor(item.value_copper * 0.5)) * 4);
  assert.equal(Inv.getItemCount(inv, item.id), 0);
});

test('relíquia e moeda não são negociáveis', () => {
  const w = { copper: 1e9 }; const inv = Inv.createInventory(1000, 10);
  assert.equal(Eco.buyFromNpc(w, inv, 'RELIC_001', 1, db).reason, 'item_nao_negociavel');
  assert.equal(Eco.buyFromNpc(w, inv, 'ITEM_COIN_GOLD', 1, db).reason, 'item_nao_negociavel');
});

test('taxa de leilão: 5% padrão, 2% com honrado ou herói (lida do JSON)', () => {
  assert.equal(Eco.calculateAuctionTax(1000, 'visitante', db), 50);
  assert.equal(Eco.calculateAuctionTax(1000, 'respeitado', db), 50);
  assert.equal(Eco.calculateAuctionTax(1000, 'honrado', db), 20);
  assert.equal(Eco.calculateAuctionTax(1000, 'heroi', db), 20);
  assert.equal(Eco.calculateAuctionTax(1000, undefined, db), 50);
  assert.equal(Eco.calculateAuctionTax(1000, 'honrado'), 20);
  assert.equal(Eco.calculateAuctionTax(10, 'visitante', db), 1);
  assert.equal(Eco.calculateAuctionTax(0, 'honrado', db), 0);
});
