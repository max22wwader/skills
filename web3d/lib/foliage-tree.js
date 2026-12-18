/* Aetherion foliage - arvores por partes: gerador procedural deterministico (seed) + malhas com 3 LODs.
 * Camada pura (sem THREE): generate(), buildLods(), removePart(), damagePart(), ignite()/updateBurn(), findParts().
 * Camada THREE: createTreeObject(THREE, wind, model, opts) -> { group, update(dt,camera), removePart, damagePart, burnLeaves ... }.
 * Cada parte: { id, kind:'trunk'|'root'|'branch'|'twig'|'leaves', material:'wood'|'leaf', parentId, hp, maxHp, alive, state, mesh, ranges }.
 * Remover uma parte zera seus indices nos 3 LODs (sem realocar buffers) e remove em cascata os filhos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foliage-util.js'));
  else (root.AethFoliage = root.AethFoliage || {}).tree = factory(root.AethFoliage.util);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';

  var add = U.add3, mul = U.mul3, norm = U.norm3;
  var LOD_WOOD_RADIAL = [7, 4, 3], LOD_LEAF = [{ every: 1, scale: 1, segs: 3, pairs: 6 }, { every: 2, scale: 1.45, segs: 2, pairs: 3 }, { every: 3, scale: 2.5, segs: 1, pairs: 2 }];

  var SPECIES = {
    oak: {
      H: [5.6, 7.0], R: 0.3, flare: 2.2, trunkTop: 0.74, startFrac: 0.3, n1: [8, 10], pitch: [0.7, 1.2], len1: [0.34, 0.5], n2: [2, 3], len2: 0.5, n3: [2, 3], len3: 0.5,
      droop: 0.06, curl: 0.35, cards: 12, spread: 0.45, shape: 'oval', leafL: 0.4, leafW: 0.26, roots: 5, leafOn: 'tw',
      bark: [0x5a4332, 0x3d2c20], tones: [0x2c6a22, 0x3f8a2a, 0x62a83a, 0x8aa030]
    },
    birch: {
      H: [6.0, 7.5], R: 0.13, flare: 1.3, trunkTop: 0.86, startFrac: 0.32, n1: [9, 11], pitch: [0.4, 0.85], len1: [0.22, 0.34], n2: [2, 3], len2: 0.5, n3: [2, 3], len3: 0.5,
      droop: 0.16, curl: 0.4, cards: 11, spread: 0.36, shape: 'oval', leafL: 0.24, leafW: 0.16, roots: 4, leafOn: 'tw',
      bark: [0xe6e2d6, 0x2a2622], tones: [0x6ea83a, 0x8cc24a, 0xa6d45a, 0x4f9a30], birchBark: true
    },
    willow: {
      H: [5.0, 6.0], R: 0.3, flare: 2.4, trunkTop: 0.58, startFrac: 0.5, n1: [6, 8], pitch: [0.45, 0.85], len1: [0.4, 0.55], n2: [3, 4], len2: 0.7, n3: [2, 3], len3: 0.6,
      droop: 0.7, curl: 0.3, cards: 11, spread: 0.3, shape: 'lance', leafL: 0.55, leafW: 0.085, roots: 6, leafOn: 'tw', hanging: true,
      bark: [0x4a4034, 0x30281e], tones: [0x6a9a3a, 0x86b048, 0xa4c45a, 0x5a8a34]
    },
    pine: {
      H: [8.0, 10.0], R: 0.2, flare: 1.7, trunkTop: 0.97, startFrac: 0.1, n1: [3, 4], pitch: [1.3, 1.6], len1: [0.3, 0.3], n2: [2, 3], len2: 0.4, n3: [0, 0], len3: 0.3,
      droop: 0.18, curl: 0.2, cards: 5, spread: 0.2, shape: 'needle', leafL: 0.62, leafW: 0.3, roots: 5, leafOn: 'br2', whorls: 13,
      bark: [0x5a3e2c, 0x362418], tones: [0x1f4a28, 0x2c6234, 0x3a7a3e, 0x558f48]
    }
  };

  function pointAt(pts, radii, t) { // ponto, tangente e raio na polilinha (t 0..1 por comprimento de segmento)
    var n = pts.length - 1, f = U.clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    var a = pts[i], b = pts[i + 1];
    return {
      p: [U.lerp(a[0], b[0], k), U.lerp(a[1], b[1], k), U.lerp(a[2], b[2], k)],
      d: norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), r: U.lerp(radii[i], radii[i + 1], k)
    };
  }
  function randUnit(r) {
    var z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z);
    return [q * Math.cos(a), z, q * Math.sin(a)];
  }

  function generate(seed, opts) {
    opts = opts || {};
    var sp = opts.species || 'oak', S = SPECIES[sp];
    if (!S) throw new Error('especie de arvore desconhecida: ' + sp);
    var r = U.rng(seed * 2654435761 + U.hashStr(sp)), scale = opts.scale || 1, qual = opts.quality != null ? opts.quality : 1;
    var H = U.lerp(S.H[0], S.H[1], r()) * scale, R = S.R * scale * (0.9 + r() * 0.2);
    var model = { seed: seed, species: sp, height: H, trunkRadius: R, parts: [], byId: {}, lods: null, burning: [], rnd: U.rng(seed ^ 0x9e3779b9),
      tones: S.tones.map(U.hex), shape: S.shape, version: 1 };
    var counters = {};
    function nid(prefix) { counters[prefix] = (counters[prefix] || 0); return prefix + '_' + (counters[prefix]++); }
    function reg(part) { model.parts.push(part); model.byId[part.id] = part; return part; }
    function wood(id, kind, level, parentId, pts, radii, hp) {
      return reg({ id: id, kind: kind, material: 'wood', parentId: parentId, level: level, hp: hp, maxHp: hp, alive: true, state: 'ok', burn: 0, pts: pts, radii: radii, ranges: [null, null, null], mesh: null, children: [] });
    }
    function link(part) { if (part.parentId) model.byId[part.parentId].children.push(part.id); }

    // ---- tronco: curva irregular com alargamento na base e anel de ruido no raio
    var Ht = H * S.trunkTop, nT = 10, tp = [[0, -0.1, 0]], tr = [], lx = 0, lz = 0, vx = (r() - 0.5) * 0.1, vz = (r() - 0.5) * 0.1, i;
    for (i = 1; i <= nT; i++) {
      vx = vx * 0.7 + (r() - 0.5) * 0.12 * scale; vz = vz * 0.7 + (r() - 0.5) * 0.12 * scale;
      lx += vx; lz += vz; tp.push([lx, (i / nT) * Ht * (0.98 + r() * 0.04), lz]);
    }
    for (i = 0; i <= nT; i++) {
      var t = i / nT, base = R * (1 - 0.72 * Math.pow(t, 0.85)) * (1 + (S.flare - 1) * Math.exp(-t * 11));
      tr.push(base * (0.95 + r() * 0.1));
    }
    var trunk = wood('trunk', 'trunk', 0, null, tp, tr, Math.round(R * 1800));
    link(trunk);

    // ---- raizes: saem da base, descem para dentro do solo
    var nR = S.roots + (qual > 1 ? 1 : 0);
    for (i = 0; i < nR; i++) {
      var a = (i / nR) * 6.2832 + (r() - 0.5) * 0.6, rl = R * (2.4 + r() * 1.4), dirx = Math.cos(a), dirz = Math.sin(a);
      var rp = [], rr = [], k;
      for (k = 0; k <= 4; k++) {
        var tk = k / 4, wob = (r() - 0.5) * 0.08 * scale;
        rp.push([dirx * (R * 0.45 + rl * tk) - dirz * wob, R * (0.55 - 0.9 * tk * tk) + 0.0, dirz * (R * 0.45 + rl * tk) + dirx * wob]);
        rr.push(R * 0.5 * Math.pow(1 - tk, 0.9) + 0.012);
      }
      var rt = wood(nid('root'), 'root', 0, 'trunk', rp, rr, Math.round(R * 600)); link(rt);
    }

    // ---- ramos recursivos
    function grow(kind, level, parent, start, dir, len, r0, r1, nseg, hpMul) {
      var pts = [start], radii = [r0], p = start, d = dir, k;
      for (k = 1; k <= nseg; k++) {
        var ru = randUnit(r), dd = [d[0] + ru[0] * S.curl * 0.5, d[1] + ru[1] * S.curl * 0.5 - S.droop * (level * 0.35 + 0.25) * (S.hanging ? 1.4 : 1) * 0.6 + (S.hanging ? 0 : 0.04), d[2] + ru[2] * S.curl * 0.5];
        d = norm(dd); p = add(p, mul(d, len / nseg)); pts.push(p);
        radii.push(Math.max(0.006, U.lerp(r0, r1, Math.pow(k / nseg, 0.85)) * (0.94 + r() * 0.12)));
      }
      var id = nid(kind === 'twig' ? 'tw' : level === 1 ? 'br' : 'br2');
      var part = wood(id, kind, level, parent.id, pts, radii, Math.round(hpMul * (r0 + 0.01) * 900)); link(part);
      return part;
    }
    function childDir(T, r, spread) { // direcao filha: gira o tangente por angulo em torno de eixo aleatorio perpendicular
      var axis = U.perp3(T), az = r() * 6.2832, ax = U.rot3(axis, T, az), ang = U.lerp(0.45, 1.0, r()) * spread;
      var d = U.rot3(T, ax, ang);
      return norm([d[0], d[1] + 0.08, d[2]]);
    }
    var l1 = [], n1 = r.int(S.n1[0], S.n1[1]), golden = 2.39996 + (r() - 0.5) * 0.4;
    var segBase = qual < 1 ? 3 : 4;
    if (S.whorls) n1 = S.whorls * 3;
    for (i = 0; i < n1; i++) {
      var tt, az;
      if (S.whorls) { var wI = Math.floor(i / 3); tt = S.startFrac / S.trunkTop + (wI / (S.whorls - 1)) * (0.95 - S.startFrac / S.trunkTop); az = (i % 3) * 2.094 + wI * 0.7 + (r() - 0.5) * 0.3; }
      else { tt = U.lerp(S.startFrac / S.trunkTop, 0.97, (i + 0.5) / n1) * (0.97 + r() * 0.06); az = i * golden; }
      tt = U.clamp(tt, 0.05, 0.99);
      var pa = pointAt(tp, tr, tt), up01 = tt, pitch = U.lerp(S.pitch[1], S.pitch[0], up01 * 0.8) * (0.9 + r() * 0.2);
      var dir = norm([Math.sin(pitch) * Math.cos(az), Math.cos(pitch), Math.sin(pitch) * Math.sin(az)]);
      var lenF = S.whorls ? (0.34 * (1 - tt * 0.85) + 0.05) * H * 0.55 : U.lerp(S.len1[0], S.len1[1], r()) * H * (1 - 0.35 * tt);
      var rs = Math.min(pa.r * 0.62, R * 0.55);
      var b1 = grow('branch', 1, trunk, pa.p, dir, lenF, rs, Math.max(0.012, rs * 0.2), segBase + 1, 1.4);
      l1.push(b1);
      var n2 = S.whorls ? r.int(1, 2) : r.int(S.n2[0], S.n2[1]), j;
      for (j = 0; j < n2; j++) {
        var t2 = U.lerp(0.35, 0.95, (j + r()) / n2), p2 = pointAt(b1.pts, b1.radii, t2);
        var r20 = Math.max(0.012, p2.r * 0.62), d2 = childDir(p2.d, r, 1.15), len2 = lenF * S.len2 * (1.05 - 0.35 * t2);
        var b2 = grow('branch', 2, b1, p2.p, d2, len2, r20, Math.max(0.008, r20 * 0.25), 3, 1.0);
        if (S.leafOn === 'br2') attachLeaves(b2, 1, 1); 
        var n3 = S.n3[1] > 0 ? r.int(S.n3[0], S.n3[1]) : 0, m;
        for (m = 0; m < n3; m++) {
          var t3 = U.lerp(0.3, 0.95, (m + r()) / n3), p3 = pointAt(b2.pts, b2.radii, t3);
          var r30 = Math.max(0.008, p3.r * 0.6), d3 = childDir(p3.d, r, 1.2), len3 = len2 * S.len3 * (1.1 - 0.4 * t3);
          var b3 = grow('twig', 3, b2, p3.p, d3, len3, r30, 0.005, 2, 0.6);
          if (S.leafOn === 'tw') attachLeaves(b3, 1, 1);
        }
      }
      if (S.leafOn === 'br2') attachLeaves(b1, 1, 1);
    }
    // ponta do tronco / copa
    if (S.leafOn === 'tw') attachLeaves(trunk, 1, 1.6, true); else attachLeaves(trunk, 1, 2.2, true);

    function attachLeaves(host, mult, bigFactor, crown) {
      var T = pointAt(host.pts, host.radii, 1), cnt = Math.max(3, Math.round(S.cards * (crown ? 1.8 : 1) * qual));
      var tonesN = model.tones.length, cards = [], c, hp = 12;
      var clusterTone = r.int(0, tonesN - 1), ph = r() * 6.2832;
      for (c = 0; c < cnt; c++) {
        var ru = randUnit(r), pos = add(T.p, mul([ru[0], ru[1] * 0.8, ru[2]], S.spread * (crown ? 1.7 : 1) * (0.4 + 0.7 * r())));
        pos = add(pos, mul(T.d, -r() * 0.25));
        var f;
        if (S.hanging) f = norm([ru[0] * 0.35 + T.d[0] * 0.2, -1 + ru[1] * 0.15, ru[2] * 0.35 + T.d[2] * 0.2]);
        else if (S.shape === 'needle') { var ru2 = randUnit(r); f = norm([T.d[0] * 0.9 + ru2[0] * 0.45, T.d[1] * 0.2 + ru2[1] * 0.25 - 0.1, T.d[2] * 0.9 + ru2[2] * 0.45]); pos = add(T.p, mul(f, -0.1 - r() * 0.25 * S.leafL)); }
        else f = norm([ru[0] + T.d[0] * 0.6, ru[1] * 0.7 + T.d[1] * 0.4 - 0.25, ru[2] + T.d[2] * 0.6]);
        var up = norm([ru[2] * 0.4, 1, -ru[0] * 0.4]), s = norm(U.cross3(f, up));
        if (isNaN(s[0])) s = [1, 0, 0];
        var ti = r() < 0.5 ? clusterTone : r.int(0, tonesN - 1), br = 0.82 + r() * 0.36;
        var tc = model.tones[ti];
        cards.push({ p: pos, f: f, s: s, size: (0.8 + r() * 0.5) * mult * (crown ? bigFactor * 0.9 : 1), col: [tc[0] * br, tc[1] * br, tc[2] * br], ph: ph + (r() - 0.5) * 1.2 });
      }
      var lp = reg({ id: nid('lf'), kind: 'leaves', material: 'leaf', parentId: host.id, level: 4, hp: hp, maxHp: hp, alive: true, state: 'ok', burn: 0, burnDur: 0.9 + r() * 0.8,
        center: T.p, cards: cards, shape: S.shape, ranges: [null, null, null], mesh: null, children: [] });
      link(lp);
      return lp;
    }
    model.bounds = (function () { // raio de copa para culling
      var mx = 0, my = 0, i2, c;
      for (i2 = 0; i2 < model.parts.length; i2++) {
        var p = model.parts[i2], pts = p.pts || (p.cards ? p.cards.map(function (c0) { return c0.p; }) : []);
        for (c = 0; c < pts.length; c++) { mx = Math.max(mx, Math.hypot(pts[c][0], pts[c][2])); my = Math.max(my, pts[c][1]); }
      }
      return { radius: mx + 0.6, height: my + 0.6 };
    })();
    return model;
  }

  // ---------- geometria por parte ----------
  function barkColor(model, sp, i, a01, kindLevel) {
    var S = SPECIES[sp], c0 = U.hex(S.bark[0]), c1 = U.hex(S.bark[1]);
    if (S.birchBark) { // casca branca com faixas escuras horizontais
      var band = Math.sin(i * 2.7 + a01 * 9.0) * Math.sin(i * 0.9 + a01 * 3.0);
      return kindLevel > 1 ? U.hex(0x4a3a30) : U.mix(c0, c1, band > 0.55 ? 0.85 : 0.0);
    }
    var v = 0.5 + 0.5 * Math.sin(a01 * 18.0 + i * 1.3) * Math.sin(a01 * 5.0 - i * 0.7); // sulcos verticais
    return U.mix(c0, c1, 0.25 + 0.55 * v * (kindLevel === 0 ? 1 : 0.7));
  }
  function stiff(r) { return 0.04 + 0.96 * (1 - U.smoothstep(0.02, 0.1, r)); }

  function emitWood(B, model, part, lod) {
    var rad = LOD_WOOD_RADIAL[lod], H = model.height;
    if (lod === 2 && part.level >= 2) return false;
    if (lod === 1 && part.level >= 3 && part.radii[0] < 0.012) return false;
    var pts = part.pts, radii = part.radii, sp = model.species;
    B.tube(pts, radii, rad, function (i, a01) { return barkColor(model, sp, i + part.level * 3, a01, part.level); },
      function (i, p) {
        var rr = radii[i], bend = Math.pow(Math.max(p[1], 0) / H, 1.6) * (part.kind === 'root' ? 0 : stiff(rr));
        return [bend, part.level >= 2 ? 0.05 * U.smoothstep(0.02, 0.005, rr) + 0.04 : 0, 0.3 + part.level * 0.5, 0];
      }, part.level >= 1 && lod < 2);
    return true;
  }

  function leafWidth(shape) {
    if (shape === 'lance') return function (t) { return Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - 0.4 * t); };
    return function (t) { return Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - 0.15 * t); }; // oval
  }
  function emitLeaves(B, model, part, lod) {
    var cards = part.cards, H = model.height, L = LOD_LEAF[lod], shape = part.shape, i, any = false;
    var sp = SPECIES[model.species], len = sp.leafL, wid = sp.leafW, wf = leafWidth(shape);
    for (i = 0; i < cards.length; i += L.every) {
      var c = cards[i], sz = c.size * L.scale, bend = Math.pow(Math.max(c.p[1], 0) / H, 1.6);
      var cb = U.scaleCol(c.col, 0.62), ct = U.scaleCol(c.col, 1.12);
      var swf = function (t) { return [bend, 1, c.ph + t * 0.3, 0]; };
      if (shape === 'needle') {
        // ramo de agulhas: eixo central + pares de agulhas triangulares (pente)
        var Ln = len * sz * (lod === 0 ? 1 : 1.2), pairs = L.pairs, nn = U.norm3(U.cross3(c.s, c.f)), k;
        for (k = 0; k < pairs; k++) {
          var t0 = (k + 0.2) / pairs, base = add(c.p, mul(c.f, Ln * t0)), nl = Ln * 0.42 * (1 - 0.5 * t0 + 0.2), wdt = Ln * (lod === 0 ? 0.045 : 0.09);
          for (var sd = -1; sd <= 1; sd += 2) {
            var tip = add(add(base, mul(c.s, sd * nl)), mul(c.f, Ln * 0.2)); tip = add(tip, [0, -nl * 0.25, 0]);
            var cA = B.v(base[0], base[1], base[2], cb, [bend, 1, c.ph, 0], nn);
            var cB = B.v(base[0] + c.f[0] * wdt, base[1] + c.f[1] * wdt, base[2] + c.f[2] * wdt, cb, [bend, 1, c.ph, 0], nn);
            var cT = B.v(tip[0], tip[1], tip[2], ct, [bend, 1, c.ph + 0.4, 0], nn);
            B.tri(cA, cB, cT);
          }
        }
        // talo
        var e = add(c.p, mul(c.f, Ln * 0.95)), s0 = B.v(c.p[0], c.p[1], c.p[2], cb, [bend, 0.3, c.ph, 0], nn), s1 = B.v(c.p[0] + nn[0] * 0.012, c.p[1] + nn[1] * 0.012, c.p[2] + nn[2] * 0.012, cb, [bend, 0.3, c.ph, 0], nn), s2 = B.v(e[0], e[1], e[2], cb, [bend, 1, c.ph, 0], nn);
        B.tri(s0, s1, s2);
      } else {
        U.strip(B, c.p, c.f, c.s, len * sz, function (t) { return wid * 0.5 * sz * wf(t) * 1.0; }, shape === 'lance' ? -0.7 : -0.55, L.segs, cb, ct, swf, 0.25);
      }
      any = true;
    }
    return any;
  }

  /* gera os buffers de cada LOD (um por material) e registra part.ranges[lod] */
  function buildLods(model) {
    var lods = [], lod, i;
    for (lod = 0; lod < 3; lod++) {
      var bw = new U.GeoBuilder(), bl = new U.GeoBuilder(), marks = [];
      for (i = 0; i < model.parts.length; i++) {
        var part = model.parts[i], B = part.material === 'wood' ? bw : bl, v0 = B.vertexCount(), i0 = B.i.length;
        var ok = part.material === 'wood' ? emitWood(B, model, part, lod) : emitLeaves(B, model, part, lod);
        part.ranges[lod] = ok ? { m: part.material, v0: v0, vn: B.vertexCount() - v0, i0: i0, in: B.i.length - i0 } : null;
        marks.push(part);
      }
      var w = bw.finalize(), l = bl.finalize();
      lods.push({ wood: w, leaf: l, woodOrig: new Float32Array(w.color), leafOrig: new Float32Array(l.color) });
    }
    model.lods = lods; model.version++;
    return model;
  }

  // ---------- remocao / dano / fogo ----------
  function descendants(model, id, out) { var p = model.byId[id]; out.push(id); for (var i = 0; i < p.children.length; i++) descendants(model, p.children[i], out); return out; }

  /* remove a parte (e filhos). Zera indices nos LODs. Devolve a lista de partes removidas (objetos). */
  function removePart(model, id, opts) {
    var part = model.byId[id], removed = [];
    if (!part || !part.alive) return removed;
    var ids = (opts && opts.cascade === false) ? [id] : descendants(model, id, []);
    for (var i = 0; i < ids.length; i++) {
      var p = model.byId[ids[i]]; if (!p.alive) continue;
      p.alive = false; p.hp = 0; p.state = 'removed'; removed.push(p);
      if (model.lods) for (var lod = 0; lod < 3; lod++) {
        var rg = p.ranges[lod]; if (!rg) continue;
        var idx = model.lods[lod][rg.m === 'wood' ? 'wood' : 'leaf'].index;
        idx.fill(0, rg.i0, rg.i0 + rg.in);
      }
    }
    if (removed.length) { model.version++; model.dirtyIndex = true; }
    var bi = model.burning.length;
    while (bi--) if (!model.byId[model.burning[bi]].alive) model.burning.splice(bi, 1);
    return removed;
  }
  function damagePart(model, id, amount) {
    var p = model.byId[id]; if (!p || !p.alive) return [];
    p.hp -= amount; if (p.hp <= 0) return removePart(model, id);
    if (p.hp <= p.maxHp * 0.5 && p.state === 'ok') p.state = 'damaged';
    return [];
  }
  function ignite(model, id) {
    var p = model.byId[id]; if (!p || !p.alive || p.state === 'burning') return false;
    p.state = 'burning'; p.burn = 0; model.burning.push(id); return true;
  }
  /* queima uma fracao das folhas (as mais baixas primeiro, deterministico por seed) */
  function burnLeaves(model, fraction, fromY) {
    var leaves = findParts(model, { kind: 'leaves', alive: true, state: 'ok' }), n = Math.max(1, Math.round(leaves.length * (fraction == null ? 1 : fraction)));
    leaves.sort(function (a, b) { return Math.abs(a.center[1] - (fromY || 0)) - Math.abs(b.center[1] - (fromY || 0)); });
    for (var i = 0; i < n && i < leaves.length; i++) ignite(model, leaves[i].id);
    return Math.min(n, leaves.length);
  }
  function setPartColor(model, part, lod, k, glow) { // k 0..1 progresso da queima: laranja -> carvao
    var rg = part.ranges[lod]; if (!rg) return;
    var buf = model.lods[lod][rg.m === 'wood' ? 'wood' : 'leaf'], orig = model.lods[lod][rg.m === 'wood' ? 'woodOrig' : 'leafOrig'];
    var ember = k < 0.45 ? k / 0.45 : 1, ash = k < 0.45 ? 0 : (k - 0.45) / 0.55, g = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    for (var v = rg.v0; v < rg.v0 + rg.vn; v++) {
      var o = v * 3, or = orig[o], og = orig[o + 1], ob = orig[o + 2];
      var r1 = or + (1.0 - or) * ember, g1 = og + (0.38 - og) * ember, b1 = ob + (0.04 - ob) * ember;
      buf.color[o] = r1 * (1 - ash) + 0.025 * ash; buf.color[o + 1] = g1 * (1 - ash) + 0.02 * ash; buf.color[o + 2] = b1 * (1 - ash) + 0.02 * ash;
      buf.sway[v * 4 + 3] = glow * g * ember;
    }
    model.colorDirty = true;
  }
  /* avanca a queima. opts.spread: raio (m) em que folhas queimando acendem vizinhas. Devolve partes removidas neste passo. */
  function updateBurn(model, dt, opts) {
    var done = [], spread = opts && opts.spread || 0, i, j;
    for (i = 0; i < model.burning.length; i++) {
      var p = model.byId[model.burning[i]];
      if (!p || !p.alive) continue;
      var dur = p.burnDur || 2.5;
      p.burn += dt / dur;
      for (var lod = 0; lod < 3; lod++) setPartColor(model, p, lod, Math.min(p.burn, 1), p.material === 'leaf' ? 1.0 : 0.6);
      if (spread > 0 && p.burn > 0.35 && p.kind === 'leaves') {
        for (j = 0; j < model.parts.length; j++) {
          var q = model.parts[j];
          if (q.kind !== 'leaves' || !q.alive || q.state !== 'ok') continue;
          var dx = q.center[0] - p.center[0], dy = q.center[1] - p.center[1], dz = q.center[2] - p.center[2];
          if (dx * dx + dy * dy * 0.6 + dz * dz < spread * spread && model.rnd() < dt * 1.3) ignite(model, q.id);
        }
      }
      if (p.burn >= 1) done.push(p.id);
    }
    var removed = [];
    for (i = 0; i < done.length; i++) removed.push.apply(removed, removePart(model, done[i], { cascade: p0(model, done[i]) }));
    return removed;
  }
  function p0(model, id) { return model.byId[id].kind !== 'leaves'; } // folha queimada nao arrasta filhos; madeira sim

  function findParts(model, f) {
    f = f || {}; var out = [];
    for (var i = 0; i < model.parts.length; i++) {
      var p = model.parts[i];
      if (f.kind && p.kind !== f.kind) continue;
      if (f.material && p.material !== f.material) continue;
      if (f.level != null && p.level !== f.level) continue;
      if (f.alive != null && p.alive !== f.alive) continue;
      if (f.state && p.state !== f.state) continue;
      out.push(p);
    }
    return out;
  }
  function stats(model) {
    var s = { parts: model.parts.length, alive: 0, leaves: 0, wood: 0, tris: [0, 0, 0] };
    for (var i = 0; i < model.parts.length; i++) { var p = model.parts[i]; if (p.alive) { s.alive++; if (p.material === 'leaf') s.leaves++; else s.wood++; } }
    if (model.lods) for (var l = 0; l < 3; l++) s.tris[l] = (model.lods[l].wood.index.length + model.lods[l].leaf.index.length) / 3;
    return s;
  }

  // ---------- camada THREE ----------
  function materialsFor(THREE, wind) {
    if (wind._treeMats) return wind._treeMats;
    var wood = new THREE.MeshLambertMaterial({ vertexColors: true });
    var leaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    wind.patch(wood, { windAmt: 0.9, pushAmt: 0.0 });
    wind.patch(leaf, { windAmt: 0.9, pushAmt: 0.35, glow: 1.0 });
    wind._treeMats = { wood: wood, leaf: leaf };
    return wind._treeMats;
  }

  function createTreeObject(THREE, wind, model, opts) {
    opts = opts || {};
    if (!model.lods) buildLods(model);
    var mats = materialsFor(THREE, wind), group = new THREE.Group(), lodGroups = [], meshes = [], lod;
    group.name = 'tree-' + model.species + '-' + model.seed;
    var rad = model.bounds.radius + 0.8, hh = model.bounds.height, sphere = new THREE.Sphere(new THREE.Vector3(0, hh / 2, 0), Math.hypot(rad, hh / 2) + 0.5);
    var attrs = [];
    for (lod = 0; lod < 3; lod++) {
      var lg = new THREE.Group(); lg.visible = lod === 0; lodGroups.push(lg);
      var row = {};
      ['wood', 'leaf'].forEach(function (m) {
        var g = U.toGeometry(THREE, model.lods[lod][m]);
        g.boundingSphere = sphere.clone();
        var mesh = new THREE.Mesh(g, mats[m]); mesh.name = m + '-lod' + lod; mesh.frustumCulled = true;
        lg.add(mesh); row[m] = mesh; meshes.push(mesh);
      });
      attrs.push(row); group.add(lg);
    }
    for (var i = 0; i < model.parts.length; i++) { var p = model.parts[i]; p.mesh = attrs[0][p.material === 'wood' ? 'wood' : 'leaf']; p.meshes = [attrs[0], attrs[1], attrs[2]].map(function (rw) { return rw[p.material === 'wood' ? 'wood' : 'leaf']; }); }
    var obj = {
      model: model, group: group, lod: 0, lodDist: opts.lodDist || [20, 48], position: group.position, meshes: meshes, onRemove: opts.onRemove || null, spread: opts.spread != null ? opts.spread : 1.3,
      _w: new THREE.Vector3(),
      _flush: function () {
        if (model.dirtyIndex) { for (var l = 0; l < 3; l++) ['wood', 'leaf'].forEach(function (m) { attrs[l][m].geometry.index.needsUpdate = true; }); model.dirtyIndex = false; }
        if (model.colorDirty) { for (var l2 = 0; l2 < 3; l2++) ['wood', 'leaf'].forEach(function (m) { var gg = attrs[l2][m].geometry; gg.attributes.color.needsUpdate = true; gg.attributes.aSway.needsUpdate = true; }); model.colorDirty = false; }
      },
      _emit: function (removed) { if (this.onRemove && removed.length) for (var k = 0; k < removed.length; k++) this.onRemove(removed[k], this); return removed; },
      removePart: function (id, o) { var r = removePart(model, id, o); this._flush(); return this._emit(r); },
      damagePart: function (id, amt) { var r = damagePart(model, id, amt); this._flush(); return this._emit(r); },
      ignite: function (id) { return ignite(model, id); },
      burnLeaves: function (fraction, fromY) { return burnLeaves(model, fraction, fromY); },
      /* worldPos de uma parte (para emissores de particulas) */
      partWorld: function (part, out) { var c = part.center || part.pts[part.pts.length - 1]; return out.set(c[0], c[1], c[2]).add(group.position); },
      update: function (dt, camera) {
        if (model.burning.length) { var r = updateBurn(model, dt, { spread: this.spread }); this._flush(); this._emit(r); } else if (model.colorDirty || model.dirtyIndex) this._flush();
        if (camera) {
          var d = camera.position.distanceTo(group.position), t = this.lodDist, cur = this.lod, nl = d < t[0] * (cur > 0 ? 0.92 : 1) ? 0 : d < t[1] * (cur > 1 ? 0.92 : 1) ? 1 : 2;
          if (nl !== cur) { lodGroups[cur].visible = false; lodGroups[nl].visible = true; this.lod = nl; }
        }
      },
      setLod: function (l) { for (var k = 0; k < 3; k++) lodGroups[k].visible = k === l; this.lod = l; },
      dispose: function () { meshes.forEach(function (m) { m.geometry.dispose(); }); }
    };
    return obj;
  }

  return { SPECIES: SPECIES, SPECIES_NAMES: Object.keys(SPECIES), generate: generate, buildLods: buildLods, removePart: removePart, damagePart: damagePart,
    ignite: ignite, burnLeaves: burnLeaves, updateBurn: updateBurn, findParts: findParts, stats: stats, createTreeObject: createTreeObject };
});
