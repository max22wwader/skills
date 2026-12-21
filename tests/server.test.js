'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadData } = require('../src/dataLoader');
const Inv = require('../src/inventory');
const { createServer } = require('../server/index');
const { createStore } = require('../server/store');
const G = require('../server/game');

const data = loadData();

// Relógio controlável: o teste avança o tempo do servidor explicitamente.
async function harness() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-srv-'));
  const file = path.join(dir, 'db.json');
  const clock = { t: 100000 };
  const store = createStore(file);
  await store.init();
  const server = createServer({ data, store, dataFile: file, clock: () => clock.t });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (method, url, { token, body } = {}) => {
      const headers = { 'content-type': 'application/json' };
      if (token) headers.authorization = `Bearer ${token}`;
      const r = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: r.status, body: await r.json() };
    };
    resolve({ call, clock, store, file, close: () => new Promise((r) => server.close(r)), dir });
  }));
}

async function newPlayer(h, name) {
  const r = await h.call('POST', '/players', { body: { name } });
  assert.strictEqual(r.status, 201);
  return { id: r.body.id, token: r.body.token };
}

test('criação: nome válido, duplicado e inválido', async () => {
  const h = await harness();
  try {
    await newPlayer(h, 'Kael');
    assert.strictEqual((await h.call('POST', '/players', { body: { name: 'kael' } })).body.reason, 'nome_em_uso');
    assert.strictEqual((await h.call('POST', '/players', { body: { name: 'a' } })).body.reason, 'nome_invalido');
    assert.strictEqual((await h.call('POST', '/players', { body: { name: '<script>' } })).body.reason, 'nome_invalido');
  } finally { await h.close(); }
});

test('autenticação: sem token ou com token errado não acessa o jogador', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Varnen');
    assert.strictEqual((await h.call('GET', `/players/${p.id}`)).status, 401);
    assert.strictEqual((await h.call('GET', `/players/${p.id}`, { token: 'x' })).status, 401);
    const ok = await h.call('GET', `/players/${p.id}`, { token: p.token });
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.name, 'Varnen');
    assert.ok(!JSON.stringify(h.store.load()).includes(p.token), 'token não fica salvo em claro');
  } finally { await h.close(); }
});

test('movimento: velocidade acima da corrida é recusada', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Rapido');
    const far = await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 50, y: 0 } });
    assert.strictEqual(far.body.reason, 'movimento_rapido_demais');
    h.clock.t += 1000; // 1 s: no máximo ~6 m com folga
    assert.strictEqual((await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 50, y: 0 } })).body.reason, 'movimento_rapido_demais');
    h.clock.t += 15000; // 16 s no total: ~90 m permitidos
    assert.strictEqual((await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 50, y: 0 } })).status, 200);
    assert.strictEqual((await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 'a', y: 0 } })).body.reason, 'coordenada_invalida');
  } finally { await h.close(); }
});

test('ataque: alcance, recarga real e alvo de outro jogador', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Caçador');
    const other = await newPlayer(h, 'Outro');
    const monsterId = data.raw.monsters.monsters[0].id;
    const enc = await h.call('POST', `/players/${p.id}/encounter`, { token: p.token, body: { monsterId } });
    assert.strictEqual(enc.status, 200);
    const iid = enc.body.monster.instanceId;
    // monstro nasce a 3 m: fora do alcance corporal
    const far = await h.call('POST', `/players/${p.id}/attack`, { token: p.token, body: { instanceId: iid } });
    assert.strictEqual(far.body.reason, 'fora_de_alcance');
    // alvo de outro jogador não é acessível
    const steal = await h.call('POST', `/players/${other.id}/attack`, { token: other.token, body: { instanceId: iid } });
    assert.strictEqual(steal.body.reason, 'alvo_inexistente');
    // aproxima e ataca
    h.clock.t += 1000;
    await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 2.5, y: 0 } });
    const hit = await h.call('POST', `/players/${p.id}/attack`, { token: p.token, body: { instanceId: iid } });
    assert.strictEqual(hit.status, 200);
    assert.ok(hit.body.damage > 0);
    // recarga: segundo ataque no mesmo instante é recusado
    const again = await h.call('POST', `/players/${p.id}/attack`, { token: p.token, body: { instanceId: iid } });
    if (again.status === 200) {
      // o monstro pode ter morrido no primeiro golpe; nesse caso não há o que recarregar
      assert.ok(hit.body.killed);
    } else {
      assert.strictEqual(again.body.reason, 'em_recarga');
      h.clock.t += G.ATTACK_COOLDOWN_MS;
      assert.notStrictEqual((await h.call('POST', `/players/${p.id}/attack`, { token: p.token, body: { instanceId: iid } })).body.reason, 'em_recarga');
    }
  } finally { await h.close(); }
});

