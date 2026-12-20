'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createPgStore } = require('../server/pgStore');

// Testes de Postgres rodam só com TEST_DATABASE_URL (CI e dev local). Sem ela, são pulados.
const URL = process.env.TEST_DATABASE_URL;
const skip = URL ? false : 'defina TEST_DATABASE_URL para testar o Postgres';

async function fresh() {
  const s = createPgStore({ url: URL });
  await s.init();
  await s.wipe();
  return s;
}

test('boot com URL inválida falha cedo, sem subir servidor vazio', async () => {
  const s = createPgStore({ url: 'postgres://127.0.0.1:1/naoexiste' });
  await assert.rejects(s.init());
  await s.close();
});

test('jogador sobrevive a reinício do store', { skip }, async () => {
  const s = await fresh();
  await s.insertPlayer('p1', { name: 'Persistente', tokenHash: 'h1', progression: { level: 3 } });
  await s.close();
  const again = createPgStore({ url: URL });
  await again.init();
  const rec = again.load().players.p1;
  assert.strictEqual(rec.name, 'Persistente');
  assert.strictEqual(rec.tokenHash, 'h1');
  assert.strictEqual(rec.progression.level, 3);
  await again.close();
});

test('nome duplicado sem diferença de caixa: só um vence em corrida', { skip }, async () => {
  const s = await fresh();
  const results = await Promise.allSettled([
    s.insertPlayer('a1', { name: 'Kael', tokenHash: 'x' }),
    s.insertPlayer('a2', { name: 'kael', tokenHash: 'y' }),
  ]);
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  const taken = results.filter((r) => r.status === 'rejected' && r.reason.code === 'NAME_TAKEN').length;
  assert.strictEqual(ok, 1);
  assert.strictEqual(taken, 1);
  await s.close();
});

test('relíquia 1/1: duas reivindicações simultâneas, uma vence', { skip }, async () => {
  const s = await fresh();
  await s.insertPlayer('p1', { name: 'Alfa', tokenHash: 'x' });
  await s.insertPlayer('p2', { name: 'Beta', tokenHash: 'y' });
  const res = await Promise.all([s.claimRelic('RELIC_001', 'p1'), s.claimRelic('RELIC_001', 'p2')]);
  assert.strictEqual(res.filter(Boolean).length, 1);
  const owner = s.load().relic_owners.RELIC_001;
  assert.ok(owner === 'p1' || owner === 'p2');
  await s.close();
});

test('relíquia liberada volta a ficar disponível; dono antigo não libera a de outro', { skip }, async () => {
  const s = await fresh();
  await s.insertPlayer('p1', { name: 'Alfa', tokenHash: 'x' });
  await s.insertPlayer('p2', { name: 'Beta', tokenHash: 'y' });
  assert.strictEqual(await s.claimRelic('RELIC_002', 'p1'), true);
  await s.releaseRelic('RELIC_002', 'p2'); // não é o dono: nada muda
  assert.strictEqual(s.load().relic_owners.RELIC_002, 'p1');
  await s.releaseRelic('RELIC_002', 'p1');
  assert.strictEqual(await s.claimRelic('RELIC_002', 'p2'), true);
  await s.close();
});
