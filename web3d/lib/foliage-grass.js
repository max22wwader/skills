/* Aetherion foliage - grama em laminas individuais (InstancedMesh por bloco), animada em vertex shader.
 * Interacao: ate 4 empurradores (wind.setPusher) curvam as laminas com falloff e retorno suave.
 * Zero alocacao por frame: update() so troca count/visible dos blocos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foliage-util.js'));
  else (root.AethFoliage = root.AethFoliage || {}).grass = factory(root.AethFoliage.util);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';

  /* especies por bioma: cor base/ponta, altura (m), largura (m), fracao de laminas secas */
  var BIOMES = {
    meadow:  { base: 0x2f6a1f, tip: 0x8fc447, alt: 0xb6b84a, h: [0.35, 0.8], w: [0.05, 0.085], dry: 0.05, lean: 0.25 },
    forest:  { base: 0x1f4a1a, tip: 0x4f8f35, alt: 0x6f8a30, h: [0.3, 0.7], w: [0.055, 0.09], dry: 0.03, lean: 0.2 },
    swamp:   { base: 0x2a4a22, tip: 0x7a9a3a, alt: 0x5a6a2a, h: [0.5, 1.1], w: [0.04, 0.07], dry: 0.12, lean: 0.35 },
    desert:  { base: 0x8a7a3a, tip: 0xd8c27a, alt: 0xc8a050, h: [0.2, 0.55], w: [0.04, 0.07], dry: 0.4, lean: 0.3 },
    snow:    { base: 0x4f6a52, tip: 0xc4d6c8, alt: 0xe8eef0, h: [0.15, 0.4], w: [0.045, 0.075], dry: 0.2, lean: 0.2 },
    volcanic:{ base: 0x2a1f1a, tip: 0x7a4a2a, alt: 0xa04a1a, h: [0.2, 0.5], w: [0.04, 0.07], dry: 0.3, lean: 0.35 },
    arcane:  { base: 0x1a3a4a, tip: 0x4fd0c0, alt: 0x8a7af0, h: [0.3, 0.75], w: [0.05, 0.085], dry: 0.1, lean: 0.25 }
  };
  // artbook (loop visual, rodada 4): grama dessaturada ~45% (sálvia seco e oliva acinzentado), sem perder o gradiente base->ponta
  function dessat(hex, k) {
    var r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255;
    var L = r * 0.3 + g * 0.59 + b * 0.11;
    r += (L - r) * k; g += (L - g) * k; b += (L - b) * k;
    return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
  }
  Object.keys(BIOMES).forEach(function (n) { var B = BIOMES[n]; B.base = dessat(B.base, 0.45); B.tip = dessat(B.tip, 0.45); B.alt = dessat(B.alt, 0.45); });

  /* geometria de uma lamina unitaria: altura 1, largura 1 (escala por instancia), base presa em y=0, curvatura na ponta */
  function bladeData(segs) {
    var B = new U.GeoBuilder(), rows = segs, i;
    for (i = 0; i < rows; i++) {
      var t = i / segs, hw = 0.5 * (1 - Math.pow(t, 1.6) * 0.88), z = 0.38 * Math.pow(t, 2.1);
      var g = 0.45 + 0.75 * t; // gradiente base escura -> ponta clara (multiplica a cor da instancia)
      var sw = [Math.pow(t, 1.7), 0.0, 0, 0];
      B.v(-hw, t, z, [g, g, g], sw, [0, 0.8, 0.6]);
      B.v(hw, t, z, [g, g, g], sw, [0, 0.8, 0.6]);
    }
    var tz = 0.38, tip = B.v(0, 1, tz, [1.2, 1.2, 1.2], [1, 0.0, 0, 0], [0, 0.7, 0.7]);
    for (i = 0; i < rows - 1; i++) { var a = i * 2; B.quad(a, a + 1, a + 3, a + 2); }
    var l = (rows - 1) * 2;
    B.tri(l, l + 1, tip);
    return B.finalize();
  }

  function Grass(THREE, wind, opts) {
    opts = opts || {};
    this.THREE = THREE; this.wind = wind;
    this.chunkSize = opts.chunkSize || 8;
    this.density = opts.density != null ? opts.density : 9; // laminas por m2
    this.quality = opts.quality || 'low';
    this.segments = opts.segments || (this.quality === 'low' ? 3 : 5);
    this.maxDist = opts.maxDist || 55;
    this.heightAt = opts.heightAt || null; // (x,z)->y
    this.maskAt = opts.maskAt || null;     // (x,z)->0..1 densidade
    this.biomeAt = opts.biomeAt || null;   // (x,z)->nome do bioma
    this.heightMul = opts.heightMul || null; // (x,z)->multiplicador de altura (grama alta, rodada 15)
    this.tone = opts.tone != null ? opts.tone : 1; // brilho geral das laminas
    this.extraDry = opts.extraDry || 0;    // chance extra de lamina seca (palha)
    this.widthMul = opts.widthMul || 1;    // largura das laminas (grama cheia com menos laminas)
    this.biome = opts.biome || 'meadow';
    this.seed = opts.seed != null ? opts.seed : 1337;
    this.group = new THREE.Group(); this.group.name = 'grass';
    this.chunks = [];
    this.bladeCount = 0; this.visibleBlades = 0;
    var geo = U.toGeometry(THREE, bladeData(this.segments));
    this.geometry = geo;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    wind.patch(this.material, { windAmt: 0.55, pushAmt: 1.1, noFlip: true });
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
    this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this._e = new THREE.Euler();
    this._c2 = new THREE.Color(); this._c3 = new THREE.Color();
  }

  Grass.BIOMES = BIOMES;

  /* cria blocos cobrindo [x0,x1]x[z0,z1] */
  Grass.prototype.populate = function (x0, z0, x1, z1) {
    var cs = this.chunkSize, cx0 = Math.floor(x0 / cs), cx1 = Math.ceil(x1 / cs), cz0 = Math.floor(z0 / cs), cz1 = Math.ceil(z1 / cs);
    for (var cz = cz0; cz < cz1; cz++) for (var cx = cx0; cx < cx1; cx++) this._buildChunk(cx, cz);
    return this;
  };

  Grass.prototype._buildChunk = function (cx, cz) {
    var THREE = this.THREE, cs = this.chunkSize, r = U.rng(this.seed + cx * 73856093 + cz * 19349663);
    var n = Math.round(cs * cs * this.density);
    var mesh = new THREE.InstancedMesh(this.geometry, this.material, n);
    var ic = new Float32Array(n * 3); mesh.instanceColor = new THREE.InstancedBufferAttribute(ic, 3);
    var m = this._m, q = this._q, v = this._v, s = this._s, col = this._c, e = this._e, k = 0, i;
    var minY = 1e9, maxY = -1e9;
    var cache = {};
    for (i = 0; i < n; i++) {
      var x = (cx + r()) * cs, z = (cz + r()) * cs;
      var mask = this.maskAt ? this.maskAt(x, z) : 1;
      if (r() > mask) continue;
      var y = this.heightAt ? this.heightAt(x, z) : 0;
      var bn = this.biomeAt ? this.biomeAt(x, z) : this.biome, B = BIOMES[bn] || BIOMES.meadow;
      var h = U.lerp(B.h[0], B.h[1], Math.pow(r(), 1.4)) * (this.heightMul ? this.heightMul(x, z) : 1), w = U.lerp(B.w[0], B.w[1], r()) * this.widthMul;
      e.set((r() - 0.5) * B.lean * 1.4, r() * 6.2832, (r() - 0.5) * B.lean * 1.4, 'YXZ');
      q.setFromEuler(e);
      v.set(x, y - 0.02, z); s.set(w, h, w);
      m.compose(v, q, s); mesh.setMatrixAt(k, m);
      var c = cache[bn] || (cache[bn] = { base: new THREE.Color().setHex(B.base), tip: new THREE.Color().setHex(B.tip), alt: new THREE.Color().setHex(B.alt) });
      // cor: mistura base->ponta (a ponta clara vem do gradiente vertical), variacao por lamina e laminas secas
      col.copy(c.base).lerp(c.tip, 0.35 + 0.65 * r());
      if (r() < B.dry + this.extraDry) col.lerp(c.alt, 0.5 + 0.5 * r());
      var br = (0.8 + 0.4 * r()) * this.tone; col.r *= br; col.g *= br; col.b *= br;
      ic[k * 3] = col.r; ic[k * 3 + 1] = col.g; ic[k * 3 + 2] = col.b;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      k++;
    }
    mesh.count = k; mesh.userData.full = k;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = true;
    if (k === 0) { minY = 0; maxY = 0; }
    var bs = mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3((cx + 0.5) * cs, (minY + maxY) * 0.5 + 0.5, (cz + 0.5) * cs), cs * 0.72 + (maxY - minY) * 0.5 + 1.2);
    mesh.userData.cx = bs.center.x; mesh.userData.cz = bs.center.z;
    mesh.userData.maxDistSq = 0;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    this.group.add(mesh); this.chunks.push(mesh);
    this.bladeCount += k;
    return mesh;
  };

  /* LOD por distancia: reduz count (laminas ja estao em ordem aleatoria) e esconde alem de maxDist. */
  Grass.prototype.update = function (camera, dt) {
    var cp = camera.position, md = this.maxDist, md2 = md * md, vis = 0, ch = this.chunks, hs = this.chunkSize * 0.72;
    for (var i = 0; i < ch.length; i++) {
      var c = ch[i], dx = c.userData.cx - cp.x, dz = c.userData.cz - cp.z, d2 = dx * dx + dz * dz;
      var lim = md + hs; 
      if (d2 > lim * lim) { c.visible = false; continue; }
      c.visible = true;
      var d = Math.sqrt(d2), f = d < md * 0.45 ? 1 : d < md * 0.75 ? 0.6 : 0.3;
      var cnt = Math.floor(c.userData.full * f);
      if (c.count !== cnt) c.count = cnt;
      vis += cnt;
    }
    this.visibleBlades = vis;
    void md2; void dt;
  };

  Grass.prototype.dispose = function () {
    for (var i = 0; i < this.chunks.length; i++) this.chunks[i].dispose();
    this.geometry.dispose(); this.material.dispose();
  };

  return { Grass: Grass, BIOMES: BIOMES, bladeData: bladeData };
});