test('encontros: limite por jogador e monstro inexistente', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Muitos');
    const monsterId = data.raw.monsters.monsters[0].id;
    assert.strictEqual((await h.call('POST', `/players/${p.id}/encounter`, { token: p.token, body: { monsterId: 'NAO_EXISTE' } })).body.reason, 'monstro_inexistente');
    for (let i = 0; i < G.MAX_ACTIVE_MONSTERS; i++) {
      assert.strictEqual((await h.call('POST', `/players/${p.id}/encounter`, { token: p.token, body: { monsterId } })).status, 200);
    }
    assert.strictEqual((await h.call('POST', `/players/${p.id}/encounter`, { token: p.token, body: { monsterId } })).body.reason, 'encontros_demais');
  } finally { await h.close(); }
});

test('magia: inexistente e efeitos não suportados são recusados', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Mago');
    const summon = data.raw.spells.spells.find((s) => (s.effects || []).some((e) => e.type === 'summon'));
    assert.ok(summon, 'há magia de invocação nos dados');
    const r1 = await h.call('POST', `/players/${p.id}/cast`, { token: p.token, body: { spellId: 'NAO_EXISTE', instanceId: 'x' } });
    assert.strictEqual(r1.body.reason, 'magia_inexistente');
    const r2 = await h.call('POST', `/players/${p.id}/cast`, { token: p.token, body: { spellId: summon.id, instanceId: 'x' } });
    assert.strictEqual(r2.body.reason, 'magia_nao_suportada_no_servidor');
  } finally { await h.close(); }
});

test('posse: equipar e vender exigem o item no inventário do próprio jogador', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Dono');
    const sword = data.raw.items.items.find((i) => i.slot === 'main_hand' && !i.unique_per_server);
    assert.ok(sword, 'há arma de mão principal nos dados');
    assert.strictEqual((await h.call('POST', `/players/${p.id}/equip`, { token: p.token, body: { itemId: sword.id } })).body.reason, 'item_nao_possuido');
    assert.strictEqual((await h.call('POST', `/players/${p.id}/sell`, { token: p.token, body: { itemId: sword.id, qty: 1 } })).body.reason, 'item_nao_possuido');
    // dá o item direto no banco (simula loot já validado)
    const db = h.store.load();
    Inv.addItem(db.players[p.id].inventory, sword.id, 1, data);
    h.store.save();
    assert.strictEqual((await h.call('POST', `/players/${p.id}/equip`, { token: p.token, body: { itemId: sword.id } })).status, 200);
    // equipado não pode ser vendido
    assert.strictEqual((await h.call('POST', `/players/${p.id}/sell`, { token: p.token, body: { itemId: sword.id, qty: 1 } })).body.reason, 'item_equipado_ou_insuficiente');
    assert.strictEqual((await h.call('POST', `/players/${p.id}/sell`, { token: p.token, body: { itemId: sword.id, qty: 0 } })).body.reason, 'quantidade_invalida');
  } finally { await h.close(); }
});



test('persistência: estado sobrevive a reinício e JSON corrompido para o servidor', async () => {
  const h = await harness();
  const p = await newPlayer(h, 'Persistente');
  await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 0, y: 0 } });
  await h.close();
  const again = createStore(h.file);
  await again.init();
  const reloaded = again.load();
  assert.ok(reloaded.players[p.id], 'jogador salvo em disco');
  assert.strictEqual(reloaded.players[p.id].name, 'Persistente');
  fs.writeFileSync(h.file, '{ quebrado');
  await assert.rejects(createStore(h.file).init(), /Banco inválido/);
  assert.strictEqual(fs.readFileSync(h.file, 'utf8'), '{ quebrado', 'arquivo corrompido não é sobrescrito');
  fs.rmSync(h.dir, { recursive: true, force: true });
});

