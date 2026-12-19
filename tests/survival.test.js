'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const S = require('../src/survival');

const db = loadData();
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

test('estado inicial', () => {
  const s = S.createSurvival();
  assert.deepEqual([s.hp, s.stamina, s.hunger, s.thirst, s.temperature, s.oxygen, s.dead], [100, 100, 100, 100, 50, 100, false]);
});

test('fome e sede caem mais rápido com esforço', () => {
  const a = S.createSurvival(); const b = S.createSurvival();
  S.tickSurvival(a, 100, { effort: 0 }); S.tickSurvival(b, 100, { effort: 1 });
  near(a.hunger, 100 - 2); near(b.hunger, 100 - 4);
  near(a.thirst, 100 - 3); near(b.thirst, 100 - 6);
});

test('resultado não depende de como o tempo é fatiado', () => {
  const a = S.createSurvival(); const b = S.createSurvival();
  S.tickSurvival(a, 60, { effort: 0.5, climate: 'cold' });
  for (let i = 0; i < 120; i++) S.tickSurvival(b, 0.5, { effort: 0.5, climate: 'cold' });
  for (const k of ['hp', 'mana', 'stamina', 'hunger', 'thirst', 'temperature', 'oxygen']) near(a[k], b[k], 1e-6);
});

test('temperatura caminha para o clima e a fogueira a normaliza', () => {
  const s = S.createSurvival();
  S.tickSurvival(s, 50, { climate: 'cold' });
  near(s.temperature, 40);
  S.tickSurvival(s, 1000, { climate: 'cold' });
  near(s.temperature, 20);
  S.tickSurvival(s, 1000, { climate: 'cold', warm: true });
  near(s.temperature, 50);
  S.tickSurvival(s, 1000, { climate: 'hot' });
  near(s.temperature, 80);
});

test('temperatura extrema drena HP', () => {
  const s = S.createSurvival({ maxHp: 1000 }); s.temperature = 5;
  S.tickSurvival(s, 10, { climate: 'cold' });
  assert.ok(S.getPenalties(s).hypothermia);
  near(s.hp, 1000 - 10 * (0.5 - 0.1)); // drenagem menos a regeneração normal
});

test('oxigênio: cai debaixo d\'água, afoga em 0 e recupera fora', () => {
  const s = S.createSurvival({ maxHp: 1000 });
  S.tickSurvival(s, 50, { underwater: true });
  assert.equal(s.oxygen, 0);
  assert.ok(S.getPenalties(s).drowning);
  const before = s.hp;
  S.tickSurvival(s, 10, { underwater: true });
  assert.ok(s.hp < before - 40);
  S.tickSurvival(s, 10, { underwater: false });
  assert.equal(s.oxygen, 100);
});

test('fome ou sede zerada reduz a regeneração de stamina e HP', () => {
  const mk = (h, t) => { const s = S.createSurvival({ maxHp: 1000 }); s.hp = 500; s.stamina = 0; s.hunger = h; s.thirst = t; return s; };
  const ok = mk(100, 100), fome = mk(0, 100), ambos = mk(0, 0);
  for (const s of [ok, fome, ambos]) S.tickSurvival(s, 10, {});
  near(ok.stamina, 30); near(fome.stamina, 15); near(ambos.stamina, 7.5);
  near(ok.hp - 500, 1); near(fome.hp - 500, 0.5); near(ambos.hp - 500, 0.25);
  assert.equal(S.getPenalties(ambos).regenMultiplier, 0.25);
});

test('esforço gasta stamina e para a regeneração', () => {
  const s = S.createSurvival();
  S.tickSurvival(s, 10, { effort: 1 });
  near(s.stamina, 50);
  S.tickSurvival(s, 100, { effort: 1 });
  assert.equal(s.stamina, 0);
});

test('HP zerado marca morte e o tempo deixa de correr', () => {
  const s = S.createSurvival({ maxHp: 10 }); s.oxygen = 0;
  S.tickSurvival(s, 5, { underwater: true });
  assert.equal(s.dead, true);
  const h = s.hunger;
  S.tickSurvival(s, 100, {});
  assert.equal(s.hunger, h);
  assert.equal(S.consumeFoodOrPotion(s, 'ITEM_POCAO_DE_VIDA_SIMPLES', db).reason, 'morto');
});

test('consumir poção, ensopado e itens sem efeito', () => {
  const s = S.createSurvival({ maxHp: 500 }); s.hp = 100; s.hunger = 10;
  const p = S.consumeFoodOrPotion(s, 'ITEM_POCAO_DE_VIDA_SIMPLES', db);
  assert.deepEqual([p.ok, s.hp, p.applied.hp], [true, 220, 120]);
  const e = S.consumeFoodOrPotion(s, 'ITEM_ENSOPADO_DE_CACA', db);
  assert.ok(e.ok); near(s.hunger, 65);
  assert.equal(s.buffs.length, 1);
  const hp0 = s.hp; S.tickSurvival(s, 10, {});
  near(s.hp - hp0, 10 * 5 + 10 * 0.1);
  S.tickSurvival(s, 600, {});
  assert.equal(s.buffs.length, 0);
  assert.equal(S.consumeFoodOrPotion(s, 'ITEM_ELIXIR_DE_VISAO_NOTURNA', db).reason, 'sem_efeito_de_sobrevivencia');
  assert.equal(S.consumeFoodOrPotion(s, 'ITEM_COIN_GOLD', db).reason, 'item_inexistente');
  assert.equal(S.consumeFoodOrPotion(s, db.raw.items.items.find((i) => !i.effect).id, db).reason, 'sem_efeito');
});

test('cura e comida não passam do máximo', () => {
  const s = S.createSurvival({ maxHp: 100 }); s.hp = 50; s.hunger = 80;
  S.consumeFoodOrPotion(s, 'ITEM_POCAO_DE_VIDA_SIMPLES', db);
  S.consumeFoodOrPotion(s, 'ITEM_ENSOPADO_DE_CACA', db);
  assert.equal(s.hp, 100); assert.equal(s.hunger, 100);
});
