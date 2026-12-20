'use strict';
// Persistência em Postgres (Render: DATABASE_URL). Mesma interface do store.js.
// O servidor lê do cache em memória (carregado no init); cada escrita vai ao banco antes de confirmar.
// A trava 1/1 de relíquias é um INSERT ... ON CONFLICT DO NOTHING: quem vence é decidido pelo banco.
const { Pool } = require('pg');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS players_name_lower ON players (lower(name));
CREATE TABLE IF NOT EXISTS relic_owners (
  relic_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id)
);
`;

const emptyCache = () => ({ schema_version: 1, players: {}, relic_owners: {} });

// `ssl`: undefined (sem TLS, padrão da rede interna do Render) ou objeto do driver pg.
function createPgStore({ url, ssl }) {
  let pool = null;
  let cache = null;

  function ready() {
    if (!cache) throw new Error('store Postgres não inicializado: chame init() antes');
    return cache;
  }

  async function init() {
    pool = new Pool({ connectionString: url, ssl });
    try {
      await pool.query(SCHEMA);
      cache = emptyCache();
      const players = await pool.query('SELECT id, name, token_hash, data FROM players');
      for (const row of players.rows) {
        cache.players[row.id] = { ...row.data, name: row.name, tokenHash: row.token_hash };
      }
      const relics = await pool.query('SELECT relic_id, player_id FROM relic_owners');
      for (const row of relics.rows) cache.relic_owners[row.relic_id] = row.player_id;
    } catch (e) {
      await pool.end().catch(() => {});
      pool = null;
      cache = null;
      throw e;
    }
  }

  // Dados do jogador sem o hash do token (o hash vai na coluna própria).
  const payloadOf = (rec) => { const { tokenHash, ...rest } = rec; return rest; };

  async function insertPlayer(id, record) {
    const db = ready();
    try {
      await pool.query(
        'INSERT INTO players (id, name, token_hash, data) VALUES ($1, $2, $3, $4::jsonb)',
        [id, record.name, record.tokenHash, JSON.stringify(payloadOf(record))],
      );
    } catch (e) {
      if (e.code === '23505' && /players_name_lower/.test(e.constraint || e.message)) {
        throw Object.assign(new Error('nome em uso'), { code: 'NAME_TAKEN' });
      }
      throw e;
    }
    db.players[id] = record;
  }

  async function savePlayer(id) {
    const db = ready();
    const rec = db.players[id];
    if (!rec) throw new Error(`jogador ${id} não está no cache`);
    await pool.query('UPDATE players SET data = $2::jsonb, updated_at = now() WHERE id = $1', [id, JSON.stringify(payloadOf(rec))]);
  }

  async function claimRelic(relicId, playerId) {
    const db = ready();
    const r = await pool.query(
      'INSERT INTO relic_owners (relic_id, player_id) VALUES ($1, $2) ON CONFLICT (relic_id) DO NOTHING RETURNING relic_id',
      [relicId, playerId],
    );
    if (r.rowCount !== 1) return false;
    db.relic_owners[relicId] = playerId;
    return true;
  }

  async function releaseRelic(relicId, playerId) {
    const db = ready();
    const r = await pool.query('DELETE FROM relic_owners WHERE relic_id = $1 AND player_id = $2', [relicId, playerId]);
    if (r.rowCount > 0) delete db.relic_owners[relicId];
  }

  async function wipe() {
    ready();
    await pool.query('TRUNCATE relic_owners, players');
    cache = emptyCache();
  }

  async function close() {
    if (pool) await pool.end();
    pool = null;
    cache = null;
  }

  return { kind: 'postgres', init, load: ready, insertPlayer, savePlayer, claimRelic, releaseRelic, wipe, close };
}

module.exports = { createPgStore };
