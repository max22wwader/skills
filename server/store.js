'use strict';
// Persistência em arquivo JSON (dev local e testes; sem DATABASE_URL). Mesma interface do pgStore.js.
// Um arquivo com todos os jogadores e a trava global de relíquias. Escrita atômica: grava em arquivo
// temporário e troca com rename. Se o JSON existente estiver corrompido, falha em vez de sobrescrever.
const fs = require('node:fs');
const path = require('node:path');

const EMPTY = () => ({ schema_version: 1, players: {}, relic_owners: {} });
const nameTaken = () => Object.assign(new Error('nome em uso'), { code: 'NAME_TAKEN' });

function createStore(file) {
  let data = null;

  function load() {
    if (data) return data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw new Error(`Banco inválido em ${file}: ${e.message}`);
      data = EMPTY();
    }
    if (!data.players || !data.relic_owners) throw new Error(`Banco sem campos obrigatórios em ${file}`);
    return data;
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(load()));
    fs.renameSync(tmp, file);
  }

  async function init() { load(); }

  async function insertPlayer(id, record) {
    const db = load();
    const lower = record.name.toLowerCase();
    if (Object.values(db.players).some((x) => x.name.toLowerCase() === lower)) throw nameTaken();
    db.players[id] = record;
    save();
  }

  // No arquivo, o estado já está em memória: basta gravar o arquivo inteiro.
  async function savePlayer() { save(); }

  async function claimRelic(relicId, playerId) {
    const db = load();
    if (db.relic_owners[relicId]) return false;
    db.relic_owners[relicId] = playerId;
    save();
    return true;
  }

  async function releaseRelic(relicId, playerId) {
    const db = load();
    if (db.relic_owners[relicId] !== playerId) return;
    delete db.relic_owners[relicId];
    save();
  }

  async function wipe() { data = EMPTY(); save(); }

  async function close() {}

  return { kind: 'file', init, load, save, insertPlayer, savePlayer, claimRelic, releaseRelic, wipe, close };
}

module.exports = { createStore };
