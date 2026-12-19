/* Aetherion foliage - utilitarios puros (sem THREE): RNG deterministico, vetores, GeoBuilder.
 * Formato UMD: CommonJS (node/esbuild) ou global AethFoliage.util (script classico). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.AethFoliage = root.AethFoliage || {}).util = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    function r() {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    r.range = function (lo, hi) { return lo + (hi - lo) * r(); };
    r.int = function (lo, hi) { return Math.floor(lo + (hi - lo + 1) * r()); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length) % arr.length]; };
    r.sign = function () { return r() < 0.5 ? -1 : 1; };
    return r;
  }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* cor sRGB hex -> [r,g,b] linear (vertex colors do three sao lineares) */
  function hex(h) {
    function c(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return [c((h >> 16) & 255), c((h >> 8) & 255), c(h & 255)];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function scaleCol(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

  function norm3(v) {
    var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function perp3(d) { // vetor perpendicular a d
    var a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    return norm3(cross3(d, a));
  }
  /* rotaciona v em torno do eixo unitario k por ang (Rodrigues) */
  function rot3(v, k, ang) {
    var c = Math.cos(ang), s = Math.sin(ang), d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
    var cr = cross3(k, v);
    return [v[0] * c + cr[0] * s + k[0] * d * (1 - c), v[1] * c + cr[1] * s + k[1] * d * (1 - c), v[2] * c + cr[2] * s + k[2] * d * (1 - c)];
  }

  /* Acumulador de geometria: pos/normal/color(rgb)/sway(vec4: bend, flutter, fase, brilho)/indices.
   * Normais sem valor explicito sao calculadas a partir das faces. */
  function GeoBuilder() {
    this.p = []; this.n = []; this.c = []; this.s = []; this.i = []; this.fixed = [];
  }
  GeoBuilder.prototype.vertexCount = function () { return this.p.length / 3; };
  GeoBuilder.prototype.v = function (x, y, z, col, sw, nrm) {
    var id = this.p.length / 3;
    this.p.push(x, y, z);
    this.c.push(col[0], col[1], col[2]);
    this.s.push(sw[0], sw[1], sw[2], sw[3] || 0);
    if (nrm) { this.n.push(nrm[0], nrm[1], nrm[2]); this.fixed.push(1); }
    else { this.n.push(0, 0, 0); this.fixed.push(0); }
    return id;
  };
  GeoBuilder.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  GeoBuilder.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  /* tubo ao longo de uma polilinha. pts [[x,y,z]], radii[], radial lados. colFn(i,ang01)->rgb, swFn(i,point)->[b,f,ph,g] */
  GeoBuilder.prototype.tube = function (pts, radii, radial, colFn, swFn, cap) {
    var rings = pts.length, base = this.vertexCount(), i, j;
    var prevU = null;
    for (i = 0; i < rings; i++) {
      var d;
      if (i === 0) d = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
      else if (i === rings - 1) d = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]];
      else d = [pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1], pts[i + 1][2] - pts[i - 1][2]];
      d = norm3(d);
      var u = prevU ? norm3(cross3(cross3(d, prevU), d)) : perp3(d);
      if (isNaN(u[0])) u = perp3(d);
      prevU = u;
      var w = cross3(d, u);
      for (j = 0; j < radial; j++) {
        var a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        var nx = u[0] * ca + w[0] * sa, ny = u[1] * ca + w[1] * sa, nz = u[2] * ca + w[2] * sa;
        var r = radii[i];
        this.v(pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r, colFn(i, j / radial), swFn(i, pts[i]));
      }
    }
    for (i = 0; i < rings - 1; i++) {
      for (j = 0; j < radial; j++) {
        var j2 = (j + 1) % radial;
        var a0 = base + i * radial + j, b0 = base + i * radial + j2, c0 = base + (i + 1) * radial + j2, d0 = base + (i + 1) * radial + j;
        this.i.push(a0, d0, c0, a0, c0, b0);
      }
    }
    if (cap) { // tampa na ponta (fecha o corte quando o ramo termina sem folhas)
      var last = pts[rings - 1], ci = this.v(last[0], last[1], last[2], colFn(rings - 1, 0), swFn(rings - 1, last));
      for (j = 0; j < radial; j++) this.i.push(base + (rings - 1) * radial + j, base + (rings - 1) * radial + (j + 1) % radial, ci);
    }
  };
  /* calcula normais (vertices sem normal explicita) e devolve typed arrays */
  GeoBuilder.prototype.finalize = function () {
    var nv = this.p.length / 3, P = this.p, N = this.n, I = this.i, k;
    for (k = 0; k < I.length; k += 3) {
      var a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      var vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var ids = [a, b, c];
      for (var q = 0; q < 3; q++) { var o = ids[q]; if (!this.fixed[o / 3]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; } }
    }
    for (k = 0; k < nv; k++) {
      var l = Math.sqrt(N[k * 3] * N[k * 3] + N[k * 3 + 1] * N[k * 3 + 1] + N[k * 3 + 2] * N[k * 3 + 2]);
      if (l > 1e-9) { N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l; } else if (!this.fixed[k]) { N[k * 3 + 1] = 1; }
    }
    return {
      position: new Float32Array(P), normal: new Float32Array(N), color: new Float32Array(this.c),
      sway: new Float32Array(this.s), index: nv > 65535 ? new Uint32Array(I) : new Uint16Array(I)
    };
  };


  function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul3(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

  /* tira curva (petala/folha) a partir de origin, direcao f, lado s. widthFn(t)->meia largura, curl = giro total (rad) em torno de s,
   * twist = torcao em torno do eixo da tira, upNormal = forca normal voltada para cima (flores). swFn(t,p)->sway vec4. Enrolamento unico (materiais DoubleSide). */
  function strip(B, origin, f, s, L, widthFn, curl, segs, colA, colB, swFn, twist, upNormal) {
    var p = origin, fc = f, rows = [], i, step = L / segs;
    for (i = 0; i <= segs; i++) {
      var t = i / segs, w = widthFn(t);
      var sdir = twist ? rot3(s, fc, twist * t) : s;
      var col = mix(colA, colB, t), sw = swFn(t, p), nn = norm3(cross3(sdir, fc));
      if (upNormal && nn[1] < 0.1) nn = norm3([-nn[0], Math.abs(nn[1]) + 0.35, -nn[2]]);
      var a = B.v(p[0] - sdir[0] * w, p[1] - sdir[1] * w, p[2] - sdir[2] * w, col, sw, nn);
      var b = w > 1e-5 ? B.v(p[0] + sdir[0] * w, p[1] + sdir[1] * w, p[2] + sdir[2] * w, col, sw, nn) : a;
      rows.push([a, b]);
      p = add3(p, mul3(fc, step));
      fc = rot3(fc, s, curl / segs);
    }
    for (i = 0; i < segs; i++) {
      var r0 = rows[i], r1 = rows[i + 1];
      if (r0[0] !== r0[1] && r1[0] !== r1[1]) B.quad(r0[0], r0[1], r1[1], r1[0]);
      else if (r0[0] === r0[1]) B.tri(r0[0], r1[1], r1[0]);
      else B.tri(r0[0], r0[1], r1[0]);
    }
  }

  /* Converte dados {position,normal,color,sway,index} em THREE.BufferGeometry (compartilha os typed arrays). */
  function toGeometry(THREE, d) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(d.color, 3));
    g.setAttribute('aSway', new THREE.BufferAttribute(d.sway, 4));
    g.setIndex(new THREE.BufferAttribute(d.index, 1));
    return g;
  }

  return { rng: rng, hashStr: hashStr, clamp: clamp, lerp: lerp, smoothstep: smoothstep, hex: hex, mix: mix, scaleCol: scaleCol,
    add3: add3, mul3: mul3, strip: strip, norm3: norm3, cross3: cross3, perp3: perp3, rot3: rot3, GeoBuilder: GeoBuilder, toGeometry: toGeometry };
});
