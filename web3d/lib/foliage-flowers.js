/* Aetherion foliage - flores instanciadas: margarida, lirio, sino-azul e flor arcana (emissiva).
 * Cada especie tem malha propria (haste + folhas + petalas individuais); balanco por shader com atraso das petalas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foliage-util.js'));
  else (root.AethFoliage = root.AethFoliage || {}).flowers = factory(root.AethFoliage.util);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';

  var add = function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; };
  var mul = function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; };

  /* haste curva: pts em y crescente; peso de flexao ~ (y/H)^1.5 */
  function stem(B, pts, r0, r1, col0, col1, H, glowTop) {
    var radii = [], n = pts.length;
    for (var i = 0; i < n; i++) radii.push(U.lerp(r0, r1, i / (n - 1)));
    B.tube(pts, radii, 4, function (i) { return U.mix(col0, col1, i / (n - 1)); },
      function (i, p) { return [Math.pow(Math.max(p[1], 0) / H, 1.5), 0.04 * (i / (n - 1)), 0, glowTop ? (i / (n - 1)) * 0.5 : 0]; });
    return pts[n - 1];
  }

  var strip = function () { var a = Array.prototype.slice.call(arguments); a.length = 13; a[12] = true; return U.strip.apply(null, a); };
  var wOval = function (W) { return function (t) { return W * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - 0.25 * t); }; };
  var wLance = function (W) { return function (t) { return W * Math.sin(Math.PI * Math.pow(t, 0.6)) * (1 - 0.45 * t); }; };
  var wStrap = function (W) { return function (t) { return W * (1 - Math.pow(t, 3) * 0.95) * (0.4 + 0.6 * Math.min(1, t * 6)); }; };

  function leafAt(B, p, yawAng, L, W, pitch, col0, col1, H, shapeFn) {
    var f = [Math.cos(yawAng) * Math.cos(pitch), Math.sin(pitch), Math.sin(yawAng) * Math.cos(pitch)];
    var s = U.norm3(U.cross3(f, [0, 1, 0]));
    strip(B, p, f, s, L, shapeFn(W), -0.9, 4, col0, col1,
      function (t, q) { return [Math.pow(Math.max(q[1], 0) / H, 1.5), 0.25 * t, yawAng, 0]; });
  }

  function dome(B, c, r, hgt, col, sw, up) { // disco central
    var n = 8, ci = B.v(c[0] + up[0] * hgt, c[1] + up[1] * hgt, c[2] + up[2] * hgt, U.scaleCol(col, 1.15), sw, up);
    var s = U.perp3(up), w = U.cross3(up, s), ids = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.2832, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      ids.push(B.v(c[0] + s[0] * ca + w[0] * sa, c[1] + s[1] * ca + w[1] * sa, c[2] + s[2] * ca + w[2] * sa, U.scaleCol(col, 0.7), sw,
        U.norm3([s[0] * ca + w[0] * sa + up[0] * r * 0.6, s[1] * ca + w[1] * sa + up[1] * r * 0.6, s[2] * ca + w[2] * sa + up[2] * r * 0.6])));
    }
    for (i = 0; i < n; i++) B.tri(ci, ids[i], ids[(i + 1) % n]);
  }

  var SPECIES = {};

  SPECIES.daisy = function (B, r, low) { // margarida
    var H = 0.42, g0 = U.hex(0x2f6a22), g1 = U.hex(0x6aa83a);
    var lean = (r() - 0.5) * 0.06;
    var top = stem(B, [[0, 0, 0], [lean * 0.4, H * 0.3, 0], [lean * 0.9, H * 0.65, 0.01], [lean, H, 0]], 0.0075, 0.0055, g0, g1, H);
    leafAt(B, [0, 0.015, 0], 0.4, 0.14, 0.022, 0.35, g0, g1, H, wLance);
    leafAt(B, [0, 0.02, 0], 3.1, 0.12, 0.02, 0.4, g0, g1, H, wLance);
    leafAt(B, [0, 0.12, 0], 5.0, 0.07, 0.014, 0.6, g0, g1, H, wLance);
    var up = U.norm3([0.3, 1, 0.1]), center = top, n = low ? 10 : 14, i;
    dome(B, center, 0.022, 0.012, U.hex(0xf2c21a), [1, 0.1, 0, 0], up);
    var s0 = U.perp3(up), w0 = U.cross3(up, s0), pc0 = U.hex(0xf2eed8), pc1 = U.hex(0xffffff);
    for (i = 0; i < n; i++) {
      var a = i / n * 6.2832 + (r() - 0.5) * 0.1, dir = U.norm3(add(add(mul(s0, Math.cos(a)), mul(w0, Math.sin(a))), mul(up, 0.12 + r() * 0.1)));
      var side = U.norm3(U.cross3(up, dir));
      strip(B, add(center, mul(dir, 0.018)), dir, side, 0.05 + r() * 0.008, wOval(0.0085), -0.5 - r() * 0.3, low ? 2 : 3, pc0, pc1,
        function (t, q) { return [Math.pow(q[1] / H, 1.5), 0.5, 0.8 + (i % 7) * 0.23, 0]; });
    }
  };

  SPECIES.lily = function (B, r, low) { // lirio
    var H = 0.72, g0 = U.hex(0x2b5e1f), g1 = U.hex(0x5ea03a), i;
    var top = stem(B, [[0, 0, 0], [0.01, H * 0.25, 0], [0.02, H * 0.55, -0.01], [0.03, H * 0.85, 0], [0.04, H, 0.01]], 0.01, 0.007, g0, g1, H);
    for (i = 0; i < 5; i++) leafAt(B, [0.003 * i, 0.06 + i * 0.1, 0], i * 2.4 + 0.5, 0.17 - i * 0.015, 0.024, 0.55 - i * 0.07, g0, g1, H, wLance);
    var up = U.norm3([0.12, 1, 0]), s0 = U.perp3(up), w0 = U.cross3(up, s0);
    var c0 = U.hex(0xe8c030), c1 = U.hex(0xe86a1a), c2 = U.hex(0xc03a10);
    for (i = 0; i < 6; i++) { // 6 tepalas largas curvas para tras
      var a = i / 6 * 6.2832, dir = U.norm3(add(add(mul(s0, Math.cos(a) * 0.62), mul(w0, Math.sin(a) * 0.62)), mul(up, 0.8)));
      var side = U.norm3(U.cross3(up, dir));
      strip(B, top, dir, side, 0.13, wOval(0.021), -1.1, low ? 3 : 5, c0, i % 2 ? c2 : c1,
        function (t, q) { return [Math.pow(q[1] / H, 1.5), 0.3, 0.5 + i * 0.3, 0]; }, 0.6);
    }
    for (i = 0; i < (low ? 3 : 6); i++) { // estames
      var a2 = i / 6 * 6.2832 + 0.3, d2 = U.norm3(add(add(mul(s0, Math.cos(a2) * 0.25), mul(w0, Math.sin(a2) * 0.25)), up)), e = add(top, mul(d2, 0.1));
      B.tube([top, add(top, mul(d2, 0.05)), e], [0.0014, 0.0012, 0.0016], 3, function () { return U.hex(0xd8c8a0); },
        function (k, p) { return [Math.pow(p[1] / H, 1.5), 0.3, 1 + i, 0]; });
      B.tube([e, add(e, mul(d2, 0.012))], [0.004, 0.003], 4, function () { return U.hex(0x6a2a10); }, function (k, p) { return [Math.pow(p[1] / H, 1.5), 0.3, 1 + i, 0]; });
    }
    // botao lateral
    var bp = [0.025, H * 0.82, 0.005];
    B.tube([bp, add(bp, [0.03, 0.03, 0.01]), add(bp, [0.05, 0.08, 0.01])], [0.003, 0.003, 0.003], 3, function () { return g1; }, function (k, p) { return [Math.pow(p[1] / H, 1.5), 0.2, 0, 0]; });
    B.tube([add(bp, [0.05, 0.08, 0.01]), add(bp, [0.056, 0.13, 0.012]), add(bp, [0.058, 0.18, 0.012])], [0.006, 0.009, 0.001], 5, function (k) { return k < 2 ? U.hex(0xe8a030) : U.hex(0x9ab040); }, function (k, p) { return [Math.pow(p[1] / H, 1.5), 0.3, 2, 0]; });
  };

  SPECIES.bluebell = function (B, r, low) { // sino-azul
    var H = 0.5, g0 = U.hex(0x2d6a2a), g1 = U.hex(0x58a040), i;
    // haste em arco
    var pts = [], N = 7;
    for (i = 0; i < N; i++) { var t = i / (N - 1); pts.push([0.14 * t * t, H * (0.9 * t + 0.1 * Math.sin(t * 1.57)) * (1 - 0.25 * t * t), 0]); }
    var radii = []; for (i = 0; i < N; i++) radii.push(0.0055 - i * 0.0004);
    B.tube(pts, radii, 4, function (k) { return U.mix(g0, g1, k / (N - 1)); }, function (k, p) { return [Math.pow(p[1] / H, 1.4), 0.05, 0.2, 0]; });
    for (i = 0; i < 3; i++) { // folhas estreitas em fita arqueadas
      var f = [Math.cos(i * 2.1 + 0.4) * 0.55, 0.7, Math.sin(i * 2.1 + 0.4) * 0.55];
      f = U.norm3(f); var s = U.norm3(U.cross3(f, [0, 1, 0]));
      strip(B, [0, 0.01, 0], f, s, 0.3, wStrap(0.011), -1.4, 5, g0, g1, function (t, q) { return [Math.pow(Math.max(q[1], 0) / H, 1.4), 0.25 * t, i, 0]; });
    }
    var b0 = U.hex(0x4a58d8), b1 = U.hex(0x8a78f0);
    for (i = 0; i < (low ? 4 : 5); i++) { // sinos pendurados ao longo do arco superior
      var k = 2 + i * 0.85, idx = Math.min(N - 1, Math.floor(k)), p = pts[idx], q = pts[Math.min(N - 1, idx + 1)];
      var fr = k - Math.floor(k), pp = [U.lerp(p[0], q[0], fr), U.lerp(p[1], q[1], fr), 0];
      var side = i % 2 ? 1 : -1, ped = U.norm3([0.25 * side, 0.3, 0.5 * side]);
      var tip = add(pp, mul(ped, 0.03));
      B.tube([pp, tip], [0.0022, 0.002], 3, function () { return g1; }, function (kk, pz) { return [Math.pow(pz[1] / H, 1.4), 0.2, i, 0]; });
      // sino: lathe 7 lados, abre para baixo
      var down = U.norm3([0.15 * side, -1, 0.1]), sx = U.perp3(down), sz = U.cross3(down, sx);
      var prof = low ? [[0.0, 0.0], [0.016, 0.014], [0.015, 0.03], [0.024, 0.052]] : [[0.0, 0.0], [0.011, 0.004], [0.016, 0.016], [0.015, 0.03], [0.021, 0.045], [0.024, 0.052]], sides = low ? 5 : 7, base = B.vertexCount();
      for (var pi = 0; pi < prof.length; pi++) {
        for (var j = 0; j < sides; j++) {
          var ang = j / sides * 6.2832, cr = Math.cos(ang) * prof[pi][0], sr = Math.sin(ang) * prof[pi][0];
          var cc = U.mix(b0, b1, pi / (prof.length - 1)), vp = add(add(add(tip, mul(down, prof[pi][1])), mul(sx, cr)), mul(sz, sr));
          B.v(vp[0], vp[1], vp[2], cc, [Math.pow(Math.max(vp[1], 0) / H, 1.4), 0.5, 1.2 + i * 0.6 + pi * 0.05, 0]);
        }
      }
      for (pi = 0; pi < prof.length - 1; pi++) for (j = 0; j < sides; j++) {
        var j2 = (j + 1) % sides, a = base + pi * sides + j, b = base + pi * sides + j2, c = base + (pi + 1) * sides + j2, d = base + (pi + 1) * sides + j;
        B.quad(a, b, c, d);
      }
    }
  };

  SPECIES.arcane = function (B, r, low) { // flor arcana emissiva
    var H = 0.58, g0 = U.hex(0x12383c), g1 = U.hex(0x2fb0a8), i, j;
    var top = stem(B, [[0, 0, 0], [-0.015, H * 0.3, 0.01], [0.012, H * 0.62, -0.01], [0, H, 0]], 0.0085, 0.006, g0, g1, H, true);
    for (i = 0; i < 3; i++) leafAt(B, [0, 0.03 + i * 0.07, 0], i * 2.2, 0.12, 0.02, 0.5, g0, U.hex(0x4fd0c0), H, wLance);
    var cA = U.hex(0x40e0ff), cB = U.hex(0xa070ff), cC = U.hex(0xf0f8ff);
    for (var ring = 0; ring < 2; ring++) { // 2 aneis de petalas pontudas em cristal
      var cnt = ring ? 5 : 6;
      for (i = 0; i < cnt; i++) {
        var a = i / cnt * 6.2832 + ring * 0.52, pitch = ring ? 0.85 : 0.35;
        var dir = U.norm3([Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)]), side = U.norm3(U.cross3(dir, [0, 1, 0]));
        strip(B, add(top, [0, 0.004 * ring, 0]), dir, side, ring ? 0.075 : 0.095, function (t) { return 0.02 * (1 - t) * Math.min(1, t * 5 + 0.35); },
          ring ? -0.2 : -0.5, 3, ring ? cB : cA, ring ? cC : cB,
          function (t, q) { return [Math.pow(q[1] / H, 1.5), 0.3, 1 + ring + i * 0.4, 0.55 + 0.45 * t]; });
      }
    }
    // nucleo flutuante (octaedro) + 3 fagulhas orbitando
    function octa(c, rr, col, ph) {
      var v = [[rr, 0, 0], [-rr, 0, 0], [0, rr * 1.3, 0], [0, -rr * 1.3, 0], [0, 0, rr], [0, 0, -rr]], ids = [];
      for (var q = 0; q < 6; q++) ids.push(B.v(c[0] + v[q][0], c[1] + v[q][1], c[2] + v[q][2], col, [Math.pow((c[1] + v[q][1]) / H, 1.5), 0.45, ph, 1], U.norm3(v[q])));
      var F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
      for (q = 0; q < 8; q++) B.tri(ids[F[q][0]], ids[F[q][1]], ids[F[q][2]]);
    }
    octa(add(top, [0, 0.07, 0]), 0.016, cC, 2.5);
    for (j = 0; j < 3; j++) { var aa = j * 2.1 + 0.4; octa(add(top, [Math.cos(aa) * 0.055, 0.1 + j * 0.02, Math.sin(aa) * 0.055]), 0.006, j % 2 ? cA : cB, 3 + j); }
  };

  var TINTS = { // variacao de cor por instancia (multiplicativa)
    daisy: [[1, 1, 1], [1, 0.95, 0.95], [0.95, 0.98, 1]], lily: [[1, 1, 1], [1, 0.8, 0.9], [1, 1, 0.8]],
    bluebell: [[1, 1, 1], [0.85, 0.9, 1.1], [1.15, 0.85, 1.05]], arcane: [[1, 1, 1], [0.8, 1, 1], [1, 0.8, 1]]
  };

  /* dados puros (sem THREE) de uma especie */
  function speciesData(name, seed, low) {
    var B = new U.GeoBuilder(), r = U.rng(seed || 7);
    if (!SPECIES[name]) throw new Error('especie de flor desconhecida: ' + name);
    SPECIES[name](B, r, !!low);
    return B.finalize();
  }

  function Flowers(THREE, wind, opts) {
    opts = opts || {};
    this.THREE = THREE; this.wind = wind;
    this.group = new THREE.Group(); this.group.name = 'flowers';
    this.meshes = []; this.geoms = {}; this.mats = {};
    this.maxDist = opts.maxDist || 60; this.low = opts.quality === 'low';
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
    this.total = 0;
  }
  Flowers.SPECIES = Object.keys(SPECIES);

  Flowers.prototype._geo = function (name) {
    if (!this.geoms[name]) this.geoms[name] = U.toGeometry(this.THREE, speciesData(name, 11, this.low));
    return this.geoms[name];
  };
  Flowers.prototype._mat = function (name) {
    var key = name === 'arcane' ? 'glow' : 'plain';
    if (!this.mats[key]) {
      var m = new this.THREE.MeshLambertMaterial({ vertexColors: true, side: this.THREE.DoubleSide });
      if (key === 'glow') { m.emissive = new this.THREE.Color(0x000000); }
      this.wind.patch(m, { windAmt: 0.42, pushAmt: 0.75, flutterAmt: 0.22, noFlip: true, glow: key === 'glow' ? 1.25 : 0 });
      this.mats[key] = m;
    }
    return this.mats[key];
  };

  /* Espalha `count` flores da especie em retangulo, em manchas (clusters). opts: x0,z0,x1,z1,clusters,spread,heightAt,mask,seed,scale */
  Flowers.prototype.scatter = function (name, count, opts) {
    opts = opts || {};
    var THREE = this.THREE, r = U.rng((opts.seed || 5) * 7919 + U.hashStr(name));
    var mesh = new THREE.InstancedMesh(this._geo(name), this._mat(name), count);
    var ic = new Float32Array(count * 3); mesh.instanceColor = new THREE.InstancedBufferAttribute(ic, 3);
    var x0 = opts.x0 || 0, z0 = opts.z0 || 0, x1 = opts.x1 != null ? opts.x1 : 10, z1 = opts.z1 != null ? opts.z1 : 10;
    var nc = opts.clusters || Math.max(1, Math.round(count / 12)), spread = opts.spread || 1.4, cs = [], i;
    for (i = 0; i < nc; i++) cs.push([U.lerp(x0, x1, r()), U.lerp(z0, z1, r())]);
    var m = this._m, q = this._q, v = this._v, s = this._s, e = this._e, tints = TINTS[name], sc = opts.scale || 1, k = 0;
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9, maxy = 0;
    for (i = 0; i < count; i++) {
      var c = cs[Math.floor(r() * nc)], a = r() * 6.2832, rad = spread * Math.sqrt(r());
      var x = U.clamp(c[0] + Math.cos(a) * rad, x0, x1), z = U.clamp(c[1] + Math.sin(a) * rad, z0, z1);
      if (opts.mask && r() > opts.mask(x, z)) { continue; }
      var y = opts.heightAt ? opts.heightAt(x, z) : 0, k2 = (0.75 + r() * 0.6) * sc;
      e.set((r() - 0.5) * 0.12, r() * 6.2832, (r() - 0.5) * 0.12, 'YXZ'); q.setFromEuler(e);
      v.set(x, y - 0.01, z); s.set(k2, k2 * (0.85 + r() * 0.3), k2);
      m.compose(v, q, s); mesh.setMatrixAt(k, m);
      var t = tints[Math.floor(r() * tints.length)], b = 0.85 + r() * 0.3;
      ic[k * 3] = t[0] * b; ic[k * 3 + 1] = t[1] * b; ic[k * 3 + 2] = t[2] * b;
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (z < minz) minz = z; if (z > maxz) maxz = z; if (y > maxy) maxy = y;
      k++;
    }
    mesh.count = k; mesh.userData.full = k; mesh.userData.species = name;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    if (k === 0) { minx = maxx = x0; minz = maxz = z0; }
    var cx = (minx + maxx) / 2, cz = (minz + maxz) / 2;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, maxy + 0.4, cz), Math.hypot(maxx - minx, maxz - minz) / 2 + 1.2);
    mesh.userData.cx = cx; mesh.userData.cz = cz;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    this.group.add(mesh); this.meshes.push(mesh); this.total += k;
    return mesh;
  };

  Flowers.prototype.update = function (camera) {
    var cp = camera.position, md = this.maxDist;
    for (var i = 0; i < this.meshes.length; i++) {
      var m = this.meshes[i], dx = m.userData.cx - cp.x, dz = m.userData.cz - cp.z, lim = md + m.boundingSphere.radius;
      var d2 = dx * dx + dz * dz; m.visible = d2 < lim * lim;
      if (m.visible) { var f = d2 < 400 ? 1 : d2 < 1600 ? 0.55 : 0.3, c = Math.floor(m.userData.full * f); if (m.count !== c) m.count = c; }
    }
  };

  return { Flowers: Flowers, speciesData: speciesData, SPECIES: Flowers.SPECIES };
});
