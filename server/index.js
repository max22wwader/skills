'use strict';
// Servidor HTTP do Aetherion (Node 22; driver pg só para Postgres). Porta em process.env.PORT (Render).
// Cliente envia intenções; o servidor decide (posição, alcance, recarga, mana, posse, relíquias).
// Rotas (JSON). Ações do jogador exigem `Authorization: Bearer <token>`:
//   POST /players                      {name}                 -> {id, token}
//   GET  /players/:id                                         -> estado do próprio jogador
//   POST /players/:id/move             {x,y}                  -> posição validada
//   POST /players/:id/encounter        {monsterId}            -> monstro no mundo perto do jogador
//   POST /players/:id/attack           {instanceId}
//   POST /players/:id/cast             {spellId, instanceId}
//   POST /players/:id/equip            {itemId}
//   POST /players/:id/sell             {itemId, qty}
//   POST /players/:id/quests/:questId/start                   -> missão ativa
//   POST /players/:id/quests/:questId/objective {index}       -> concluir objetivo (conclui a missão = relíquia-fonte)
//   POST /players/:id/quests/:questId/choice    {choiceId}    -> escolha da missão
//   POST /players/:id/endings/claim                           -> relíquia do final alcançado
//   POST /players/:id/relics/:relicId/reforge                 -> reforja (RECIPE_003), reduz a maldição pela metade
// Relíquias não têm rota livre: só nascem da origem em server/relicSources.js (trava 1/1).
const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
const { loadData } = require('../src/dataLoader');
const { createStore } = require('./store');
const { createPgStore } = require('./pgStore');
const G = require('./game');
const Inv = require('../src/inventory');
const { relicsForQuest, relicsForEnding } = require('./relicSources');

const MAX_BODY = 10 * 1024;
const TOKEN_BYTES = 24;
const CODES = { invalid: 400, auth: 401, notFound: 404, rule: 409 };

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

class HttpError extends Error {
  constructor(code, reason, extra) { super(reason); this.code = code; this.reason = reason; this.extra = extra || {}; }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'corpo_grande_demais')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'json_invalido')); }
    });
    req.on('error', reject);
  });
}

