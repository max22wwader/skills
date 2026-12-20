'use strict';
// Reinício completo com relíquia via HTTP, contra Postgres real. Pulado sem TEST_DATABASE_URL.
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const { createServer } = require('../server/index');
const { createPgStore } = require('../server/pgStore');

const URL = process.env.TEST_DATABASE_URL;
const skip = URL ? false : 'defina TEST_DATABASE_URL para testar o Postgres';
const data = loadData();

async function start(store) {
  const server = createServer({ data, store });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, { token, body } = {}) => {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}

test('relíquia sobrevive a reinício do servidor contra Postgres', { skip }, async () => {
  let store = createPgStore({ url: URL });
  await store.init();
  await store.wipe();
  let srv = await start(store);
  const a = (await srv.call('POST', '/players', { body: { name: 'Reinicio A' } })).body;
  const b = (await srv.call('POST', '/players', { body: { name: 'Reinicio B' } })).body;
  // Prepara as duas contas com a missão-fonte ativa e atributos suficientes (estado direto no banco).
  for (const pl of [a, b]) {
    const rec = store.load().players[pl.id];
    rec.quests.status.QUEST_008 = 'active';
    rec.quests.objectives.QUEST_008 = [false, false];
    Object.assign(rec.progression.attributes, { strength: 30, wisdom: 20 });
    await store.savePlayer(pl.id);
    await srv.call('POST', `/players/${pl.id}/quests/QUEST_008/objective`, { token: pl.token, body: { index: 0 } });
  }
  const done = await srv.call('POST', `/players/${a.id}/quests/QUEST_008/objective`, { token: a.token, body: { index: 1 } });
  assert.deepStrictEqual(done.body.relics, [{ granted: true, relicId: 'RELIC_001' }]);
  await srv.close();
  await store.close();

  // Reinício: novo pool, novo cache, novo servidor.
  store = createPgStore({ url: URL });
  await store.init();
  srv = await start(store);
  try {
    const state = await srv.call('GET', `/players/${a.id}`, { token: a.token });
    assert.strictEqual(state.status, 200);
    assert.match(JSON.stringify(state.body.inventory), /RELIC_001/, 'item da relíquia persistiu');
    assert.strictEqual(store.load().relic_owners.RELIC_001, a.id, 'trava 1/1 persistiu');
    // Depois do reinício a trava continua valendo para outro jogador.
    const late = await srv.call('POST', `/players/${b.id}/quests/QUEST_008/objective`, { token: b.token, body: { index: 1 } });
    assert.deepStrictEqual(late.body.relics, [{ granted: false, relicId: 'RELIC_001', reason: 'relicao_ja_possuida' }]);
  } finally {
    await srv.close();
    await store.close();
  }
});
