'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/progression');

test('faixas cobrem 1..10000 sem buracos nem sobreposição', () => {
  for (let l = 1; l <= 10000; l++) assert.ok(P.getLevelTier(l), `nível ${l}`);
  assert.equal(P.getLevelTier(0), null);
  assert.equal(P.getLevelTier(10001), null);
  assert.equal(P.getLevelTier(1.5), null);
  const names = [[1, 'Iniciante'], [10, 'Iniciante'], [11, 'Aprendiz'], [35, 'Experiente'], [36, 'Veterano'], [51, 'Especialista'], [66, 'Mestre'], [81, 'Lendário'], [95, 'Lendário'], [96, 'Mítico'], [100, 'Mítico'], [101, 'Ascendente'], [500, 'Ascendente'], [501, 'Celestial'], [2001, 'Primordial'], [5001, 'Arquimago'], [10000, 'Arquimago']];
  for (const [l, n] of names) assert.equal(P.getLevelTier(l).name, n, `nível ${l}`);
});

test('10 atributos primários, todos começam em 5', () => {
  const c = P.createProgression();
  assert.equal(P.ATTRIBUTES.length, 10);
  assert.deepEqual(Object.keys(c.attributes).sort(), [...P.ATTRIBUTES].sort());
  assert.ok(Object.values(c.attributes).every((v) => v === 5));
});

test('addXp: sobe de nível, guarda o resto e dá pontos', () => {
  const c = P.createProgression();
  assert.equal(P.addXp(c, 99).levelsGained, 0);
  const r = P.addXp(c, 1);
  assert.deepEqual([r.levelsGained, c.level, c.xp, c.attributePoints], [1, 2, 0, 3]);
  const r2 = P.addXp(c, 200 + 300 + 50);
  assert.deepEqual([r2.levelsGained, c.level, c.xp, c.attributePoints], [2, 4, 50, 9]);
});

test('addXp: nível máximo é 10000 e o XP não acumula', () => {
  const c = P.createProgression();
  const r = P.addXp(c, 1e10); // soma de 100 x nível até 9999 = ~5e9
  assert.deepEqual([c.level, r.capped, c.xp, c.attributePoints], [10000, true, 0, 9999 * P.POINTS_PER_LEVEL]);
  assert.equal(P.addXp(c, 50).levelsGained, 0);
  assert.equal(c.level, 10000);
});

test('monsterXp: reduzido, escala por raridade e diferença de nível', () => {
  assert.equal(P.monsterXp(3, 'comum', 3), 3);
  assert.equal(P.monsterXp(40, 'raro', 40), 100);
  assert.equal(P.monsterXp(40, 'raro', 30), 150); // monstro mais forte: +10% por nível, máx. 150%
  assert.equal(P.monsterXp(3, 'comum', 50), 1); // herói muito acima: mínimo 5%, nunca 0
  assert.equal(P.monsterXp(98, 'chefe_final', 98), 2450);
  assert.equal(P.monsterXp(50, 'desconhecida', 55), 50);
  // a XP necessária (100 x nível) exige ~100 monstros comuns do mesmo nível por nível
  assert.equal(P.xpForNextLevel(50) / P.monsterXp(50, 'comum', 50), 100);
});

test('addXp recusa quantidade inválida', () => {
  const c = P.createProgression();
  for (const bad of [0, -5, NaN, Infinity]) assert.equal(P.addXp(c, bad).reason, 'quantidade_invalida');
  assert.equal(c.xp, 0);
});

test('allocateAttributePoint: gasta pontos e valida', () => {
  const c = P.createProgression();
  assert.equal(P.allocateAttributePoint(c, 'luck').reason, 'pontos_insuficientes');
  P.addXp(c, 100);
  assert.equal(P.allocateAttributePoint(c, 'charisma').reason, 'atributo_invalido');
  assert.equal(P.allocateAttributePoint(c, 'luck', 0).reason, 'quantidade_invalida');
  assert.equal(P.allocateAttributePoint(c, 'luck', 4).reason, 'pontos_insuficientes');
  const r = P.allocateAttributePoint(c, 'strength', 2);
  assert.deepEqual([r.ok, r.value, r.pointsLeft, c.attributes.strength, c.attributePoints], [true, 7, 1, 7, 1]);
});
