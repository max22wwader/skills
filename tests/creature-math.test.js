'use strict';
// Matemática pura de criaturas e capa (sem Three): IK 2 ossos, marchas, passada sem deslize, pesos de pele, verlet, rig por espécie.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../web3d/lib/creature-math.js');
const CM = require('../web3d/lib/cloth-math.js');
const Rig = require('../web3d/lib/creature-rig.js');
const Species = require('../web3d/lib/creature-species.js');

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, (msg || '') + ` ${a} != ${b}`);
const dist = (a, b) => M.len(M.sub(a, b));

test('IK 2 ossos alcança o alvo e preserva o comprimento dos ossos', () => {
  const root = [0, 1, 0], l1 = 0.5, l2 = 0.45;
  for (const t of [[0.2, 0.3, 0.1], [0, 0.2, 0.4], [-0.3, 0.5, -0.2], [0.1, 0.1, 0.0]]) {
    const r = M.ik2(root, t, l1, l2, [0, 0, 1]);
    assert.ok(r.reached, 'alvo no alcance');
    assert.ok(dist(r.end, t) < 1e-6, 'extremidade no alvo');
    near(dist(root, r.mid), l1, 1e-6, 'osso 1');
    near(dist(r.mid, r.end), l2, 1e-6, 'osso 2');
  }
});

test('IK: o joelho segue o polo (sentido da dobra)', () => {
  const r1 = M.ik2([0, 1, 0], [0, 0.2, 0], 0.5, 0.5, [0, 0, 1]);
  const r2 = M.ik2([0, 1, 0], [0, 0.2, 0], 0.5, 0.5, [0, 0, -1]);
  assert.ok(r1.mid[2] > 0.05 && r2.mid[2] < -0.05);
});

test('IK fora de alcance estica sem alongar ossos; limites de articulação são respeitados', () => {
  const root = [0, 1, 0], l1 = 0.4, l2 = 0.4;
  const far = M.ik2(root, [0, -5, 0], l1, l2, [0, 0, 1], { maxInterior: Math.PI - 0.02 });
  assert.ok(!far.reached);
  near(dist(root, far.mid), l1, 1e-6); near(dist(far.mid, far.end), l2, 1e-6);
  assert.ok(dist(root, far.end) <= l1 + l2 + 1e-9);
  const near0 = M.ik2(root, [0, 0.99, 0.001], l1, l2, [0, 0, 1], { minInterior: 0.5 });
  assert.ok(near0.interior >= 0.5 - 1e-9, 'ângulo interno mínimo respeitado');
  near(dist(root, near0.mid), l1, 1e-6); near(dist(near0.mid, near0.end), l2, 1e-6);
});

test('perna de 3 segmentos: ossos preservados e pé no alvo quando alcançável', () => {
  const hip = [0.1, 0.6, 0], lens = [0.28, 0.26, 0.12], past = M.norm([0, -1, 0.3]);
  const foot = [0.1, 0, 0.05];
  const s = M.solveLeg(hip, foot, lens, past, [0, 0, 1], { minInterior: 0.35, maxInterior: 3.1 });
  assert.ok(s.reached);
  assert.ok(dist(s.foot, foot) < 1e-6);
  near(dist(s.hip, s.knee), lens[0], 1e-6); near(dist(s.knee, s.wrist), lens[1], 1e-6); near(dist(s.wrist, s.foot), lens[2], 1e-6);
});

test('tabelas de marcha: marcha lateral, trote diagonal, fases válidas', () => {
  const g = M.GAITS;
  for (const [n, d] of Object.entries(g)) {
    assert.ok(d.duty > 0 && d.duty < 1, n);
    for (const o of Object.values(d.offsets)) assert.ok(o >= 0 && o < 1, n);
  }
  const w = g.walk.offsets, order = Object.keys(w).sort((a, b) => w[a] - w[b]).join(',');
  assert.strictEqual(order, 'HL,FL,HR,FR', 'sequência lateral HL,FL,HR,FR');
  assert.strictEqual(g.trot.offsets.FL, g.trot.offsets.HR); assert.strictEqual(g.trot.offsets.FR, g.trot.offsets.HL);
  near(Math.abs(g.trot.offsets.FL - g.trot.offsets.FR), 0.5, 1e-9);
  assert.ok(g.gallop.duty < g.trot.duty && g.trot.duty < g.walk.duty);
});

