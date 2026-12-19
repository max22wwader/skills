'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const R = require('../src/reputation');

const db = loadData();

test('estado inicial: todas as 8 facções em desconhecido, 5 divindades neutras', () => {
  const rep = R.createReputationState(db);
  assert.equal(Object.keys(rep.factions).length, 8);
  assert.equal(Object.keys(rep.deities).length, 5);
  assert.ok(Object.keys(rep.factions).every((f) => R.getLevel(rep, f, db) === 'desconhecido'));
  assert.ok(Object.keys(rep.deities).every((d) => R.deityState(rep, d) === 'neutro'));
});

test('changeReputation: up/down, delta numérico e limites da escala de 7 níveis', () => {
  const rep = R.createReputationState(db);
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 'up', db).level, 'visitante');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 3, db).level, 'honrado');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 99, db).level, 'heroi');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 'up', db).level, 'heroi');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', -99, db).level, 'inimigo_publico');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 'down', db).level, 'inimigo_publico');
});

test('changeReputation recusa facção e direção inválidas sem alterar', () => {
  const rep = R.createReputationState(db);
  assert.equal(R.changeReputation(rep, 'FACTION_X', 'up', db).reason, 'faccao_inexistente');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 'sideways', db).reason, 'direcao_invalida');
  assert.equal(R.changeReputation(rep, 'FACTION_FORGE', 1.5, db).reason, 'direcao_invalida');
  assert.equal(R.getLevel(rep, 'FACTION_FORGE', db), 'desconhecido');
});

test('favor divino: up/down, marcas notices/attention e vocabulário de equipment.js', () => {
  const rep = R.createReputationState(db);
  R.changeDeityFavor(rep, 'DEITY_SOLARA', 'down');
  assert.equal(R.deityState(rep, 'DEITY_SOLARA'), 'hostil');
  assert.equal(R.toDeityReputation(rep).DEITY_SOLARA, 'hostil');
  R.changeDeityFavor(rep, 'DEITY_YSMARA', 'up');
  assert.equal(R.deityState(rep, 'DEITY_YSMARA'), 'favorecido');
  const m = R.changeDeityFavor(rep, 'DEITY_MALAKOR', 'notices');
  assert.deepEqual([m.favor, m.noticed], [0, true]);
  assert.equal(R.changeDeityFavor(rep, 'DEITY_X', 'up').reason, 'divindade_inexistente');
  assert.equal(R.changeDeityFavor(rep, 'DEITY_SOLARA', 'xx').reason, 'direcao_invalida');
});

test('canAccessBenefit: respeita min_reputation (texto, recipe_id e índice)', () => {
  const rep = R.createReputationState(db);
  const tax = 'Taxa de mercado reduzida de 5% para 2%';
  assert.deepEqual(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', 'Acesso a leilões', db).reason, 'reputacao_insuficiente');
  R.changeReputation(rep, 'FACTION_MERCHANTS', 'up', db); // visitante
  assert.equal(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', 'Acesso a leilões', db).ok, true);
  assert.equal(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', tax, db).required, 'honrado');
  R.changeReputation(rep, 'FACTION_MERCHANTS', 4, db); // heroi (limita)
  assert.equal(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', tax, db).ok, true);
  assert.equal(R.canAccessBenefit(rep, 'FACTION_FORGE', 'RECIPE_003', db).reason, 'reputacao_insuficiente');
  assert.equal(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', 3, db).ok, true);
  assert.equal(R.canAccessBenefit(rep, 'FACTION_MERCHANTS', 'nada', db).reason, 'beneficio_inexistente');
  assert.equal(R.canAccessBenefit(rep, 'FACTION_X', 'x', db).reason, 'faccao_inexistente');
});

test('integra com a economia: nível da Guilda define a taxa de leilão', () => {
  const Eco = require('../src/economy');
  const rep = R.createReputationState(db);
  assert.equal(Eco.calculateAuctionTax(1000, R.getLevel(rep, 'FACTION_MERCHANTS', db), db), 50);
  R.changeReputation(rep, 'FACTION_MERCHANTS', 4, db);
  assert.equal(Eco.calculateAuctionTax(1000, R.getLevel(rep, 'FACTION_MERCHANTS', db), db), 20);
});
