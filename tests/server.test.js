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

test('relíquias: trava global 1/1 entre jogadores', async () => {
  const h = await harness();
  try {
    const relicId = data.raw.relics.relics[0].id; // RELIC_001 exige força 25 e sabedoria 15
    const a = await newPlayer(h, 'Primeiro');
    const b = await newPlayer(h, 'Segundo');
    const db = h.store.load();
    for (const pl of [a, b]) Object.assign(db.players[pl.id].progression.attributes, { strength: 30, wisdom: 20 });
    h.store.save();
    assert.strictEqual((await h.call('POST', `/players/${a.id}/relics/claim`, { token: a.token, body: { relicId } })).status, 200);
    assert.strictEqual((await h.call('POST', `/players/${b.id}/relics/claim`, { token: b.token, body: { relicId } })).body.reason, 'relicao_ja_possuida');
    assert.strictEqual((await h.call('POST', `/players/${a.id}/relics/claim`, { token: a.token, body: { relicId } })).body.reason, 'relicao_ja_reivindicada_por_voce');
    assert.strictEqual((await h.call('POST', `/players/${a.id}/relics/claim`, { token: a.token, body: { relicId: 'NAO_EXISTE' } })).body.reason, 'relicao_inexistente');
    // relíquia não pode ser vendida
    assert.strictEqual((await h.call('POST', `/players/${a.id}/sell`, { token: a.token, body: { itemId: relicId, qty: 1 } })).body.reason, 'relicao_nao_negociavel');
    assert.strictEqual(h.store.load().relic_owners[relicId], a.id);
  } finally { await h.close(); }
});

test('relíquia exige requisitos de atributo', async () => {
  const h = await harness();
  try {
    const p = await newPlayer(h, 'Fraco');
    const r = await h.call('POST', `/players/${p.id}/relics/claim`, { token: p.token, body: { relicId: data.raw.relics.relics[0].id } });
    assert.strictEqual(r.status, 409);
    assert.match(r.body.reason, /atributo_insuficiente/);
    assert.strictEqual(h.store.load().relic_owners[data.raw.relics.relics[0].id], undefined);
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

test('relíquia não gravada: trava é liberada e o item não fica no inventário', async () => {
  const h = await harness();
  try {
    const relicId = data.raw.relics.relics[0].id;
    const p = await newPlayer(h, 'Sem Relíquia');
    const db = h.store.load();
    Object.assign(db.players[p.id].progression.attributes, { strength: 30, wisdom: 20 });
    h.store.savePlayer = async () => { throw new Error('disco cheio'); };
    const r = await h.call('POST', `/players/${p.id}/relics/claim`, { token: p.token, body: { relicId } });
    assert.strictEqual(r.status, 500);
    assert.strictEqual(h.store.load().relic_owners[relicId], undefined, 'trava liberada');
    assert.strictEqual(Inv.getItemCount(db.players[p.id].inventory, relicId), 0, 'item desfeito');
  } finally { await h.close(); }
});

test('relíquia 1/1 com pedidos simultâneos: exatamente um vence', async () => {
  const h = await harness();
  try {
    const relicId = data.raw.relics.relics[0].id;
    const a = await newPlayer(h, 'Corrida A');
    const b = await newPlayer(h, 'Corrida B');
    const db = h.store.load();
    for (const pl of [a, b]) Object.assign(db.players[pl.id].progression.attributes, { strength: 30, wisdom: 20 });
    const [ra, rb] = await Promise.all([
      h.call('POST', `/players/${a.id}/relics/claim`, { token: a.token, body: { relicId } }),
      h.call('POST', `/players/${b.id}/relics/claim`, { token: b.token, body: { relicId } }),
    ]);
    assert.strictEqual([ra.status, rb.status].filter((s) => s === 200).length, 1);
  } finally { await h.close(); }
});

test('escolha do banco: sem DATABASE_URL usa arquivo; com ela usa Postgres', () => {
  const { chooseStore } = require('../server/index');
  assert.strictEqual(chooseStore({}).kind, 'file');
  assert.strictEqual(chooseStore({ DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/x' }).kind, 'postgres');
});