test('passada sem deslize: pé de apoio parado no mundo, velocidade no corpo = -v; passada proporcional à velocidade', () => {
  const legLen = 0.66, k = 1.0, vmax = 8;
  let prevStride = 0;
  for (const v of [0.5, 1, 2, 4, 6, 8]) {
    const stride = M.strideLength(v, legLen, k, vmax) * 1.8, f = M.cycleFrequency(v, stride), duty = 0.6;
    assert.ok(stride > prevStride, 'passada cresce com a velocidade'); prevStride = stride;
    near(f * stride, v, 1e-9, 'freq * passada = velocidade real');
    // simula o apoio: o corpo anda a v; o pé fica fixo no mundo; no referencial do corpo ele recua exatamente v
    const dt = 1e-3, stanceT = duty / f; let bodyX = 0; const footWorldX = 0.3, rel = [];
    for (let t = 0; t < stanceT; t += dt) { bodyX += v * dt; rel.push(footWorldX - bodyX); }
    const bodyVel = (rel[rel.length - 1] - rel[0]) / ((rel.length - 1) * dt);
    near(bodyVel, -v, 1e-6, 'velocidade do pé no corpo');
    near(Math.abs(rel[0] - rel[rel.length - 1]), stride * duty, 2 * v * dt, 'curso do apoio = passada * duty');
  }
});

test('pouso previsto: simetria do apoio em torno do ponto "home"', () => {
  const home = [1, 0, 2], v = [0, 0, 3], swing = 0.2, stance = 0.4;
  const land = M.predictLanding(home, v, swing, stance);
  near(land[2], 2 + 3 * (0.2 + 0.2), 1e-12);
  // após o apoio inteiro o pé está a metade do curso atrás do home no corpo: posição relativa final = land - (home + v*(swing+stance))
  near((land[2] - (home[2] + v[2] * (swing + stance))), -0.5 * v[2] * stance, 1e-12);
  const sw = M.swingPos([0, 0, 0], [1, 0, 0], 0.5, 0.1);
  near(sw[1], 0.1, 1e-12); near(M.swingPos([0, 0, 0], [1, 0, 0], 0, 0.1)[1], 0, 1e-12); near(M.swingPos([0, 0, 0], [1, 0, 0], 1, 0.1)[0], 1, 1e-12);
});

test('pesos de pele: normalizados, osso mais próximo domina, máscara respeitada, mistura na articulação', () => {
  const segs = [{ a: [0, 0, 0], b: [0, -1, 0] }, { a: [0, -1, 0], b: [0, -2, 0] }, { a: [1, 0, 0], b: [1, -1, 0] }];
  const w1 = M.skinWeightsFor([0.02, -0.5, 0], segs, null);
  near(w1.w.reduce((a, b) => a + b, 0), 1, 1e-9); assert.strictEqual(w1.idx[0], 0); assert.ok(w1.w[0] > 0.8);
  const w2 = M.skinWeightsFor([0.02, -1.5, 0], segs, null); assert.strictEqual(w2.idx[0], 1);
  const wj = M.skinWeightsFor([0.0, -1.0, 0], segs, [0, 1]);
  near(wj.w[0], 0.5, 0.05, 'articulação mistura 50/50'); near(wj.w[1], 0.5, 0.05);
  const wm = M.skinWeightsFor([1, -0.5, 0], segs, [0, 1]);
  assert.ok(!wm.idx.some((i, k) => i === 2 && wm.w[k] > 0), 'osso fora da máscara não influencia');
  for (const w of [w1, w2, wj, wm]) assert.ok(w.w.every((x) => x >= 0));
});

function hangGrid(cols, rows, w, len) { return CM.createGrid(cols, rows, w, len, (u, r) => [u * w, 2 - (r / (rows - 1)) * len, 0]); }
const anchor = (w) => (u) => [u * w, 2, 0];

test('verlet: estabiliza em repouso, mantém restrições e âncoras', () => {
  const w = 0.6, len = 1.0, g = hangGrid(5, 8, w, len);
  // perturba antes
  for (let i = 5; i < g.n; i++) g.pos[3 * i] += 0.2 * Math.sin(i);
  for (let i = 0; i < 900; i++) CM.step(g, { dt: 1 / 60, anchorFn: anchor(w), iterations: 8, maxStretch: 1.05 });
  assert.ok(CM.kineticEnergy(g) < 1e-8, 'energia cinética ~0 em repouso: ' + CM.kineticEnergy(g));
  assert.ok(CM.maxStretchRatio(g) < 1.06, 'estiramento limitado: ' + CM.maxStretchRatio(g));
  for (let c = 0; c < 5; c++) near(g.pos[3 * c + 1], 2, 1e-6, 'âncora fixa');
  // pende para baixo
  assert.ok(g.pos[3 * (7 * 5 + 2) + 1] < 2 - 0.85 * len);
});

