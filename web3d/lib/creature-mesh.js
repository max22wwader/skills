'use strict';
// Volume corporal low-poly como SkinnedMesh: esqueleto Three (Bone/Skeleton) a partir do rig e pesos de pele por proximidade aos ossos.
// Inclui a camada externa por espécie (pelo, orelhas, chifres, presas, penas, bico, cauda) como partes extras na mesma malha, cores por vértice.
// Requer THREE global (bundle three-lab2.min.js) e AethLib.creatureMath.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./creature-math.js'), require('./creature-rig.js'));
  else (root.AethLib = root.AethLib || {}).creatureMesh = factory(root.AethLib.creatureMath, root.AethLib.creatureRig);
})(typeof self !== 'undefined' ? self : this, function (M, Rig) {
  const T = () => (typeof THREE !== 'undefined' ? THREE : null);
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  const toLinear = (c) => c.map((v) => Math.pow(v, 2.2));

  // ---- sopa de triângulos ----
  function Soup(rig, rng) {
    const s = { P: [], C: [], I: [], A: [], rig, rng, segs: rig.bones.map((b) => ({ a: b.pos, b: b.end })) };
    s.allow = (names) => (names ? names.filter((n) => n in rig.index).map((n) => rig.index[n]) : null);
    const basis = (axis, upHint) => {
      const z = M.norm(axis); let x = M.cross(upHint || [0, 1, 0], z); if (M.len(x) < 1e-5) x = M.cross([1, 0, 0], z);
      x = M.norm(x); const y = M.cross(z, x); return { x, y, z };
    };
    // elipsoide (lon x lat). center, radii=[rx,ry,rz] no referencial (x,y,z) cujo z segue 'axis'.
    s.ellipsoid = (center, radii, col, o) => {
      o = o || {};
      const W = o.w || 7, H = o.h || 5, B = basis(o.axis || [0, 0, 1], o.up), top = toLinear(hex(col)), bot = toLinear(hex(o.bottom || col));
      const base = s.P.length / 3, allowed = s.allow(o.allowed);
      for (let j = 0; j <= H; j++) {
        const v = j / H, ph = Math.PI * v, sy = Math.cos(ph), r = Math.sin(ph);
        for (let i = 0; i <= W; i++) {
          const th = (i / W) * Math.PI * 2, nx = r * Math.cos(th), nz = r * Math.sin(th);
          const lx = nx * radii[0], ly = sy * radii[1], lz = nz * radii[2];
          const px = center[0] + B.x[0] * lx + B.y[0] * ly + B.z[0] * lz, py = center[1] + B.x[1] * lx + B.y[1] * ly + B.z[1] * lz, pz = center[2] + B.x[2] * lx + B.y[2] * ly + B.z[2] * lz;
          const wy = B.x[1] * nx + B.y[1] * sy + B.z[1] * nz;
          const t = M.smooth((wy + 0.55) / 1.1), sh = 0.94 + s.rng() * 0.1;
          s.P.push(px, py, pz); s.C.push(M.lerp(bot[0], top[0], t) * sh, M.lerp(bot[1], top[1], t) * sh, M.lerp(bot[2], top[2], t) * sh); s.A.push(allowed);
        }
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const a = base + j * (W + 1) + i, b = a + 1, c = a + W + 1, d = c + 1;
        if (j > 0) s.I.push(a, c, b); if (j < H - 1) s.I.push(b, c, d);
      }
    };
    // entre dois pontos: elipsoide alongado a->b com raios laterais rw (largura, na direção 'side' ~ X) e rh (espessura)
    s.along = (a, b, rw, rh, col, o) => {
      o = o || {};
      const mid = M.lerp3(a, b, 0.5), ax = M.sub(b, a), half = M.len(ax) / 2;
      s.ellipsoid(mid, [rw, rh, half], col, Object.assign({ axis: ax }, o));
    };
    // tronco de cone/tubo a->b com raios ra,rb e anéis intermediários
    s.tube = (a, b, ra, rb, col, o) => {
      o = o || {};
      const sides = o.sides || 6, rings = o.rings || 3, B = basis(M.sub(b, a), o.up), top = toLinear(hex(col)), bot = toLinear(hex(o.bottom || col));
      const base = s.P.length / 3, allowed = s.allow(o.allowed);
      for (let k = 0; k < rings; k++) {
        const t = k / (rings - 1), c = M.lerp3(a, b, t), r = M.lerp(ra, rb, t);
        for (let i = 0; i < sides; i++) {
          const th = (i / sides) * Math.PI * 2, cx = Math.cos(th), cy = Math.sin(th);
          const p = [c[0] + (B.x[0] * cx + B.y[0] * cy) * r, c[1] + (B.x[1] * cx + B.y[1] * cy) * r, c[2] + (B.x[2] * cx + B.y[2] * cy) * r];
          const wy = B.x[1] * cx + B.y[1] * cy, tt = M.smooth((wy + 0.7) / 1.4), sh = 0.94 + s.rng() * 0.1;
          s.P.push(p[0], p[1], p[2]); s.C.push(M.lerp(bot[0], top[0], tt) * sh, M.lerp(bot[1], top[1], tt) * sh, M.lerp(bot[2], top[2], tt) * sh); s.A.push(allowed);
        }
      }
      for (let k = 0; k < rings - 1; k++) for (let i = 0; i < sides; i++) {
        const a0 = base + k * sides + i, a1 = base + k * sides + (i + 1) % sides, b0 = a0 + sides, b1 = a1 + sides;
        s.I.push(a0, b0, a1, a1, b0, b1);
      }
      // tampas (leque)
      for (const [end, flip] of [[0, true], [1, false]]) {
        const c = end ? b : a, ci = s.P.length / 3, rr = end ? rb : ra, ringBase = base + (end ? (rings - 1) * sides : 0);
        s.P.push(c[0], c[1], c[2]); const cc = end ? top : bot; s.C.push(cc[0], cc[1], cc[2]); s.A.push(allowed);
        if (rr > 1e-5 || true) for (let i = 0; i < sides; i++) { const q0 = ringBase + i, q1 = ringBase + (i + 1) % sides; s.I.push(ci, flip ? q1 : q0, flip ? q0 : q1); }
      }
    };
    s.cone = (a, b, r, col, o) => s.tube(a, b, r, 0.0001, col, Object.assign({ rings: 2 }, o));
    return s;
  }

  // ---- construção do esqueleto Three e geometria ----
  function build(rig, sp, seed, colors) {
    const t = T(), rng = mulberry32((seed | 0) + 1234);
    const soup = Soup(rig, rng);
    const ctx = { rig, sp, soup, C: colors, rng, p: (n) => rig.pos[n], e: (n) => rig.bones[rig.index[n]].end, d: (n) => rig.bones[rig.index[n]].restDir, legs: rig.legs, bone: (n) => rig.bones[rig.index[n]] };
    quadOrBirdBody(ctx);
    (LAYERS[sp.layer] || (() => {}))(ctx);
    // pesos
    const n = soup.P.length / 3, idx = new Uint16Array(n * 4), wts = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const sw = M.skinWeightsFor([soup.P[3 * i], soup.P[3 * i + 1], soup.P[3 * i + 2]], soup.segs, soup.A[i]);
      for (let k = 0; k < 4; k++) { idx[4 * i + k] = sw.idx[k]; wts[4 * i + k] = sw.w[k]; }
    }
    const g = new t.BufferGeometry();
    g.setAttribute('position', new t.Float32BufferAttribute(soup.P, 3));
    g.setAttribute('color', new t.Float32BufferAttribute(soup.C, 3));
    g.setAttribute('skinIndex', new t.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new t.Float32BufferAttribute(wts, 4));
    g.setIndex(soup.I);
    g.computeBoundingSphere();
    // ossos
    const bones = rig.bones.map((b) => {
      const bn = new t.Bone(); bn.name = b.name;
      const pp = b.parent ? rig.pos[b.parent] : [0, 0, 0];
      bn.position.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]);
      return bn;
    });
    rig.bones.forEach((b, i) => { if (b.parent) bones[rig.index[b.parent]].add(bones[i]); });
    const mat = new t.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const mesh = new t.SkinnedMesh(g, mat);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    const skeleton = new t.Skeleton(bones);
    mesh.bind(skeleton, new t.Matrix4());
    mesh.frustumCulled = false; mesh.castShadow = true;
    return { mesh, skeleton, bones, vertexCount: n, triCount: soup.I.length / 3 };
  }

  // ---- corpo comum (torso, pescoço, cabeça, cauda, pernas) ----
  function quadOrBirdBody(c) {
    const { soup: S, rig, sp, C } = c, B = sp.body, col = C.top, bot = C.bottom, LK = sp.limbK || 1.3;
    const isBird = rig.archetype === 'bird';
    const torsoB = ['root', 'spine1', 'spine2'];
    const rootP = c.p('root'), s1 = c.p('spine1'), s2 = c.p('spine2');
    const axis = M.sub(s2, rootP);
    const bw = (B.pelvis[0] + B.chest[0]) * 0.5, bh = (B.pelvis[1] + B.chest[1]) * 0.5;
    S.ellipsoid(s1, [bw * 0.98, bh * 0.98, M.len(axis) * 0.5 + B.chest[2] * 0.55], col, { bottom: bot, axis, allowed: torsoB, w: 9, h: 7 });
    S.ellipsoid(M.add(rootP, [0, 0, -B.pelvis[2] * 0.05]), B.pelvis, col, { bottom: bot, axis, allowed: torsoB, w: 8, h: 6 });
    S.ellipsoid(M.add(s2, [0, -0.01, -B.chest[2] * 0.2]), B.chest, col, { bottom: bot, axis, allowed: torsoB, w: 8, h: 6 });
    // pescoço
    const n = rig.bones.filter((b) => b.group === 'neck' && b.name !== 'head').map((b) => b.name);
    const chain = ['spine2'].concat(n, ['head']);
    const rr = B.neckR;
    for (let i = 0; i < chain.length - 1; i++) {
      const a = c.p(chain[i]), b = c.p(chain[i + 1]);
      S.tube(i === 0 ? M.add(a, [0, 0, -0.03]) : a, b, rr[i] || rr[rr.length - 1], rr[i + 1] || rr[rr.length - 1], col, { bottom: bot, sides: 7, allowed: chain.slice(Math.max(0, i - 1)).concat(['spine2']) });
    }
    // cabeça
    const hp = c.p('head'), hd = c.d('head'), hl = c.bone('head').length, hb = ['neck' + n.length, 'head'].filter((x) => x in rig.index);
    S.ellipsoid(M.add(hp, M.mul(hd, hl * 0.28)), B.head, col, { bottom: bot, axis: hd, allowed: hb, w: 8, h: 6 });
    if (B.snout) {
      S.ellipsoid(M.add(hp, M.mul(hd, hl * 0.72)), B.snout, col, { bottom: bot, axis: hd, allowed: hb, w: 7, h: 5 });
      S.ellipsoid(M.add(hp, M.mul(hd, hl * 0.98)), [B.snout[0] * 0.5, B.snout[1] * 0.55, B.snout[1] * 0.5], C.nose, { axis: hd, allowed: hb, w: 6, h: 4 });
    }
    // olhos
    for (const side of [1, -1]) S.ellipsoid(M.add(hp, [side * B.head[0] * 0.86, B.head[1] * 0.28, hl * 0.4]), [0.014 + B.head[0] * 0.14, 0.014 + B.head[0] * 0.14, 0.012 + B.head[0] * 0.1], C.eye, { allowed: hb, w: 5, h: 4 });
    // cauda
    const tails = rig.bones.filter((b) => b.group === 'tail').map((b) => b.name);
    const tcol = C.tail || col;
    tails.forEach((nm, i) => {
      const a = c.p(nm), b = c.e(nm), w = (sp.tailR || (isBird ? 0.02 : 0.04)) * (1 - i / (tails.length + 1));
      if (!isBird) S.tube(a, b, w, w * 0.78, tcol, { sides: 6, bottom: bot, allowed: ['root'].concat(tails.slice(Math.max(0, i - 1), i + 2)) });
    });
    // pernas
    for (const L of rig.legs) {
      const [b1, b2, b3] = L.bones, r = L.r.map((x) => x * LK), hoof = sp.hoof || sp.layer === 'deer' || sp.layer === 'boar';
      const lc = L.fore || isBird ? col : col;
      const attach = [L.parent, b1, b2];
      // músculo (coxa/ombro): elipsoide afunilado a partir do quadril
      const mAxis = M.sub(L.knee, L.hip);
      S.along(M.add(L.hip, M.mul(mAxis, -0.04)), M.add(L.hip, M.mul(mAxis, 0.78)), r[0] * (isBird ? 1.4 : 1.55), r[0] * (L.fore ? 1.2 : 1.4), lc, { bottom: bot, allowed: attach, w: 7, h: 5, up: [1, 0, 0] });
      S.tube(L.hip, L.knee, r[0] * 0.8, r[1], lc, { sides: 6, allowed: attach, bottom: bot });
      S.tube(L.knee, L.wrist, r[1], r[2], hoof ? C.top : lc, { sides: 6, allowed: [b1, b2, b3], bottom: hoof ? C.top : bot });
      S.ellipsoid(L.knee, [r[1] * 1.05, r[1] * 1.05, r[1] * 1.05], lc, { allowed: [b1, b2], w: 5, h: 4 });
      const lowCol = sp.legDark ? C.dark : (hoof ? C.top : lc);
      S.tube(L.wrist, L.foot, r[2], r[3] * (hoof ? 0.8 : 0.9), lowCol, { sides: 6, allowed: [b2, b3], bottom: lowCol });
      if (isBird) continue;
      if (hoof) S.cone(M.add(L.foot, [0, r[3] * 1.5, -r[3] * 0.4]), M.add(L.foot, [0, 0.0, r[3] * 0.5]), r[3] * 1.15, C.dark, { sides: 6, rings: 2, allowed: [b2, b3] });
      else S.ellipsoid(M.add(L.foot, [0, r[3] * 0.55, r[3] * 0.9]), [r[3] * 1.05, r[3] * 0.62, r[3] * 1.9], lowCol, { allowed: [b2, b3], w: 6, h: 4 });
    }
  }

  // ---- camadas por espécie ----
  const LAYERS = {
    wolf(c) {
      const { soup: S, C, sp } = c, rig = c.rig, hb = ['neck1', 'neck2', 'head'], rng = c.rng;
      // juba/gola de pelos no pescoço e ombros (placas cônicas)
      const n1 = c.p('neck1'), s2 = c.p('spine2');
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, bx = Math.cos(a), by = Math.sin(a);
        const base = M.add(M.lerp3(s2, n1, 0.55), [bx * 0.075, by * 0.085, 0.0]);
        S.cone(base, M.add(base, [bx * 0.03, by * 0.03 - 0.075, -0.07]), 0.04, C.accent, { sides: 4, rings: 2, allowed: ['spine2', 'neck1', 'neck2'] });
      }
      // manto escuro nas costas
      S.along(M.add(c.p('root'), [0, 0.1, 0.05]), M.add(s2, [0, 0.12, 0.0]), 0.08, 0.045, C.dark, { allowed: ['root', 'spine1', 'spine2'], w: 6, h: 4 });
      // bochechas
      const hp = c.p('head');
      for (const side of [1, -1]) S.cone(M.add(hp, [side * 0.06, -0.03, 0.05]), M.add(hp, [side * 0.1, -0.07, -0.04]), 0.035, C.accent, { sides: 4, rings: 2, allowed: hb });
      earsCones(c, C.top, C.dark, 0.032);
      tailTuft(c, C.dark, 0.05);
      tailFur(c, 0.058, C.top, C.dark);
    },
    fox(c) {
      const { soup: S, C } = c;
      tailFur(c, 0.075, C.top, C.accent);
      earsCones(c, C.top, C.dark, 0.032);
      const hp = c.p('head'), hb = ['neck2', 'head'];
      for (const side of [1, -1]) S.cone(M.add(hp, [side * 0.035, -0.02, 0.04]), M.add(hp, [side * 0.07, -0.05, -0.03]), 0.025, C.accent, { sides: 4, rings: 2, allowed: hb });
      // peito branco
      S.ellipsoid(M.add(c.p('spine2'), [0, -0.07, 0.02]), [0.05, 0.06, 0.07], C.accent, { allowed: ['spine2', 'spine1'], w: 6, h: 4 });
      for (const L of c.legs) S.tube(L.wrist, L.foot, L.r[2] * 1.02, L.r[3], C.dark, { sides: 6, allowed: [L.bones[1], L.bones[2]] });
    },
    deer(c) {
      const { soup: S, C, rng } = c, hp = c.p('head'), hb = ['neck2', 'head'];
      earsCones(c, C.top, C.accent, 0.034);
      // galhada: haste principal + pontas, 2 lados
      const ant = c.sp.antler != null ? c.sp.antler : 1, tines = 2 + Math.round(ant * 2);
      for (const side of [1, -1]) {
        let p = M.add(hp, [side * 0.035, 0.065, -0.01]);
        const dirs = [[side * 0.5, 0.8, -0.35], [side * 0.35, 0.75, 0.1], [side * 0.1, 0.5, 0.7]];
        let prev = p;
        for (let k = 0; k < 3; k++) {
          const nxt = M.add(prev, M.mul(M.norm(dirs[k]), 0.17 * (0.75 + ant * 0.25)));
          S.tube(prev, nxt, 0.02 * (1 - k * 0.2), 0.016 * (1 - k * 0.2), C.horn, { sides: 5, rings: 2, allowed: ['head'] });
          for (let j = 0; j < Math.max(1, tines - 1 - k); j++) { const tp = M.lerp3(prev, nxt, 0.3 + j * 0.35); S.cone(tp, M.add(tp, [side * 0.05, 0.12, 0.07 * (j % 2 ? -1 : 1)]), 0.013, k === 2 ? C.glow : C.horn, { sides: 4, rings: 2, allowed: ['head'] }); }
          prev = nxt;
        }
        S.cone(prev, M.add(prev, [side * 0.02, 0.1, 0.05]), 0.013, C.glow, { sides: 4, rings: 2, allowed: ['head'] });
      }
      // mancha branca na garupa e cauda, manchas no dorso
      S.ellipsoid(M.add(c.p('root'), [0, 0.02, -0.17]), [0.09, 0.1, 0.045], C.accent, { allowed: ['root', 'tail1'], w: 6, h: 4 });
      for (let i = 0; i < 7; i++) {
        const t = rng(), p = M.add(M.lerp3(c.p('root'), c.p('spine2'), 0.1 + t * 0.8), [(rng() - 0.5) * 0.18, 0.165, 0]);
        S.ellipsoid(p, [0.022, 0.008, 0.022], C.bottom, { allowed: ['root', 'spine1', 'spine2'], w: 5, h: 3 });
      }
      tailTuft(c, C.accent, 0.045);
    },
    boar(c) {
      const { soup: S, C, rng } = c, hp = c.p('head'), hd = c.d('head'), hb = ['neck2', 'head'];
      earsCones(c, C.top, C.dark, 0.035);
      // presas
      for (const side of [1, -1]) {
        const b = M.add(hp, M.add(M.mul(hd, 0.3), [side * 0.055, -0.07, 0]));
        S.cone(b, M.add(b, [side * 0.045, 0.07, 0.07]), 0.016, C.horn, { sides: 5, rings: 2, allowed: hb });
      }
      // disco do focinho
      S.ellipsoid(M.add(hp, M.mul(hd, 0.34 * 1.0)), [0.05, 0.045, 0.02], C.nose, { axis: hd, allowed: hb, w: 6, h: 4 });
      // crina de cerdas ao longo do dorso
      const a = M.add(c.p('root'), [0, 0.16, 0]), b = M.add(c.p('spine2'), [0, 0.2, 0.0]);
      for (let i = 0; i < 9; i++) { const p = M.lerp3(a, b, i / 8); S.cone(p, M.add(p, [0, 0.07, -0.025]), 0.022, C.dark, { sides: 4, rings: 2, allowed: ['root', 'spine1', 'spine2'] }); }
      tailTuft(c, C.dark, 0.035);
    },
    rabbit(c) {
      const { soup: S, C } = c, hp = c.p('head');
      // orelhas longas (cone achatado) + parte interna rosada
      for (const [nm, side] of [['earL', 1], ['earR', -1]]) {
        const a = c.p(nm), b = c.e(nm);
        S.along(a, M.add(b, [side * 0.01, 0.0, -0.02]), 0.016, 0.006, C.top, { allowed: ['head', nm], up: [1, 0, 0], w: 6, h: 4 });
        S.along(M.add(a, [0, 0.01, 0.004]), M.add(b, [0, -0.02, 0.0]), 0.008, 0.007, C.nose, { allowed: ['head', nm], up: [1, 0, 0], w: 5, h: 3 });
      }
      for (const side of [1, -1]) S.ellipsoid(M.add(hp, [side * 0.028, -0.02, 0.04]), [0.022, 0.024, 0.03], C.bottom, { allowed: ['neck2', 'head'], w: 5, h: 4 });
      S.ellipsoid(M.add(c.p('tail1'), [0, 0.0, -0.025]), [0.035, 0.035, 0.035], C.accent, { allowed: ['root', 'tail1', 'tail2'], w: 6, h: 4 });
      // coxa saliente
      for (const L of c.legs) if (!L.fore) S.ellipsoid(M.add(L.hip, [L.side * 0.012, 0.0, -0.01]), [0.04, 0.055, 0.07], C.top, { bottom: C.bottom, allowed: ['root', L.bones[0], L.bones[1]], w: 7, h: 5 });
    },
    bird(c) {
      const { soup: S, C, rig } = c, hb = ['neck2', 'head'], hp = c.p('head'), hd = c.d('head');
      // bico
      const bt = M.add(hp, M.mul(hd, 0.17)), bb = M.add(hp, M.mul(hd, 0.07));
      S.cone(M.add(bb, [0, 0.005, 0]), M.add(bt, [0, -0.012, 0]), 0.021, C.beak, { sides: 5, rings: 2, allowed: hb });
      S.cone(M.add(bb, [0, -0.012, 0]), M.add(bt, [0, -0.018, -0.005]), 0.014, C.beak, { sides: 5, rings: 2, allowed: hb });
      // peito volumoso
      S.ellipsoid(M.add(c.p('spine2'), [0, -0.02, 0.0]), [0.06, 0.075, 0.075], C.top, { bottom: C.bottom, allowed: ['spine1', 'spine2'], w: 7, h: 5 });
      // asas: placas de penas ao longo dos 3 ossos + primárias em leque
      for (const W of rig.wings) {
        const [w1, w2, w3] = W.bones, all = [w1, w2, w3, 'spine2'];
        S.along(c.p(w1), c.p(w2), 0.045, 0.012, C.top, { allowed: all, w: 6, h: 4, up: [1, 0, 0] });
        S.along(c.p(w2), c.p(w3), 0.055, 0.012, C.top, { allowed: all, w: 6, h: 4, up: [1, 0, 0] });
        S.along(M.lerp3(c.p(w1), c.p(w2), 0.5), M.lerp3(c.p(w3), c.e(w3), 0.2), 0.04, 0.01, C.accent, { allowed: all, w: 6, h: 3, up: [1, 0, 0] });
        const wr = c.p(w3), tip = c.e(w3);
        for (let k = 0; k < 6; k++) {
          const f = k / 5, a = M.add(wr, [W.side * (0.002 + f * 0.015), 0.012 - f * 0.01, -0.0]), len = 0.2 - f * 0.06;
          S.along(a, M.add(a, M.norm(M.add(W.foldDirs[2], [W.side * (f - 0.5) * 0.25, 0.0, 0.0]) ).map((x) => x * len)), 0.024, 0.004, k % 2 ? C.accent : C.top, { allowed: [w2, w3], up: [1, 0, 0], w: 5, h: 3 });
        }
      }
      // cauda em leque
      const t1 = c.p('tail1'), tt = c.e('tail2');
      for (let k = 0; k < 5; k++) { const f = (k - 2) / 2, e = M.add(t1, [f * 0.045, -0.015 - Math.abs(f) * 0.01, -0.19]); S.along(t1, e, 0.016, 0.004, k === 2 ? C.glow : C.top, { allowed: ['root', 'tail1', 'tail2'], up: [1, 0, 0], w: 5, h: 3 }); }
      // dedos
      for (const L of c.legs) {
        const f = L.foot;
        for (let k = -1; k <= 1; k++) S.cone(M.add(f, [0, 0.006, -0.004]), M.add(f, [L.side * 0.0 + k * 0.018, 0.0, 0.05 - Math.abs(k) * 0.01]), 0.007, C.beak, { sides: 4, rings: 2, allowed: [L.bones[1], L.bones[2]] });
        S.cone(M.add(f, [0, 0.006, 0.0]), M.add(f, [0, 0.0, -0.035]), 0.006, C.beak, { sides: 4, rings: 2, allowed: [L.bones[1], L.bones[2]] });
      }
    },
  };

  function earsCones(c, col, inner, r) {
    for (const nm of ['earL', 'earR']) {
      if (!(nm in c.rig.index)) continue;
      const a = c.p(nm), b = c.e(nm);
      c.soup.cone(M.add(a, [0, -0.01, 0]), b, r, col, { sides: 4, rings: 2, allowed: ['head', nm] });
      c.soup.cone(M.add(M.lerp3(a, b, 0.15), [0, 0, 0.006]), M.add(M.lerp3(a, b, 0.85), [0, 0, 0.004]), r * 0.55, inner, { sides: 4, rings: 2, allowed: ['head', nm] });
    }
  }
  function tailTuft(c, col, r) {
    const nm = c.rig.bones.filter((b) => b.group === 'tail').pop().name;
    c.soup.ellipsoid(M.add(c.e(nm), [0, 0, -0.01]), [r, r, r * 1.2], col, { allowed: c.rig.bones.filter((b) => b.group === 'tail').map((b) => b.name), w: 5, h: 4 });
  }
  function tailFur(c, r, col, tip) {
    const tails = c.rig.bones.filter((b) => b.group === 'tail').map((b) => b.name);
    tails.forEach((nm, i) => {
      const f = i / tails.length;
      c.soup.ellipsoid(M.lerp3(c.p(nm), c.e(nm), 0.5), [r * (1.05 - f * 0.3), r * (1.05 - f * 0.3), M.len(M.sub(c.e(nm), c.p(nm))) * 0.75], i === tails.length - 1 ? tip : col, { axis: M.sub(c.e(nm), c.p(nm)), allowed: ['root'].concat(tails), w: 6, h: 4 });
    });
  }

  return { build, Soup, mulberry32, hex };
});
