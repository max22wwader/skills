'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const data = loadData();
const cats = data.raw.spells.categories;

test('categorias de magia: 11 categorias únicas, com as 9 do plano do usuário', () => {
  assert.equal(cats.length, 11);
  assert.equal(new Set(cats.map((c) => c.id)).size, 11);
  for (const n of ['Invocação', 'Encantamento', 'Ilusão', 'Transmutação', 'Adivinhação', 'Runologia', 'Alquimia', 'Proteção', 'Restauração']) assert.ok(cats.some((c) => c.name === n), n);
});
test('toda magia tem categoria existente; classificações-chave', () => {
  const ids = new Set(cats.map((c) => c.id));
  for (const s of data.maps.spells.values()) assert.ok(ids.has(s.category), s.id);
  const cat = (id) => data.maps.spells.get(id).category;
  assert.equal(cat('SPELL_010'), 'CAT_INVOCACAO'); assert.equal(cat('SPELL_022'), 'CAT_INVOCACAO');
  assert.equal(cat('SPELL_008'), 'CAT_RESTAURACAO'); assert.equal(cat('SPELL_005'), 'CAT_PROTECAO');
  assert.equal(cat('SPELL_021'), 'CAT_DESLOCAMENTO'); assert.equal(cat('SPELL_001'), 'CAT_EVOCACAO');
});
test('validador recusa categoria inexistente ou ausente', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'data'))) fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(dir, f));
  const file = path.join(dir, 'spells.json');
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  j.spells[0].category = 'CAT_FANTASMA'; delete j.spells[1].category;
  fs.writeFileSync(file, JSON.stringify(j));
  const r = loadData(dir);
  assert.ok(r.errors.some((e) => e.includes('SPELL_001') && e.includes('categoria')), r.errors.join('|'));
  assert.ok(r.errors.some((e) => e.includes('SPELL_002') && e.includes('categoria')));
});
