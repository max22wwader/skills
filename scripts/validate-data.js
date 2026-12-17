#!/usr/bin/env node
'use strict';
const { loadData } = require('../src/dataLoader');

const { errors, counts } = loadData(process.argv[2]);
if (errors.length) {
  console.error(`Falha: ${errors.length} erro(s) no banco de dados:`);
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log('Banco de dados OK. Registros carregados:');
for (const [k, v] of Object.entries(counts)) console.log(` ${k}: ${v}`);
