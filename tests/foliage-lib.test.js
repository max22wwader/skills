'use strict';
// Biblioteca de vegetacao (web3d/lib/foliage-*.js): partes puras, sem WebGL.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const lib = path.join(__dirname, '..', 'web3d', 'lib');
const F = require(path.join(lib, 'foliage-index.js'));
const T = F.Tree;

const sig = (m) => m.parts.map((p) => p.id + ':' + p.kind + ':' + p.parentId + ':' + p.hp).join('|') + '#' + m.height.toFixed(6);

test('arvore: gerador deterministico por seed e especie', () => {
  for (const sp of F.TREE_SPECIES) {
    const a = T.generate(42, { species: sp }), b = T.generate(42, { species: sp }), c = T.generate(43, { species: sp });
    assert.strictEqual(sig(a), sig(b), sp);
    assert.notStrictEqual(sig(a), sig(c), sp + ' seeds diferentes devem diferir');
    T.buildLods(a); T.buildLods(b);
    assert.deepStrictEqual(Array.from(a.lods[0].wood.position), Array.from(b.lods[0].wood.position));
    assert.deepStrictEqual(Array.from(a.lods[0].leaf.color), Array.from(b.lods[0].leaf.color));
  }
});

test('arvore: estrutura de partes (ids unicos, pais validos, materiais e hp)', () => {
  assert.deepStrictEqual(F.TREE_SPECIES.slice().sort(), ['birch', 'oak', 'pine', 'willow']);
  for (const sp of F.TREE_SPECIES) {
    const m = T.generate(7, { species: sp });
    const ids = new Set(m.parts.map((p) => p.id));
    assert.strictEqual(ids.size, m.parts.length, 'ids duplicados em ' + sp);
    const kinds = new Set(m.parts.map((p) => p.kind));
    for (const k of ['trunk', 'root', 'branch', 'twig', 'leaves']) if (!(k === 'twig' && sp === 'pine')) assert.ok(kinds.has(k), sp + ' sem ' + k);
    assert.strictEqual(T.findParts(m, { kind: 'trunk' }).length, 1);
    assert.ok(T.findParts(m, { kind: 'root' }).length >= 4);
    assert.ok(m.parts.length >= 60, sp + ' poucas partes: ' + m.parts.length);
    for (const p of m.parts) {
      assert.ok(p.material === 'wood' || p.material === 'leaf');
      assert.strictEqual(p.material === 'leaf', p.kind === 'leaves');
      assert.ok(p.hp > 0 && p.maxHp === p.hp && p.alive === true);
      if (p.parentId) { assert.ok(ids.has(p.parentId)); assert.ok(m.byId[p.parentId].children.includes(p.id)); } else assert.strictEqual(p.id, 'trunk');
      if (p.kind === 'leaves') assert.ok(p.cards.length >= 3);
      else assert.ok(p.pts.length >= 3 && p.pts.length === p.radii.length);
    }
  }
});

test('arvore: LODs reduzem triangulos e todo indice aponta para vertice valido', () => {
  const m = T.buildLods(T.generate(5, { species: 'oak' }));
  const s = T.stats(m);
  assert.ok(s.tris[0] > s.tris[1] && s.tris[1] > s.tris[2], 'tris por LOD ' + s.tris);
  assert.ok(s.tris[0] < 15000, 'LOD0 leve: ' + s.tris[0]);
  for (const lod of m.lods) for (const k of ['wood', 'leaf']) {
    const nv = lod[k].position.length / 3;
    assert.strictEqual(lod[k].sway.length, nv * 4);
    assert.strictEqual(lod[k].color.length, nv * 3);
    for (const i of lod[k].index) assert.ok(i < nv);
    for (const n of lod[k].normal) assert.ok(Number.isFinite(n));
  }
  // pesos de balanco: tronco quase fixo, folhas rapidas
  const trunk = m.byId.trunk, rg = trunk.ranges[0], leaf = T.findParts(m, { kind: 'leaves' })[0], lr = leaf.ranges[0];
  let tmax = 0, lflut = 0;
  for (let v = rg.v0; v < rg.v0 + rg.vn; v++) tmax = Math.max(tmax, m.lods[0].wood.sway[v * 4]);
  for (let v = lr.v0; v < lr.v0 + lr.vn; v++) lflut = Math.max(lflut, m.lods[0].leaf.sway[v * 4 + 1]);
  assert.ok(tmax < 0.4, 'tronco quase fixo: ' + tmax);
  assert.strictEqual(lflut, 1);
});

test('arvore: removePart zera indices nos 3 LODs e remove filhos em cascata', () => {
  const m = T.buildLods(T.generate(11, { species: 'oak' }));
  const br = T.findParts(m, { kind: 'branch', level: 1 })[0];
  const expected = []; (function walk(id) { expected.push(id); m.byId[id].children.forEach(walk); })(br.id);
  assert.ok(expected.length > 3);
  const before = T.stats(m);
  const removed = T.removePart(m, br.id);
  assert.deepStrictEqual(removed.map((p) => p.id).sort(), expected.slice().sort());
  for (const p of removed) {
    assert.strictEqual(p.alive, false);
    for (let lod = 0; lod < 3; lod++) {
      const rg = p.ranges[lod]; if (!rg) continue;
      const idx = m.lods[lod][rg.m].index;
      for (let i = rg.i0; i < rg.i0 + rg.in; i++) assert.strictEqual(idx[i], 0);
    }
  }
  assert.strictEqual(T.stats(m).alive, before.alive - expected.length);
  assert.strictEqual(m.byId.trunk.alive, true);
  assert.deepStrictEqual(T.removePart(m, br.id), [], 'remover duas vezes nao faz nada');
  // partes vizinhas intactas (indices nao zerados)
  const other = T.findParts(m, { kind: 'branch', level: 1, alive: true })[0];
  const rg = other.ranges[0], idx = m.lods[0].wood.index;
  assert.ok(Array.from(idx.subarray(rg.i0, rg.i0 + rg.in)).some((i) => i !== 0));
});

