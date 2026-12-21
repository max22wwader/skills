'use strict';
// Gerador procedural de ESQUELETO (sem Three): hierarquia de ossos em pose de repouso (em pé), para 2 arquétipos:
//   'quad' = quadrúpede (digitígrado ou ungulado, conforme parâmetros das pernas) e 'bird' = ave (2 pernas + 2 asas).
// Saída: lista de ossos com posição de repouso em coordenadas do corpo (Y cima, Z frente, X esquerda; solo em y=0),
// pernas de 3 segmentos (coxa/canela/metatarso; o pé é a ponta do 3º osso) resolvidas por IK 2 ossos, asas (3 ossos), cauda, pescoço, orelhas.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./creature-math.js'));
  else (root.AethLib = root.AethLib || {}).creatureRig = factory(root.AethLib.creatureMath);
})(typeof self !== 'undefined' ? self : this, function (M) {
  // Limites plausíveis (rad). pitch: + = baixa o nariz (rotação em X); yaw: + = vira para a esquerda (em Y); roll em Z.
  const LIMITS = {
    root: { pitch: [-0.5, 0.5], yaw: [-0.3, 0.3], roll: [-0.35, 0.35] },
    spine: { pitch: [-0.32, 0.4], yaw: [-0.35, 0.35], roll: [-0.2, 0.2] },
    neck: { pitch: [-0.7, 0.75], yaw: [-0.8, 0.8], roll: [-0.3, 0.3] },
    head: { pitch: [-0.75, 0.8], yaw: [-0.95, 0.95], roll: [-0.4, 0.4] },
    tail: { pitch: [-0.9, 0.9], yaw: [-0.9, 0.9], roll: [-0.3, 0.3] },
    ear: { pitch: [-0.6, 0.6], yaw: [-0.5, 0.5], roll: [-0.6, 0.6] },
    // pernas (IK): ângulo interno do joelho/cotovelo entre os 2 primeiros ossos
    legInterior: [0.35, 3.1],
    // asas (FK): abertura em Z/Y
    wing: { pitch: [-1.2, 1.2], yaw: [-1.6, 1.6], roll: [-1.4, 1.4] },
  };
  const limitKey = (name) => (name === 'root' ? 'root' : /^spine/.test(name) ? 'spine' : /^neck/.test(name) ? 'neck' : name === 'head' ? 'head' : /^tail/.test(name) ? 'tail' : /^ear/.test(name) ? 'ear' : /^w[LR]/.test(name) ? 'wing' : null);

  function buildRig(P, archetype) {
    return archetype === 'bird' ? buildBird(P) : buildQuad(P);
  }

  function finish(bones, legs, wings, extra) {
    const index = {}, pos = {};
    bones.forEach((b, i) => { index[b.name] = i; pos[b.name] = b.pos; });
    // cauda de cada osso: posição do primeiro filho; folha usa b.tail
    bones.forEach((b) => {
      const kids = bones.filter((k) => k.parent === b.name && k.group === b.group);
      const kid = kids[0] || bones.filter((k) => k.parent === b.name && k.group !== 'leg' && k.group !== 'wing' && k.group !== 'ear')[0];
      b.end = b.tail || (kid ? kid.pos : M.add(b.pos, [0, 0, 0.05]));
      b.restDir = M.norm(M.sub(b.end, b.pos));
      b.length = M.len(M.sub(b.end, b.pos));
    });
    return Object.assign({ bones, index, pos, legs, wings: wings || [], limits: LIMITS }, extra);
  }

  function legPlan(side, hip, footXZ, spec, hh, pole) {
    const foot = [footXZ[0], 0, footXZ[1]];
    const pastern = M.norm([0, -1, spec.pastern]);
    const l3 = hh * spec.m;
    const wristT = M.sub(foot, M.mul(pastern, l3));
    const D = M.len(M.sub(wristT, hip));
    const S = D / spec.flex;
    const lens = [S * spec.ratioU, S * (1 - spec.ratioU), l3];
    const sol = M.solveLeg(hip, foot, lens, pastern, pole, { minInterior: LIMITS.legInterior[0], maxInterior: LIMITS.legInterior[1] });
    return { lens, pastern, pole, hip, knee: sol.knee, wrist: sol.wrist, foot, maxReach: lens[0] + lens[1] };
  }

  function buildQuad(P) {
    const bones = [];
    const hipH = P.hipH, L = P.bodyLen, rise = P.chestRise || 0;
    const root = [0, hipH, 0], s1 = [0, hipH + rise * 0.5 + (P.sag || 0), L * 0.5], s2 = [0, hipH + rise, L];
    bones.push({ name: 'root', parent: null, pos: root, group: 'spine' });
    bones.push({ name: 'spine1', parent: 'root', pos: s1, group: 'spine' });
    bones.push({ name: 'spine2', parent: 'spine1', pos: s2, group: 'spine' });
    // pescoço e cabeça
    let p = s2, prev = 'spine2';
    P.neck.forEach((o, i) => { p = M.add(p, o); const n = 'neck' + (i + 1); bones.push({ name: n, parent: prev, pos: p, group: 'neck' }); prev = n; });
    const hp = M.add(p, [0, P.head.up, P.head.fwd]);
    bones.push({ name: 'head', parent: prev, pos: hp, group: 'neck', tail: M.add(hp, [0, -P.head.drop, P.head.len]) });
    // orelhas (ossos FK), filhas da cabeça
    if (P.ears) for (const s of [1, -1]) {
      const e = M.add(hp, [s * P.ears.x, P.ears.y, P.ears.z]);
      bones.push({ name: s > 0 ? 'earL' : 'earR', parent: 'head', pos: e, group: 'ear', tail: M.add(e, [s * (P.ears.out || 0.02), P.ears.len, -(P.ears.back || 0)]) });
    }
    // cauda
    const T = P.tail;
    let tp = M.add(root, T.start), tprev = 'root';
    for (let i = 0; i < T.n; i++) {
      const nm = 'tail' + (i + 1);
      bones.push({ name: nm, parent: tprev, pos: tp, group: 'tail', tail: i === T.n - 1 ? M.add(tp, [0, -T.len / T.n * T.droop, -T.len / T.n]) : null });
      tp = M.add(tp, [0, -T.len / T.n * T.droop, -T.len / T.n]); tprev = nm;
    }
    // pernas
    const legs = [];
    const mk = (id, side, fore) => {
      const sp = fore ? P.fore : P.hind;
      const hipPos = fore ? [side * P.shX, s2[1] - (P.shDrop != null ? P.shDrop : 0.05), s2[2]] : [side * P.hipX, hipH - (P.hipDrop != null ? P.hipDrop : 0.04), 0];
      const footXZ = [side * (fore ? P.shX + (P.footOutF || 0) : P.hipX + (P.footOutH || 0)), (fore ? s2[2] : 0) + (sp.footZ || 0)];
      const plan = legPlan(side, hipPos, footXZ, sp, hipPos[1], fore ? [0, 0, -1] : [0, 0, 1]);
      const parent = fore ? 'spine2' : 'root';
      const names = [id + '1', id + '2', id + '3'];
      bones.push({ name: names[0], parent, pos: plan.hip, group: 'leg' });
      bones.push({ name: names[1], parent: names[0], pos: plan.knee, group: 'leg' });
      bones.push({ name: names[2], parent: names[1], pos: plan.wrist, group: 'leg', tail: plan.foot });
      legs.push(Object.assign({ id, side, fore, bones: names, parent, r: sp.r, restFoot: plan.foot, spec: sp }, plan));
    };
    mk('FL', 1, true); mk('FR', -1, true); mk('HL', 1, false); mk('HR', -1, false);
    return finish(bones, legs, [], { archetype: 'quad', params: P, standHip: hipH });
  }

  function buildBird(P) {
    const bones = [];
    const hipH = P.hipH, L = P.bodyLen, rise = P.chestRise;
    const root = [0, hipH, 0], s1 = [0, hipH + rise * 0.5, L * 0.5], s2 = [0, hipH + rise, L];
    bones.push({ name: 'root', parent: null, pos: root, group: 'spine' });
    bones.push({ name: 'spine1', parent: 'root', pos: s1, group: 'spine' });
    bones.push({ name: 'spine2', parent: 'spine1', pos: s2, group: 'spine' });
    let p = s2, prev = 'spine2';
    P.neck.forEach((o, i) => { p = M.add(p, o); const n = 'neck' + (i + 1); bones.push({ name: n, parent: prev, pos: p, group: 'neck' }); prev = n; });
    const hp = M.add(p, [0, P.head.up, P.head.fwd]);
    bones.push({ name: 'head', parent: prev, pos: hp, group: 'neck', tail: M.add(hp, [0, -P.head.drop, P.head.len]) });
    // cauda de penas: 2 ossos
    const T = P.tail;
    let tp = M.add(root, T.start), tprev = 'root';
    for (let i = 0; i < T.n; i++) {
      const nm = 'tail' + (i + 1), nx = M.add(tp, [0, -T.len / T.n * T.droop, -T.len / T.n]);
      bones.push({ name: nm, parent: tprev, pos: tp, group: 'tail', tail: i === T.n - 1 ? nx : null });
      tp = nx; tprev = nm;
    }
    // asas dobradas junto ao corpo (pose de repouso) e direções abertas (referencial do tórax = spine2)
    const wings = [];
    for (const side of [1, -1]) {
      const id = side > 0 ? 'wL' : 'wR', W = P.wing;
      const sh = [side * W.x, s2[1] + W.y, s2[2] + W.z];
      const el = M.add(sh, [side * W.fold[0][0], W.fold[0][1], W.fold[0][2]]);
      const wr = M.add(el, [side * W.fold[1][0], W.fold[1][1], W.fold[1][2]]);
      const tip = M.add(wr, [side * W.fold[2][0], W.fold[2][1], W.fold[2][2]]);
      bones.push({ name: id + '1', parent: 'spine2', pos: sh, group: 'wing' });
      bones.push({ name: id + '2', parent: id + '1', pos: el, group: 'wing' });
      bones.push({ name: id + '3', parent: id + '2', pos: wr, group: 'wing', tail: tip });
      const lens = [M.len(M.sub(el, sh)), M.len(M.sub(wr, el)), M.len(M.sub(tip, wr))];
      wings.push({ id, side, bones: [id + '1', id + '2', id + '3'], lens, foldDirs: [M.norm(M.sub(el, sh)), M.norm(M.sub(wr, el)), M.norm(M.sub(tip, wr))] });
    }
    // pernas (hip escondido no corpo)
    const legs = [];
    for (const side of [1, -1]) {
      const id = side > 0 ? 'LL' : 'LR', sp = P.leg;
      const hipPos = [side * P.hipX, hipH - (P.hipDrop || 0.01), P.hipZ || 0.02];
      const plan = legPlan(side, hipPos, [side * P.hipX, (P.hipZ || 0.02) + (sp.footZ || 0.02)], sp, hipPos[1], [0, 0, 1]);
      const names = [id + '1', id + '2', id + '3'];
      bones.push({ name: names[0], parent: 'root', pos: plan.hip, group: 'leg' });
      bones.push({ name: names[1], parent: names[0], pos: plan.knee, group: 'leg' });
      bones.push({ name: names[2], parent: names[1], pos: plan.wrist, group: 'leg', tail: plan.foot });
      legs.push(Object.assign({ id, side, fore: false, bones: names, parent: 'root', r: sp.r, restFoot: plan.foot, spec: sp }, plan));
    }
    return finish(bones, legs, wings, { archetype: 'bird', params: P, standHip: hipH });
  }

  return { LIMITS, limitKey, buildRig, legPlan };
});