// Cria o app: `data` (banco de conteúdo), `store` (persistência), `clock` (ms, injetável para testes).
function createApp({ data, store, clock = Date.now }) {
  const world = new Map(); // monstros de encontro: só em memória (somem ao reiniciar)
  let seq = 0;
  const nextId = () => `m${++seq}`;

  function authed(req, id) {
    const db = store.load();
    const p = db.players[id];
    if (!p) throw new HttpError(404, 'jogador_inexistente');
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token || !safeEq(p.tokenHash, sha(token))) throw new HttpError(401, 'nao_autorizado');
    G.tickCurses(data, p, clock()); // dreno de maldições pelo tempo do servidor (gravado na próxima ação que salva)
    return { db, p };
  }

  function view(p, id) {
    return {
      id, name: p.name, level: p.progression.level, xp: p.progression.xp, position: p.position,
      hp: p.survival.hp, maxHp: p.survival.maxHp, mana: p.survival.mana, maxMana: p.survival.maxMana,
      equipment: p.equipment, inventory: p.inventory.slots, wallet: p.wallet,
    };
  }

  // Cada ação de jogo: valida, aplica, persiste. Resposta de regra recusada = 409 com motivo.
  function act(result) {
    if (!result.ok) throw new HttpError(CODES.rule, result.reason, result);
    return result;
  }

  // Concede uma relíquia-fonte pela trava atômica do store. Recusa devolve motivo, sem derrubar a ação
  // (a missão já concluiu). Falha de gravação desfaz item e trava e propaga como 500.
  async function grantRelicTo(id, p, relicId) {
    const chk = G.checkRelicClaim(data, p, relicId);
    if (!chk.ok) return { granted: false, relicId, reason: chk.reason };
    if (!(await store.claimRelic(relicId, id))) {
      const dono = store.load().relic_owners[relicId];
      return { granted: false, relicId, reason: dono === id ? 'relicao_ja_reivindicada_por_voce' : 'relicao_ja_possuida' };
    }
    try {
      const r = G.grantRelic(data, p, relicId);
      if (!r.ok) {
        await store.releaseRelic(relicId, id);
        return { granted: false, relicId, reason: r.reason };
      }
      await store.savePlayer(id);
      return { granted: true, relicId };
    } catch (e) {
      Inv.removeItem(p.inventory, relicId, 1);
      await store.releaseRelic(relicId, id);
      throw e;
    }
  }

  async function route(req, res) {
    const url = new URL(req.url, 'http://x');
    const parts = url.pathname.split('/').filter(Boolean);
    const now = clock();

    if (req.method === 'POST' && parts.length === 1 && parts[0] === 'players') {
      const body = await readBody(req);
      if (!G.validName(body.name)) throw new HttpError(400, 'nome_invalido');
      const id = crypto.randomBytes(8).toString('hex');
      const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
      const record = { ...G.createPlayer(data, body.name, now), tokenHash: sha(token) };
      try {
        await store.insertPlayer(id, record);
      } catch (e) {
        if (e.code === 'NAME_TAKEN') throw new HttpError(409, 'nome_em_uso');
        throw e;
      }
      return [201, { id, token, player: view(record, id) }];
    }

    if (parts[0] !== 'players' || !parts[1]) throw new HttpError(404, 'rota_inexistente');
    const id = parts[1];
    const action = parts[2];

    if (req.method === 'GET' && !action) {
      const { p } = authed(req, id);
      return [200, view(p, id)];
    }
    if (req.method !== 'POST' || !action) throw new HttpError(404, 'rota_inexistente');

    const { p } = authed(req, id);
    const body = await readBody(req);
    let out;
    switch (action) {
      case 'move': {
        out = act(G.validateMove(p, body.x, body.y, now));
        break;
      }
      case 'encounter': {
        out = act(G.spawnEncounter(data, p, world, body.monsterId, now, id, nextId));
        break;
      }
      case 'attack': {
        const target = world.get(body.instanceId);
        if (target && target.ownerId !== id) throw new HttpError(409, 'alvo_inexistente');
        out = act(G.attack(data, p, world, body.instanceId, now));
        break;
      }
      case 'cast': {
        const target = world.get(body.instanceId);
        if (target && target.ownerId !== id) throw new HttpError(409, 'alvo_inexistente');
        out = act(G.cast(data, p, world, body.spellId, body.instanceId, now));
        break;
      }
      case 'equip': {
        out = act(G.equip(data, p, body.itemId));
        break;
      }
      case 'sell': {
        out = act(G.sell(data, p, body.itemId, body.qty));
        break;
      }
      case 'quests': {
        // Missões: o servidor guarda o estado. Concluir a missão-fonte concede a relíquia pela trava 1/1.
        const questId = parts[3];
        const sub = parts[4];
        let r;
        if (sub === 'start') r = G.startQuest(data, p, questId);
        else if (sub === 'objective') r = G.completeQuestObjective(data, p, questId, body.index);
        else if (sub === 'choice') r = G.chooseQuestOption(data, p, questId, body.choiceId);
        else throw new HttpError(404, 'rota_inexistente');
        act(r);
        out = { ...r, relics: [] };
        if (r.completed) {
          for (const relicId of relicsForQuest(questId)) out.relics.push(await grantRelicTo(id, p, relicId));
        }
        break;
      }
      case 'relics': {
        // Reforja: POST /players/:id/relics/:relicId/reforge (RECIPE_003). Não há rota de posse de relíquia.
        if (parts[4] !== 'reforge') throw new HttpError(404, 'rota_inexistente');
        out = act(G.reforgeRelic(data, p, parts[3]));
        break;
      }
      case 'endings': {
        // Final: só concede a relíquia do final já alcançado (regras em src/quests.js evaluateEnding).
        if (parts[3] !== 'claim') throw new HttpError(404, 'rota_inexistente');
        const ending = G.endingOf(data, p);
        if (!ending) throw new HttpError(CODES.rule, 'final_nao_alcancado');
        out = { ending, relics: [] };
        for (const relicId of relicsForEnding(ending)) out.relics.push(await grantRelicTo(id, p, relicId));
        break;
      }
      default: throw new HttpError(404, 'rota_inexistente');
    }
    await store.savePlayer(id);
    return [200, { ...out, player: view(p, id) }];
  }

  return async function handle(req, res) {
    let status; let payload;
    try {
      [status, payload] = await route(req, res);
    } catch (e) {
      if (e instanceof HttpError) {
        status = e.code; payload = { ok: false, reason: e.reason, ...(e.code === CODES.rule ? e.extra : {}) };
      } else {
        status = 500; payload = { ok: false, reason: 'erro_interno' };
        console.error('erro_interno', e && e.message);
      }
    }
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(payload));
  };
}

// Com DATABASE_URL (Render) usa Postgres; sem ela, arquivo JSON local (dev e testes).
// PGSSL=require liga TLS para bancos acessados de fora da rede interna.
function chooseStore(env = process.env) {
  if (env.DATABASE_URL) {
    const ssl = env.PGSSL === 'require' ? { rejectUnauthorized: false } : undefined;
    return createPgStore({ url: env.DATABASE_URL, ssl });
  }
  return createStore(env.DATA_FILE || path.join(__dirname, '..', 'server-data', 'db.json'));
}

// O store precisa estar inicializado (init) antes do servidor atender pedidos.
function createServer(opts = {}) {
  const data = opts.data || loadData();
  const store = opts.store || chooseStore();
  return http.createServer(createApp({ data, store, clock: opts.clock }));
}

async function main() {
  const store = chooseStore();
  await store.init(); // falha cedo: banco inacessível, URL inválida ou JSON corrompido
  const port = Number(process.env.PORT) || 3000;
  createServer({ store }).listen(port, '0.0.0.0', () => {
    console.log(`Aetherion server ouvindo na porta ${port} (banco: ${store.kind})`);
  });
}

if (require.main === module) {
  main().catch((e) => {
    console.error('falha ao iniciar:', e.message);
    process.exit(1);
  });
}

module.exports = { createServer, createApp, chooseStore };