test('package.json: start para o Render e teste do servidor na suíte', () => {
  const pkg = require('../package.json');
  assert.strictEqual(pkg.scripts.start, 'node server/index.js');
  assert.match(pkg.scripts.test, /tests\/server\.test\.js/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8'), /process\.env\.PORT/);
});

test('store de arquivo recusa nome duplicado sem diferença de caixa', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-store-'));
  const store = createStore(path.join(dir, 'db.json'));
  await store.init();
  await store.insertPlayer('a1', { name: 'Kael', tokenHash: 'x' });
  await assert.rejects(store.insertPlayer('a2', { name: 'kael', tokenHash: 'y' }), { code: 'NAME_TAKEN' });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('falha de escrita vira 500, nunca sucesso falso', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Sem Disco');
    h.store.savePlayer = async () => { throw new Error('disco cheio'); };
    h.clock.t += 1000; // movimento de 1 m precisa de tempo decorrido para ser válido
    const r = await h.call('POST', `/players/${p.id}/move`, { token: p.token, body: { x: 1, y: 0 } });
    assert.strictEqual(r.status, 500);
    assert.strictEqual(r.body.reason, 'erro_interno');
  } finally { await h.close(); }
});



test('escolha do banco: sem DATABASE_URL usa arquivo; com ela usa Postgres', () => {
  const { chooseStore } = require('../server/index');
  assert.strictEqual(chooseStore({}).kind, 'file');
  assert.strictEqual(chooseStore({ DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/x' }).kind, 'postgres');
});

// Prepara uma missão já ativa e o jogador com atributos da relíquia (estado direto no banco, como em dev).
async function prepQuest(h, id, questId, { strength = 30, wisdom = 20 } = {}) {
  const pl = h.store.load().players[id];
  const q = data.maps.quests.get(questId);
  pl.quests.status[questId] = 'active';
  pl.quests.objectives[questId] = Array.from({ length: Math.max(1, (q.objectives || []).length) }, () => false);
  Object.assign(pl.progression.attributes, { strength, wisdom });
  await h.store.savePlayer(id);
}

const finish = (h, id, token, questId, index) => h.call('POST', `/players/${id}/quests/${questId}/objective`, { token, body: { index } });

test('relíquias: sem rota livre; a rota antiga responde 404', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Sem Rota');
    assert.strictEqual((await h.call('POST', `/players/${p.id}/relics/claim`, { token: p.token, body: { relicId: 'RELIC_001' } })).status, 404);
  } finally { await h.close(); }
});

test('relíquia 1/1 só nasce ao concluir a missão-fonte (QUEST_008 -> RELIC_001)', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Aurora');
    await prepQuest(h, p.id, 'QUEST_008');
    const parcial = await finish(h, p.id, p.token, 'QUEST_008', 0);
    assert.strictEqual(parcial.status, 200);
    assert.strictEqual(parcial.body.completed, false);
    assert.deepStrictEqual(parcial.body.relics, []);
    const fim = await finish(h, p.id, p.token, 'QUEST_008', 1);
    assert.strictEqual(fim.body.completed, true);
    assert.deepStrictEqual(fim.body.relics, [{ granted: true, relicId: 'RELIC_001' }]);
    assert.strictEqual(h.store.load().relic_owners.RELIC_001, p.id);
    assert.strictEqual(Inv.getItemCount(h.store.load().players[p.id].inventory, 'RELIC_001'), 1);
  } finally { await h.close(); }
});

test('trava 1/1: segundo jogador conclui a mesma missão, quest conclui e recebe aviso', async () => {
  const h = await harness();
  try {
    const a = await newPlayer(h, 'Primeiro');
    const b = await newPlayer(h, 'Segundo');
    for (const pl of [a, b]) { await prepQuest(h, pl.id, 'QUEST_008'); await finish(h, pl.id, pl.token, 'QUEST_008', 0); }
    assert.strictEqual((await finish(h, a.id, a.token, 'QUEST_008', 1)).body.relics[0].granted, true);
    const rb = await finish(h, b.id, b.token, 'QUEST_008', 1);
    assert.strictEqual(rb.status, 200);
    assert.strictEqual(rb.body.completed, true);
    assert.deepStrictEqual(rb.body.relics, [{ granted: false, relicId: 'RELIC_001', reason: 'relicao_ja_possuida' }]);
    assert.strictEqual(h.store.load().relic_owners.RELIC_001, a.id);
  } finally { await h.close(); }
});

test('relíquia 1/1 com conclusões simultâneas: exatamente uma concede', async () => {
  const h = await harness();
  try {
    const a = await newPlayer(h, 'Corrida A');
    const b = await newPlayer(h, 'Corrida B');
    for (const pl of [a, b]) { await prepQuest(h, pl.id, 'QUEST_008'); await finish(h, pl.id, pl.token, 'QUEST_008', 0); }
    const [ra, rb] = await Promise.all([finish(h, a.id, a.token, 'QUEST_008', 1), finish(h, b.id, b.token, 'QUEST_008', 1)]);
    const granted = [ra, rb].filter((r) => r.body.relics[0].granted).length;
    assert.strictEqual(granted, 1);
  } finally { await h.close(); }
});

