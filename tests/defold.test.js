'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadData } = require('../src/dataLoader');

const root = path.join(__dirname, '..');

test('bundle do Defold está em sincronia com data/ (rode npm run export-defold)', () => {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-')), 'db.json');
  const r = spawnSync('node', [path.join(root, 'scripts', 'export-bundle.js'), tmp], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(fs.readFileSync(path.join(root, 'defold', 'custom', 'aethelgard-db.json'), 'utf8'), fs.readFileSync(tmp, 'utf8'));
});

test('ordem dos IDs de magia é alfabética (o port Lua usa ordem alfabética em onDeath)', () => {
  const ids = [...loadData().maps.spells.keys()];
  assert.deepStrictEqual(ids, [...ids].sort());
});

const lua = ['luajit', 'lua5.4', 'lua'].find((b) => spawnSync(b, ['-v']).status === 0);
test('port Lua reproduz o motor JS em todos os cenários', { skip: !lua && 'interpretador Lua não instalado' }, () => {
  const golden = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-')), 'golden.json');
  fs.writeFileSync(golden, require('../scripts/gen-golden').main());
  const r = spawnSync(lua, [path.join(root, 'defold', 'tests', 'run.lua'), golden], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