test('arvore: remover o tronco derruba tudo; dano acumulado remove ao zerar hp', () => {
  const m = T.buildLods(T.generate(3, { species: 'birch' }));
  const leaf = T.findParts(m, { kind: 'leaves' })[0];
  assert.deepStrictEqual(T.damagePart(m, leaf.id, leaf.maxHp / 2), []);
  assert.strictEqual(leaf.state, 'damaged');
  assert.strictEqual(T.damagePart(m, leaf.id, leaf.maxHp).length, 1);
  assert.strictEqual(leaf.alive, false);
  T.removePart(m, 'trunk');
  assert.strictEqual(T.stats(m).alive, 0);
});

test('arvore: queimar folhas escurece e remove apenas folhas', () => {
  const m = T.buildLods(T.generate(9, { species: 'oak' }));
  const leaves = T.findParts(m, { kind: 'leaves' }).length, wood = T.findParts(m, { kind: 'branch' }).length;
  const n = T.burnLeaves(m, 1, 0);
  assert.strictEqual(n, leaves);
  let removed = [];
  for (let i = 0; i < 400 && m.burning.length; i++) removed = removed.concat(T.updateBurn(m, 0.05, { spread: 1.2 }));
  assert.strictEqual(m.burning.length, 0);
  assert.strictEqual(removed.length, leaves);
  assert.ok(removed.every((p) => p.kind === 'leaves'));
  assert.strictEqual(T.findParts(m, { kind: 'branch', alive: true }).length, wood);
  assert.strictEqual(T.findParts(m, { kind: 'leaves', alive: true }).length, 0);
});

test('flores: 4 especies com malha propria e dados validos', () => {
  assert.deepStrictEqual(F.FLOWER_SPECIES.slice().sort(), ['arcane', 'bluebell', 'daisy', 'lily']);
  const tris = {};
  for (const sp of F.FLOWER_SPECIES) {
    const d = require(path.join(lib, 'foliage-flowers.js')).speciesData(sp, 1);
    const nv = d.position.length / 3;
    assert.ok(nv > 60 && d.index.length > 200, sp);
    for (const i of d.index) assert.ok(i < nv);
    tris[sp] = d.index.length;
    if (sp === 'arcane') assert.ok(d.sway.some((v, i) => i % 4 === 3 && v > 0), 'arcana emissiva (sway.w)');
  }
  assert.strictEqual(new Set(Object.values(tris)).size, 4, 'malhas distintas');
});

test('grama: lamina com 3-5 segmentos, base presa, ponta curva e biomas', () => {
  const G = require(path.join(lib, 'foliage-grass.js'));
  for (const segs of [3, 4, 5]) {
    const d = G.bladeData(segs), nv = d.position.length / 3;
    assert.strictEqual(nv, segs * 2 + 1);
    assert.strictEqual(d.sway[0], 0); // base presa
    assert.strictEqual(d.sway[(nv - 1) * 4], 1); // ponta livre
    assert.ok(d.position[(nv - 1) * 3 + 2] > 0.2, 'curvatura na ponta');
  }
  for (const b of ['meadow', 'forest', 'swamp', 'desert', 'snow', 'volcanic', 'arcane']) assert.ok(G.BIOMES[b].h[1] > G.BIOMES[b].h[0]);
});

test('vento: uniforms compartilhados, empurradores com retorno suave e vento externo', () => {
  class V4 { constructor(x = 0, y = 0, z = 0, w = 0) { this.set(x, y, z, w); } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } }
  const { Wind } = require(path.join(lib, 'foliage-wind.js'));
  const w = new Wind({ Vector4: V4 }, { angle: 0, strength: 0.7 });
  assert.strictEqual(w.uniforms.uPush.value.length, 4);
  w.setPusher(0, 3, 0, 4, 1.5, true);
  for (let i = 0; i < 30; i++) w.update(1 / 60);
  assert.ok(w.uniforms.uPushK.value.x > 0.9);
  assert.ok(Math.abs(w.uniforms.uPush.value[0].x - 3) < 0.3);
  w.clearPusher(0);
  w.update(0.2); const k1 = w.uniforms.uPushK.value.x;
  assert.ok(k1 > 0.3 && k1 < 0.95, 'retorno gradual: ' + k1);
  for (let i = 0; i < 300; i++) w.update(1 / 30);
  assert.strictEqual(w.uniforms.uPushK.value.x, 0);
  const out = { x: 0, y: 0, z: 0 };
  w.sample(out, 0, 0, 0);
  assert.ok(Number.isFinite(out.x) && out.x > 0, 'vento sopra em +x');
  w.external = { sample: () => ({ x: 0, y: 0, z: 2 }) };
  w.update(0.016);
  assert.ok(Math.abs(w.uniforms.uWindA.value.y - 1) < 1e-6 && w.uniforms.uWindA.value.z > 1.9);
});