test('relíquia recusada por atributo: missão conclui, item não é dado', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Fraco');
    await prepQuest(h, p.id, 'QUEST_008', { strength: 5 });
    await finish(h, p.id, p.token, 'QUEST_008', 0);
    const r = await finish(h, p.id, p.token, 'QUEST_008', 1);
    assert.strictEqual(r.body.completed, true);
    assert.strictEqual(r.body.relics[0].granted, false);
    assert.match(r.body.relics[0].reason, /atributo_insuficiente/);
    assert.strictEqual(h.store.load().relic_owners.RELIC_001, undefined);
  } finally { await h.close(); }
});

test('falha de gravação na missão-fonte: 500, trava liberada e item desfeito', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Sem Gravar');
    await prepQuest(h, p.id, 'QUEST_008');
    await finish(h, p.id, p.token, 'QUEST_008', 0);
    h.store.savePlayer = async () => { throw new Error('disco cheio'); };
    const r = await finish(h, p.id, p.token, 'QUEST_008', 1);
    assert.strictEqual(r.status, 500);
    assert.strictEqual(h.store.load().relic_owners.RELIC_001, undefined, 'trava liberada');
    assert.strictEqual(Inv.getItemCount(h.store.load().players[p.id].inventory, 'RELIC_001'), 0, 'item desfeito');
  } finally { await h.close(); }
});

test('final: RELIC_005 só com o final ENDING_003 e reputação hostil com DEITY_SOLARA', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Trono');
    const pl = h.store.load().players[p.id];
    assert.strictEqual((await h.call('POST', `/players/${p.id}/endings/claim`, { token: p.token })).body.reason, 'final_nao_alcancado');
    pl.quests.flags.aceitou_maldicao_vhaelor = true;
    Object.assign(pl.progression.attributes, { spirit: 35 });
    const sem = await h.call('POST', `/players/${p.id}/endings/claim`, { token: p.token });
    assert.strictEqual(sem.body.ending, 'ENDING_003');
    assert.strictEqual(sem.body.relics[0].reason, 'reputacao_divina');
    pl.reputation.deities.DEITY_SOLARA.favor = -1;
    const ok = await h.call('POST', `/players/${p.id}/endings/claim`, { token: p.token });
    assert.deepStrictEqual(ok.body.relics, [{ granted: true, relicId: 'RELIC_005' }]);
    assert.strictEqual(h.store.load().relic_owners.RELIC_005, p.id);
  } finally { await h.close(); }
});

// Reforja (RECIPE_003): prepara o jogador direto no store, como prepQuest.
async function prepReforge(h, id, { relic = true, mithril = true, fragment = true, forge = 4 } = {}) {
  const pl = h.store.load().players[id];
  const give = (itemId) => { const r = Inv.addItem(pl.inventory, itemId, 1, data); assert.ok(r.ok, `${itemId}: ${r.reason}`); };
  if (relic) give('RELIC_001');
  if (mithril) give('ITEM_CORACAO_DE_MITHRIL_FUNDIDO');
  if (fragment) give('ITEM_FRAGMENTO_DA_TRAMA_PARTIDA');
  pl.reputation.factions.FACTION_FORGE = forge; // índice 4 = respeitado
  await h.store.savePlayer(id);
}
const reforge = (h, id, token, relicId = 'RELIC_001') => h.call('POST', `/players/${id}/relics/${relicId}/reforge`, { token });

test('reforja: RELIC_001 com ingredientes e reputação respeitada reduz a maldição; relíquia continua no inventário', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Thessa');
    await prepReforge(h, p.id);
    const r = await reforge(h, p.id, p.token);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.ok, true);
    const saved = h.store.load().players[p.id];
    assert.strictEqual(saved.reforged.RELIC_001, true);
    assert.strictEqual(Inv.getItemCount(saved.inventory, 'RELIC_001'), 1, 'relíquia não é consumida');
    assert.strictEqual(Inv.getItemCount(saved.inventory, 'ITEM_CORACAO_DE_MITHRIL_FUNDIDO'), 0, 'ingrediente consumido');
    assert.strictEqual(Inv.getItemCount(saved.inventory, 'ITEM_FRAGMENTO_DA_TRAMA_PARTIDA'), 0, 'ingrediente consumido');
  } finally { await h.close(); }
});