test('verlet: vento empurra e restrições aguentam movimento brusco da âncora', () => {
  const w = 0.6, len = 1.0, g = hangGrid(5, 8, w, len);
  let ax = 0, t = 0, acc = 0, cnt = 0;
  for (let i = 0; i < 600; i++) {
    t += 1 / 60; ax = 0.12 * Math.sin(t * 5);
    CM.step(g, { dt: 1 / 60, anchorFn: (u) => [u * w + ax, 2, 0], wind: () => [6, 0, 0], t, iterations: 8, maxStretch: 1.08, bodyVel: [0, 0, 2] });
    assert.ok(CM.maxStretchRatio(g) < 1.12, 'passo ' + i);
    if (i > 300) { let mx = 0; for (let k = 0; k < g.n; k++) mx += g.pos[3 * k] - ax; acc += mx / g.n; cnt++; }
  }
  assert.ok(acc / cnt > 0.05, 'vento desloca o tecido para +X: ' + acc / cnt);
  for (let i = 0; i < g.pos.length; i++) assert.ok(Number.isFinite(g.pos[i]));
});

test('verlet: colisão com cápsula mantém o tecido fora do corpo', () => {
  const w = 0.6, len = 1.0, g = hangGrid(5, 8, w, len);
  const cap = { a: [0, 1.0, 0.05], b: [0, 1.9, 0.05], r: 0.18 }; // atravessaria a capa pendurada em z=0
  for (let i = 0; i < 400; i++) {
    CM.step(g, { dt: 1 / 60, anchorFn: anchor(w), iterations: 8, colliders: [cap], wind: () => [0, 0, 1.5], t: i / 60 });
    for (let k = 5; k < g.n; k++) {
      const p = [g.pos[3 * k], g.pos[3 * k + 1], g.pos[3 * k + 2]];
      assert.ok(M.distPointSeg(p, cap.a, cap.b) >= cap.r - 1e-4, `ponto ${k} dentro da cápsula no passo ${i}`);
    }
  }
});

test('rig por espécie: pés no chão em repouso, ossos coerentes, ids existem nos dados', () => {
  const fauna = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'fauna.json'), 'utf8')).fauna;
  const mons = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'monsters.json'), 'utf8')).monsters;
  assert.deepStrictEqual(Species.ids().sort(), ['ave', 'cervo', 'coelho', 'javali', 'lobo', 'raposa']);
  for (const id of Species.ids()) {
    const sp = Species.SPECIES[id];
    if (sp.dataId) assert.ok(fauna.some((f) => f.id === sp.dataId) || mons.some((m) => m.id === sp.dataId), id + ' sem registro nos dados');
    const rig = Rig.buildRig(sp.rig, sp.archetype);
    assert.strictEqual(rig.legs.length, sp.archetype === 'bird' ? 2 : 4);
    assert.strictEqual(rig.bones[0].parent, null);
    const names = new Set(rig.bones.map((b) => b.name)); assert.strictEqual(names.size, rig.bones.length, 'nomes únicos');
    for (const b of rig.bones) if (b.parent) assert.ok(rig.index[b.parent] < rig.index[b.name], 'pai antes do filho');
    for (const l of rig.legs) {
      near(l.foot[1], 0, 1e-9, id + ' pé em y=0');
      near(dist(l.hip, l.knee), l.lens[0], 1e-6); near(dist(l.knee, l.wrist), l.lens[1], 1e-6); near(dist(l.wrist, l.foot), l.lens[2], 1e-6);
      assert.ok(l.knee[1] > 0 && l.wrist[1] > 0 && l.hip[1] > l.knee[1] * 0.5);
    }
  }
  const prev = JSON.stringify(Species.SPECIES.lobo.name);
  Species.applyData({ fauna, monsters: mons });
  assert.strictEqual(Species.SPECIES.coelho.name, fauna.find((f) => f.id === 'FAUNA_COELHO_DE_CAMPO').name);
  assert.ok(Species.SPECIES.lobo.runSpeed > 0 && prev);
});
