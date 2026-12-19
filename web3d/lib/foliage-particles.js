/* Aetherion foliage - folhas soltas e polen como particulas (THREE.Points) levadas pelo vento.
 * Pool fixo de typed arrays: update() nao aloca. Folhas desenhadas como silhueta de folha (rotacao no fragment shader). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foliage-util.js'));
  else (root.AethFoliage = root.AethFoliage || {}).particles = factory(root.AethFoliage.util);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';

  var LEAF_VS = [
    'attribute vec3 aColor; attribute float aSize; attribute float aSeed;',
    'uniform float uScale; varying vec3 vC; varying float vS;',
    'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;',
    '  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, 64.0); vC = aColor; vS = aSeed; }'
  ].join('\n');
  var LEAF_FS = [
    'varying vec3 vC; varying float vS;',
    'void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vS), s = sin(vS); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);',
    '  float e = (p.x * p.x) / (0.17 * 0.17) + (p.y * p.y) / (0.46 * 0.46); if (e > 1.0) discard;',
    '  float vein = smoothstep(0.0, 0.03, abs(p.x)); float edge = 1.0 - smoothstep(0.55, 1.0, e) * 0.35;',
    '  gl_FragColor = vec4(vC * (0.7 + 0.3 * vein) * edge, 1.0); }'
  ].join('\n');
  var POLLEN_FS = [
    'varying vec3 vC; varying float vS;',
    'void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0; if (d > 1.0) discard;',
    '  float a = pow(1.0 - d, 2.0) * (0.55 + 0.45 * sin(vS)); gl_FragColor = vec4(vC * a, a); }'
  ].join('\n');

  function Particles(THREE, wind, opts) {
    opts = opts || {};
    this.THREE = THREE; this.wind = wind;
    this.radius = opts.radius || 24; this.nLeaf = opts.leaves != null ? opts.leaves : 220; // 0 = sem folhas soltas (o pólen continua) this.nPollen = opts.pollen || 260;
    this.groundAt = opts.groundAt || null; this.floor = opts.floor || 0;
    this.leafColors = (opts.leafColors || [0x6aa83a, 0x8cc24a, 0xc89a2a, 0xb8641e, 0x4f8f35]).map(U.hex);
    this.group = new THREE.Group(); this.group.name = 'foliage-particles';
    this.focus = { x: 0, y: 0, z: 0 };
    this.rnd = U.rng(opts.seed || 99);
    this._w = { x: 0, y: 0, z: 0 };
    this.scale = 600;
    var n = this.nLeaf, i;
    // folhas: [0, nLeaf) ambiente + rajadas (burst) usam os mesmos slots marcados com life
    this.L = { pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), col: new Float32Array(n * 3), size: new Float32Array(n), seed: new Float32Array(n), spin: new Float32Array(n),
      life: new Float32Array(n), max: new Float32Array(n), burst: new Uint8Array(n), rest: new Float32Array(n) };
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.L.pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.L.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.L.size, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(this.L.seed, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.leafUniforms = { uScale: { value: 600 } };
    this.leafMat = new THREE.ShaderMaterial({ vertexShader: LEAF_VS, fragmentShader: LEAF_FS, uniforms: this.leafUniforms });
    this.leafPoints = new THREE.Points(g, this.leafMat); this.leafPoints.frustumCulled = false; this.group.add(this.leafPoints);
    for (i = 0; i < n; i++) this._respawnLeaf(i, true);

    var m = this.nPollen;
    this.P = { pos: new Float32Array(m * 3), vel: new Float32Array(m * 3), col: new Float32Array(m * 3), size: new Float32Array(m), seed: new Float32Array(m) };
    var g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(this.P.pos, 3)); g2.setAttribute('aColor', new THREE.BufferAttribute(this.P.col, 3));
    g2.setAttribute('aSize', new THREE.BufferAttribute(this.P.size, 1)); g2.setAttribute('aSeed', new THREE.BufferAttribute(this.P.seed, 1));
    g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.pollenUniforms = { uScale: { value: 600 } };
    this.pollenMat = new THREE.ShaderMaterial({ vertexShader: LEAF_VS, fragmentShader: POLLEN_FS, uniforms: this.pollenUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.pollenPoints = new THREE.Points(g2, this.pollenMat); this.pollenPoints.frustumCulled = false; this.group.add(this.pollenPoints);
    var pc = [U.hex(0xfff0a0), U.hex(0xffe070), U.hex(0xd8f0ff)];
    for (i = 0; i < m; i++) { this._spawnPollen(i); var c = pc[i % 3]; this.P.col[i * 3] = c[0]; this.P.col[i * 3 + 1] = c[1]; this.P.col[i * 3 + 2] = c[2]; this.P.size[i] = 0.035 + this.rnd() * 0.03; }
  }

  Particles.prototype._ground = function (x, z) { return this.groundAt ? this.groundAt(x, z) : this.floor; };

  Particles.prototype._respawnLeaf = function (i, init) {
    var L = this.L, r = this.rnd, R = this.radius, a = r() * 6.2832, d = Math.sqrt(r()) * R, x = this.focus.x + Math.cos(a) * d, z = this.focus.z + Math.sin(a) * d;
    var y = this._ground(x, z) + (init ? 0.5 + r() * 9 : 6 + r() * 4);
    L.pos[i * 3] = x; L.pos[i * 3 + 1] = y; L.pos[i * 3 + 2] = z; L.vel[i * 3] = 0; L.vel[i * 3 + 1] = 0; L.vel[i * 3 + 2] = 0;
    var c = this.leafColors[Math.floor(r() * this.leafColors.length)], b = 0.8 + r() * 0.4;
    L.col[i * 3] = c[0] * b; L.col[i * 3 + 1] = c[1] * b; L.col[i * 3 + 2] = c[2] * b;
    L.size[i] = 0.13 + r() * 0.1; L.seed[i] = r() * 6.2832; L.spin[i] = (r() - 0.5) * 5; L.life[i] = 1; L.max[i] = 1; L.burst[i] = 0; L.rest[i] = 0;
  };
  Particles.prototype._spawnPollen = function (i) {
    var r = this.rnd, R = this.radius * 0.7, a = r() * 6.2832, d = Math.sqrt(r()) * R, x = this.focus.x + Math.cos(a) * d, z = this.focus.z + Math.sin(a) * d;
    this.P.pos[i * 3] = x; this.P.pos[i * 3 + 1] = this._ground(x, z) + 0.3 + r() * 3.2; this.P.pos[i * 3 + 2] = z;
    this.P.seed[i] = r() * 6.2832;
  };

  /* explosao de folhas (ex.: ao queimar/destruir uma parte). color: [r,g,b] linear opcional */
  Particles.prototype.emitLeaves = function (x, y, z, count, color, spread) {
    var L = this.L, r = this.rnd, n = 0, i, sp = spread || 1.0;
    for (i = 0; i < this.nLeaf && n < count; i++) {
      if (L.burst[i]) continue;
      L.pos[i * 3] = x + (r() - 0.5) * sp; L.pos[i * 3 + 1] = y + (r() - 0.5) * sp * 0.6; L.pos[i * 3 + 2] = z + (r() - 0.5) * sp;
      L.vel[i * 3] = (r() - 0.5) * 2.2; L.vel[i * 3 + 1] = r() * 1.5; L.vel[i * 3 + 2] = (r() - 0.5) * 2.2;
      if (color) { var b = 0.8 + r() * 0.4; L.col[i * 3] = color[0] * b; L.col[i * 3 + 1] = color[1] * b; L.col[i * 3 + 2] = color[2] * b; }
      L.size[i] = 0.12 + r() * 0.09; L.burst[i] = 1; L.life[i] = 5 + r() * 3; L.max[i] = L.life[i]; L.rest[i] = 0;
      n++;
    }
    return n;
  };

  Particles.prototype.update = function (dt, focus, camera, viewportHeight) {
    var L = this.L, P = this.P, w = this._w, wind = this.wind, R = this.radius, R2 = R * R, i, f = this.focus;
    if (focus) { f.x = focus.x; f.y = focus.y || 0; f.z = focus.z; }
    if (viewportHeight && camera) { this.scale = viewportHeight / (2 * Math.tan(camera.fov * Math.PI / 360)); this.leafUniforms.uScale.value = this.scale; this.pollenUniforms.uScale.value = this.scale; }
    var pos = L.pos, vel = L.vel, drag = 1 - Math.exp(-1.8 * dt);
    for (i = 0; i < this.nLeaf; i++) {
      var o = i * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], gy = this._ground(x, z);
      if (L.rest[i] > 0) { // pousada no chao: some devagar e renasce
        L.rest[i] -= dt; if (L.size[i] > 0.01 && L.rest[i] < 1) L.size[i] *= 1 - dt * 1.5;
        if (L.rest[i] <= 0) this._respawnLeaf(i, false);
        continue;
      }
      wind.sample(w, x, y, z);
      vel[o] += (w.x * 0.8 - vel[o]) * drag; vel[o + 2] += (w.z * 0.8 - vel[o + 2]) * drag;
      var fall = L.burst[i] ? 1.1 : 0.55 + 0.25 * Math.sin(L.seed[i] * 3.0);
      vel[o + 1] += ((w.y * 0.6 - fall) - vel[o + 1]) * drag * 1.2;
      x += vel[o] * dt + Math.sin(L.seed[i] * 2.0 + wind.time * 2.0) * 0.012; z += vel[o + 2] * dt + Math.cos(L.seed[i] + wind.time * 1.7) * 0.012; y += vel[o + 1] * dt;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; L.seed[i] += L.spin[i] * dt;
      if (y <= gy + 0.03) { pos[o + 1] = gy + 0.03; vel[o] = vel[o + 1] = vel[o + 2] = 0; L.rest[i] = L.burst[i] ? 4 : 3; }
      else if (!L.burst[i]) { var dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > R2) this._respawnLeaf(i, false); }
      else { L.life[i] -= dt; if (L.life[i] <= 0) { L.rest[i] = 0.9; } }
    }
    var pp = P.pos, pv = P.vel;
    for (i = 0; i < this.nPollen; i++) {
      var q = i * 3, px = pp[q], py = pp[q + 1], pz = pp[q + 2];
      wind.sample(w, px, py, pz);
      var s = P.seed[i], gy2 = this._ground(px, pz);
      pv[q] += (w.x * 0.55 + Math.sin(wind.time * 0.9 + s * 3.0) * 0.15 - pv[q]) * drag; pv[q + 2] += (w.z * 0.55 + Math.cos(wind.time * 0.8 + s * 2.0) * 0.15 - pv[q + 2]) * drag;
      pv[q + 1] += (Math.sin(wind.time * 0.7 + s * 5.0) * 0.12 + w.y * 0.3 - pv[q + 1]) * drag;
      px += pv[q] * dt; py += pv[q + 1] * dt; pz += pv[q + 2] * dt;
      if (py < gy2 + 0.2) py = gy2 + 0.2; if (py > gy2 + 4.2) py = gy2 + 4.2;
      pp[q] = px; pp[q + 1] = py; pp[q + 2] = pz; P.seed[i] += dt * (1.5 + (i % 5) * 0.3);
      var ex = px - f.x, ez = pz - f.z; if (ex * ex + ez * ez > R2 * 0.5) this._spawnPollen(i);
    }
    var gl = this.leafPoints.geometry, gp = this.pollenPoints.geometry;
    gl.attributes.position.needsUpdate = true; gl.attributes.aSeed.needsUpdate = true; gl.attributes.aSize.needsUpdate = true; gl.attributes.aColor.needsUpdate = true;
    gp.attributes.position.needsUpdate = true; gp.attributes.aSeed.needsUpdate = true;
  };

  return { Particles: Particles };
});
