'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const Inv = require('../src/inventory');

const db = loadData();
const stackable = db.raw.items.items.find((i) => i.stackable);
const plain = db.raw.items.items.find((i) => !i.stackable && i.value_copper);

test('dados carregam sem erros', () => assert.deepEqual(db.errors, []));

test('itens empilháveis enchem pilhas até o máximo e abrem novos slots', () => {
  const inv = Inv.createInventory(10000, 5);
  assert.ok(Inv.addItem(inv, stackable.id, 150, db).ok);
  assert.deepEqual(inv.slots.map((s) => s.qty), [99, 51]);
  assert.equal(Inv.getItemCount(inv, stackable.id), 150);
  assert.ok(Inv.hasItem(inv, stackable.id, 150));
  assert.ok(!Inv.hasItem(inv, stackable.id, 151));
});

test('item não empilhável ocupa um slot por unidade', () => {
  const inv = Inv.createInventory(1000, 10);
  Inv.addItem(inv, plain.id, 3, db);
  assert.equal(inv.slots.length, 3);
});

test('sem espaço: recusa e não altera nada', () => {
  const inv = Inv.createInventory(1000, 2);
  const r = Inv.addItem(inv, plain.id, 3, db);
  assert.deepEqual([r.ok, r.reason], [false, 'sem_espaco']);
  assert.equal(inv.slots.length, 0);
});

test('peso excedido: recusa; peso padrão vale quando o JSON não define', () => {
  const inv = Inv.createInventory(2, 10);
  assert.equal(Inv.addItem(inv, plain.id, 3, db).reason, 'peso_excedido');
  assert.ok(Inv.addItem(inv, plain.id, 2, db).ok);
  assert.equal(Inv.getTotalWeight(inv, db), 2 * Inv.DEFAULT_WEIGHT);
});

test('relíquia é única e não empilha', () => {
  const inv = Inv.createInventory(1000, 10);
  assert.ok(Inv.addItem(inv, 'RELIC_001', 1, db).ok);
  assert.equal(Inv.addItem(inv, 'RELIC_001', 1, db).reason, 'item_unico');
  assert.equal(Inv.addItem(Inv.createInventory(1000, 10), 'RELIC_001', 2, db).reason, 'item_unico');
});

test('moeda não entra no inventário; item inexistente e quantidade inválida', () => {
  const inv = Inv.createInventory();
  assert.equal(Inv.addItem(inv, 'ITEM_COIN_GOLD', 1, db).reason, 'moeda_vai_para_carteira');
  assert.equal(Inv.addItem(inv, 'NAO_EXISTE', 1, db).reason, 'item_inexistente');
  assert.equal(Inv.addItem(inv, plain.id, 0, db).reason, 'quantidade_invalida');
  assert.equal(Inv.addItem(inv, plain.id, 1.5, db).reason, 'quantidade_invalida');
});

test('removeItem: retira, libera slots e recusa excesso sem alterar', () => {
  const inv = Inv.createInventory(10000, 5);
  Inv.addItem(inv, stackable.id, 150, db);
  assert.equal(Inv.removeItem(inv, stackable.id, 200).reason, 'quantidade_insuficiente');
  assert.equal(Inv.getItemCount(inv, stackable.id), 150);
  assert.ok(Inv.removeItem(inv, stackable.id, 60).ok);
  assert.deepEqual(inv.slots.map((s) => s.qty), [90]);
  assert.ok(Inv.removeItem(inv, stackable.id, 90).ok);
  assert.equal(inv.slots.length, 0);
});
