'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadData } = require('../src/dataLoader');

const SRC = path.join(__dirname, '..', 'data');
function tmpCopy(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
  for (const f of fs.readdirSync(SRC)) fs.copyFileSync(path.join(SRC, f), path.join(dir, f));
  if (mutate) mutate(dir);
  return dir;
}
const edit = (dir, f, fn) => {
  const p = path.join(dir, f);
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  fn(j);
  fs.writeFileSync(p, JSON.stringify(j));
};

test('banco oficial é válido', () => {
  const { errors, counts } = loadData(SRC);
  assert.deepStrictEqual(errors, []);
  assert.ok(counts.monstros > 0 && counts.missoes > 0);
});
test('detecta item_id inexistente em drop', () => {
  const dir = tmpCopy((d) => edit(d, 'monsters.json', (j) => { j.monsters[0].drops[0].item_id = 'ITEM_FANTASMA'; }));
  assert.ok(loadData(dir).errors.some((e) => e.includes('ITEM_FANTASMA')));
});
test('detecta ID duplicado', () => {
  const dir = tmpCopy((d) => edit(d, 'spells.json', (j) => { j.spells.push({ ...j.spells[0] }); }));
  assert.ok(loadData(dir).errors.some((e) => e.includes('duplicado')));
});
test('detecta elemento inexistente e divindade inexistente', () => {
  const dir = tmpCopy((d) => {
    edit(d, 'spells.json', (j) => { j.spells[0].school = 'ELEM_NADA'; });
    edit(d, 'relics.json', (j) => { j.relics[4].requirements.reputation.deity_id = 'DEITY_NADA'; });
  });
  const e = loadData(dir).errors.join('\n');
  assert.ok(e.includes('ELEM_NADA') && e.includes('DEITY_NADA'));
});
test('detecta JSON inválido', () => {
  const dir = tmpCopy((d) => fs.writeFileSync(path.join(d, 'quests.json'), '{ quebrado'));
  assert.ok(loadData(dir).errors.some((e) => e.startsWith('quests.json')));
});
