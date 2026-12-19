'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

test('export-bundle gera JSON indexado por ID com meta e graus de maestria', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-')), 'db.json');
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'export-bundle.js'), out]);
  const db = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.strictEqual(db.tables.monsters.MOB_001.name, 'Lobo-de-Cinza');
  assert.strictEqual(db.tables.spells.SPELL_001.base_power, 35);
  assert.strictEqual(db.tables.mastery_grades['5'].mana_cost_reduction, 0.4);
  assert.strictEqual(Object.keys(db.tables.relics).length, 5);
  assert.strictEqual(db.meta.reactions.length, 14);
  assert.strictEqual(db.counts.monstros, 15);
});
