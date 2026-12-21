'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/materials');
const items = require('../data/items.json').items;

const world = () => {
  const mgr = new M.EnvironmentalReactionManager();
  mgr.addObject({ id: 'arvore', pos: { x: 0, y: 0 }, parts: [
    { id: 'tronco', material: 'madeira', hp: 100 },
    { id: 'galho', material: 'madeira', hp: 30, pos: { x: 0, y: 0, z: 3 }, dependsOn: 'tronco' },
    { id: 'copa', material: 'folhagem', hp: 20, pos: { x: 0, y: 0, z: 4 }, dependsOn: 'galho' },
  ] });
  mgr.addObject({ id: 'arbusto', pos: { x: 2.5, y: 0 }, parts: [{ id: 'corpo', material: 'vegetacao', hp: 20 }] });
  mgr.addObject({ id: 'rocha', pos: { x: 1, y: 1 }, parts: [{ id: 'r', material: 'pedra', hp: 200 }] });
  return mgr;
};
const run = (mgr, secs, ctx, dt = 0.25) => { for (let i = 0; i < secs / dt; i++) mgr.tick(dt, ctx); };
const st = (mgr, o, p) => mgr.getPart(o, p).p.state;

test('árvore atingida por fogo queima e propaga ao arbusto; pedra não queima', () => {
  const mgr = world();
  const ev = mgr.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco');
  assert.ok(ev.some((e) => e.type === 'ignite'));
  assert.equal(st(mgr, 'arbusto', 'corpo'), 'intacto');
  let t = 0, spread = false;
  while (t < 30 && !spread) { mgr.tick(0.25); t += 0.25; spread = st(mgr, 'arbusto', 'corpo') === 'queimando'; }
  assert.ok(spread && t > 1, `propagou em ${t}s`);
  assert.equal(st(mgr, 'rocha', 'r'), 'intacto');
  run(mgr, 60);
  assert.equal(st(mgr, 'arbusto', 'corpo'), 'destruido'); // consumido pelo fogo
  assert.equal(st(mgr, 'arvore', 'tronco'), 'queimado');  // combustível acabou
});

test('chuva apaga o fogo e impede a propagação', () => {
  const mgr = world();
  mgr.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco');
  run(mgr, 2, { rain: 1 });
  run(mgr, 8, { rain: 1 });
  assert.notEqual(st(mgr, 'arvore', 'tronco'), 'queimando');
  assert.equal(st(mgr, 'arbusto', 'corpo') === 'queimando', false);
  const ids = mgr.events.map((e) => e.type);
  assert.ok(ids.includes('extinguish'));
});

test('água apaga; parte molhada resiste a ignição; gelo congela e fogo derrete', () => {
  const mgr = world();
  mgr.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco');
  mgr.applyElement('arvore', 'ELEM_WATER', 1, 'tronco');
  assert.equal(st(mgr, 'arvore', 'tronco'), 'molhado');
  mgr.applyElement('arvore', 'ELEM_FIRE', 0.5, 'tronco');
  assert.equal(st(mgr, 'arvore', 'tronco'), 'molhado');
  mgr.applyElement('arbusto', 'ELEM_ICE', 1);
  assert.equal(st(mgr, 'arbusto', 'corpo'), 'congelado');
  mgr.applyElement('arbusto', 'ELEM_FIRE', 1);
  assert.equal(st(mgr, 'arbusto', 'corpo'), 'molhado');
  mgr.addObject({ id: 'bloco', pos: { x: 50, y: 0 }, parts: [{ id: 'g', material: 'gelo', hp: 20 }] });
  mgr.applyElement('bloco', 'ELEM_FIRE', 1);
  const ev = mgr.applyElement('bloco', 'ELEM_FIRE', 1);
  assert.ok(ev.some((e) => e.type === 'destroy'));
});

test('tronco destruído derruba dependentes e gera recursos válidos de items.json', () => {
  const mgr = world();
  const ev = mgr.applyElement('arvore', 'ELEM_EARTH', 10, 'tronco');
  assert.equal(st(mgr, 'arvore', 'tronco'), 'destruido');
  assert.equal(st(mgr, 'arvore', 'galho'), 'destruido');
  assert.equal(st(mgr, 'arvore', 'copa'), 'destruido');
  assert.ok(ev.filter((e) => e.type === 'fall').length >= 2);
  assert.ok(mgr.drops.length >= 1);
  for (const d of mgr.drops) assert.ok(items.some((i) => i.id === d.item), d.item);
  assert.ok(mgr.drops.some((d) => d.item === 'ITEM_MADEIRA_TEMPERADA' && d.qty >= 4));
});

test('relâmpago: metal conduz sem queimar, madeira seca acende; vento acelera propagação', () => {
  const mgr = world();
  mgr.addObject({ id: 'viga', pos: { x: 30, y: 0 }, parts: [{ id: 'm', material: 'metal', hp: 100 }] });
  mgr.applyElement('viga', 'ELEM_ELECTRIC', 1);
  assert.notEqual(st(mgr, 'viga', 'm'), 'queimando'); assert.ok(mgr.getPart('viga', 'm').p.hp < 100);
  mgr.applyElement('arvore', 'ELEM_ELECTRIC', 1, 'tronco');
  assert.equal(st(mgr, 'arvore', 'tronco'), 'queimando');
  const time = (wind) => { const m = world(); m.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco'); let t = 0; while (st(m, 'arbusto', 'corpo') !== 'queimando' && t < 60) { m.tick(0.25, { wind }); t += 0.25; } return t; };
  assert.ok(time({ x: 1, y: 0, strength: 1 }) < time(null));
});

test('determinismo e dados de materiais completos', () => {
  const a = world(), b = world();
  a.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco'); b.applyElement('arvore', 'ELEM_FIRE', 1, 'tronco');
  run(a, 30); run(b, 30);
  assert.deepEqual(a.events, b.events);
  for (const n of ['madeira', 'folhagem', 'pedra', 'metal', 'terra', 'agua', 'gelo', 'vegetacao']) {
    for (const k of ['flammability', 'heatResistance', 'waterResistance', 'hardness', 'fragility', 'weight', 'conductivity']) assert.equal(typeof M.MATERIALS[n][k], 'number', n + k);
  }
});