test('reforja: recusa sem ingrediente, sem reputação, sem a relíquia, repetida ou inexistente', async () => {
  const h = await harness();
  try {
    const a = await newPlayer(h, 'Mirra');
    await prepReforge(h, a.id, { fragment: false });
    const semIng = await reforge(h, a.id, a.token);
    assert.strictEqual(semIng.status, 409);
    assert.strictEqual(semIng.body.reason, 'falta:ITEM_FRAGMENTO_DA_TRAMA_PARTIDA');
    assert.strictEqual(h.store.load().players[a.id].reforged.RELIC_001, undefined, 'falha não grava reforja');

    const b = await newPlayer(h, 'Corvin');
    await prepReforge(h, b.id, { forge: 3 }); // conhecido, abaixo de respeitado
    assert.strictEqual((await reforge(h, b.id, b.token)).body.reason, 'reputacao_insuficiente');

    const c = await newPlayer(h, 'Lysa');
    await prepReforge(h, c.id, { relic: false });
    assert.strictEqual((await reforge(h, c.id, c.token)).body.reason, 'falta:RELIC_001');

    const d = await newPlayer(h, 'Oren');
    await prepReforge(h, d.id);
    assert.strictEqual((await reforge(h, d.id, d.token)).status, 200);
    const again = await reforge(h, d.id, d.token);
    assert.strictEqual(again.status, 409);
    assert.strictEqual(again.body.reason, 'ja_reforjada');

    assert.strictEqual((await reforge(h, d.id, d.token, 'RELIC_999')).body.reason, 'reforja_inexistente');
    assert.strictEqual((await reforge(h, d.id, d.token, 'RELIC_999')).status, 409);
  } finally { await h.close(); }
});

test('reforja: sem token não reforja', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Vael');
    await prepReforge(h, p.id);
    assert.strictEqual((await reforge(h, p.id, 'errado')).status, 401);
    assert.strictEqual(h.store.load().players[p.id].reforged.RELIC_001, undefined);
  } finally { await h.close(); }
});

test('origens das relíquias existem nos dados', () => {
  const { RELIC_SOURCES } = require('../server/relicSources');
  for (const [relic, src] of Object.entries(RELIC_SOURCES)) {
    assert.ok(data.maps.relics.has(relic), relic);
    if (src.kind === 'quest') assert.ok(data.maps.quests.has(src.id), src.id);
    else assert.ok(data.maps.endings.has(src.id), src.id);
  }
  assert.strictEqual(data.maps.quests.get('QUEST_008').relic_id, 'RELIC_001');
  assert.strictEqual(data.maps.endings.get('ENDING_003').relic_id, 'RELIC_005');
});

test('fase narrativa: escolha A do QUEST_014 pela rota liga a flag e o final dá RELIC_005', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Vhaelor');
    await prepQuest(h, p.id, 'QUEST_014');
    const pl = h.store.load().players[p.id];
    Object.assign(pl.progression.attributes, { spirit: 35 });
    pl.reputation.deities.DEITY_SOLARA.favor = 0; // a escolha A baixa o favor: 0 -> -1 (hostil)
    await h.store.savePlayer(p.id);
    const c = await h.call('POST', `/players/${p.id}/quests/QUEST_014/choice`, { token: p.token, body: { choiceId: 'A' } });
    assert.strictEqual(c.status, 200, JSON.stringify(c.body));
    assert.strictEqual(h.store.load().players[p.id].quests.flags.aceitou_maldicao_vhaelor, true);
    const ok = await h.call('POST', `/players/${p.id}/endings/claim`, { token: p.token });
    assert.strictEqual(ok.body.ending, 'ENDING_003', JSON.stringify(ok.body));
    assert.deepStrictEqual(ok.body.relics, [{ granted: true, relicId: 'RELIC_005' }]);
  } finally { await h.close(); }
});

test('fase narrativa: objetivo de coleta pela rota é recusado sem o item (409)', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Coletor');
    assert.strictEqual((await h.call('POST', `/players/${p.id}/quests/QUEST_001/start`, { token: p.token })).status, 200);
    const r = await finish(h, p.id, p.token, 'QUEST_001', 0);
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.body.reason, 'objetivo_nao_cumprido');
    assert.strictEqual(r.body.falta, 'ITEM_FRUTA_DE_CINZA');
  } finally { await h.close(); }
});
