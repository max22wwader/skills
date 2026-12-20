'use strict';
// Banco local em arquivo JSON (sem Postgres por enquanto). Um arquivo com todos os jogadores e a trava global de relíquias.
// Escrita atômica: grava em arquivo temporário e troca com rename. Se o JSON existente estiver corrompido,
// o servidor para com erro em vez de sobrescrever os dados.
const fs = require('node:fs');
const path = require('node:path');

const EMPTY = () => ({ schema_version: 1, players: {}, relic_owners: {} });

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

  return { load, save };
}

module.exports = { createStore };
