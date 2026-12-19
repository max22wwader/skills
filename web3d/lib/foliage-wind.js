/* Aetherion foliage - WindUniforms: vento global + empurradores, compartilhado por todos os materiais de vegetacao.
 * Uso: var wind = new AethFoliage.wind.Wind(THREE, {strength:.5});  wind.patch(material,{...});  wind.update(dt, focusXYZ);
 * Um objeto externo { sample(x,y,z,t) -> {x,y,z}|[x,y,z] } (ex.: src/wind.js) pode ser plugado em wind.external. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.AethFoliage = root.AethFoliage || {}).wind = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Atributo aSway (vec4) por vertice: x = peso de flexao (0 base .. 1 ponta), y = peso de tremulo (folhas),
   * z = fase/atraso, w = brilho emissivo. */
  var VERT_DECL = [
    'attribute vec4 aSway;',
    'varying float vGlow;',
    'uniform float uTime;',
    'uniform vec4 uWindA;', // dirX, dirZ, forca, frequencia espacial
    'uniform vec4 uWindB;', // rajada, velocidade da rajada, turbulencia, velocidade do balanco
    'uniform vec4 uPush[4];', // x,y,z,raio (posicao suavizada)
    'uniform vec4 uPushK;', // forca por empurrador (0..1, sobe rapido/desce devagar)
    'vec3 foliageOffset(vec3 wp, vec3 bp, vec4 sw, float windAmt, float pushAmt, float flutAmt) {',
    '  vec2 d = uWindA.xy; float S = uWindA.z; float t = uTime;',
    '  float ph = dot(bp.xz, d) * uWindA.w;',
    '  float gw = sin(ph * 0.5 - t * uWindB.y + sin(bp.z * 0.13 + bp.x * 0.07) * 2.0);',
    '  float gust = pow(clamp(gw * 0.5 + 0.5, 0.0, 1.0), 2.5) * uWindB.x;',
    '  float slow = sin(ph - (t - sw.z * 0.35) * uWindB.w + sw.z) * 0.5 + 0.5;',
    '  float amp = S * (0.55 + 0.45 * slow) + gust * (0.6 + 0.4 * slow);',
    '  vec2 off = d * amp;',
    '  float tb = uWindB.z;',
    '  float c1 = sin(t * 2.3 + bp.x * 1.9 + sw.z * 3.0);',
    '  float c2 = sin(t * 3.7 + bp.z * 2.3 + sw.z * 5.0);',
    '  off += vec2(c1, c2) * tb * (S + gust) * 0.55;',
    '  vec3 o = vec3(off.x, 0.0, off.y) * (windAmt * sw.x);',
    '  if (sw.y > 0.03) {',
    '  float fa = sw.y * flutAmt * (0.015 + 0.06 * (S + gust + tb * 0.5));',
    '  o += vec3(sin(t * 8.0 + sw.z * 7.0 + wp.x * 2.0), sin(t * 9.3 + sw.z * 5.0) * 0.6, cos(t * 7.7 + sw.z * 6.0 + wp.z * 2.0)) * fa; }',
    '  vec2 po = vec2(0.0); float pf = 0.0;',
    '  for (int i = 0; i < 4; i++) {',
    '    if (uPushK[i] < 0.002) continue;',
    '    vec4 p = uPush[i]; vec2 dd = wp.xz - p.xz; float dist = length(dd);',
    '    float f = 1.0 - smoothstep(0.0, p.w, dist); f = f * f * uPushK[i];',
    '    po += dd / max(dist, 0.05) * f; pf += f;',
    '  }',
    '  o.xz += po * pushAmt * sw.x;',
    '  o.y -= (length(o.xz) * 0.38 + pf * 0.25 * pushAmt) * sw.x;',
    '  return o;',
    '}'
  ].join('\n');

  var FRAG_DECL = 'varying float vGlow;\nuniform float uTime;\n';

  function Wind(THREE, opts) {
    opts = opts || {};
    this.THREE = THREE;
    this.params = {
      angle: opts.angle != null ? opts.angle : 0.6, // rad, direcao PARA onde o vento sopra (plano xz)
      strength: opts.strength != null ? opts.strength : 0.5,
      gust: opts.gust != null ? opts.gust : 0.5,
      gustSpeed: 0.9,
      turbulence: opts.turbulence != null ? opts.turbulence : 0.25,
      waveFreq: 0.35, swaySpeed: 1.6, externalScale: 1
    };
    this.time = 0;
    this.external = opts.external || null;
    this.focus = { x: 0, y: 0, z: 0 };
    var V4 = THREE.Vector4, arr = [];
    for (var i = 0; i < 4; i++) arr.push(new V4(0, -1000, 0, 0.0001));
    this.uniforms = {
      uTime: { value: 0 }, uWindA: { value: new V4(1, 0, 0.5, 0.35) }, uWindB: { value: new V4(0.5, 0.9, 0.25, 1.6) },
      uPush: { value: arr }, uPushK: { value: new V4(0, 0, 0, 0) }
    };
    // empurradores: estado alvo + suavizado (lag da posicao e retorno lento da forca)
    this.pushers = [];
    for (i = 0; i < 4; i++) this.pushers.push({ x: 0, y: -1000, z: 0, radius: 1.2, active: false, sx: 0, sy: -1000, sz: 0, k: 0 });
    this.pushRise = 14; this.pushFall = 1.6; this.pushLag = 9;
    this._tmp = { x: 0, y: 0, z: 0 };
    this._u = new Float32Array(3);
  }
  Wind.prototype.setPusher = function (i, x, y, z, radius, active) {
    var p = this.pushers[i]; if (!p) return;
    if (!p.active && active && p.k < 0.01) { p.sx = x; p.sy = y; p.sz = z; }
    p.x = x; p.y = y; p.z = z; p.radius = radius || p.radius; p.active = active !== false;
  };
  Wind.prototype.clearPusher = function (i) { if (this.pushers[i]) this.pushers[i].active = false; };

  Wind.prototype.update = function (dt, focus) {
    var p = this.params, u = this.uniforms, i;
    this.time += dt; u.uTime.value = this.time;
    if (focus) { this.focus.x = focus.x; this.focus.y = focus.y || 0; this.focus.z = focus.z; }
    var dx = Math.cos(p.angle), dz = Math.sin(p.angle), s = p.strength;
    if (this.external && typeof this.external.sample === 'function') {
      var w = this.external.sample(this.focus.x, this.focus.y, this.focus.z, this.time);
      if (w) {
        var wx = w.x != null ? w.x : w[0], wz = w.z != null ? w.z : w[2], m = Math.sqrt(wx * wx + wz * wz);
        if (m > 1e-5) { dx = wx / m; dz = wz / m; s = m * p.externalScale; }
      }
    }
    u.uWindA.value.set(dx, dz, s, p.waveFreq);
    u.uWindB.value.set(p.gust, p.gustSpeed, p.turbulence, p.swaySpeed);
    var kLag = 1 - Math.exp(-this.pushLag * dt), kUp = 1 - Math.exp(-this.pushRise * dt), kDn = 1 - Math.exp(-this.pushFall * dt);
    var K = u.uPushK.value, arr = u.uPush.value;
    for (i = 0; i < 4; i++) {
      var q = this.pushers[i];
      q.sx += (q.x - q.sx) * kLag; q.sy += (q.y - q.sy) * kLag; q.sz += (q.z - q.sz) * kLag;
      q.k += ((q.active ? 1 : 0) - q.k) * (q.active ? kUp : kDn);
      if (q.k < 0.002 && !q.active) q.k = 0;
      arr[i].set(q.sx, q.sy, q.sz, q.radius);
      if (i === 0) K.x = q.k; else if (i === 1) K.y = q.k; else if (i === 2) K.z = q.k; else K.w = q.k;
    }
  };

  /* Espelho CPU do vento (particulas). Escreve em out {x,y,z} (velocidade de vento em u/s, ~escala de forca*4). */
  Wind.prototype.sample = function (out, x, y, z) {
    var p = this.params, t = this.time, dx = Math.cos(p.angle), dz = Math.sin(p.angle), S = p.strength, ext = this.external;
    if (ext && typeof ext.sample === 'function') {
      var w = ext.sample(x, y, z, t);
      if (w) {
        var wx = w.x != null ? w.x : w[0], wz = w.z != null ? w.z : w[2], m = Math.sqrt(wx * wx + wz * wz);
        if (m > 1e-5) { dx = wx / m; dz = wz / m; S = m * p.externalScale; }
      }
    }
    var ph = (x * dx + z * dz) * p.waveFreq;
    var gw = Math.sin(ph * 0.5 - t * p.gustSpeed + Math.sin(z * 0.13 + x * 0.07) * 2);
    var gust = Math.pow(Math.max(0, Math.min(1, gw * 0.5 + 0.5)), 2.5) * p.gust;
    var amp = (S * (0.7 + 0.3 * Math.sin(ph - t * p.swaySpeed)) + gust) * 4;
    var tb = p.turbulence * (S + gust) * 4;
    out.x = dx * amp + Math.sin(t * 2.3 + x * 1.9) * tb * 0.55;
    out.z = dz * amp + Math.sin(t * 3.7 + z * 2.3) * tb * 0.55;
    out.y = Math.sin(t * 1.7 + x * 0.9 + z * 0.7) * (0.25 + tb * 0.4);
    return out;
  };

  /* Aplica o vertex shader de vegetacao a um material three (Lambert recomendado).
   * opts: windAmt (unidades de mundo por peso de flexao), pushAmt, flutterAmt (escala do tremulo), noFlip (grama: iluminacao igual nos dois lados), glow (emissivo por vertice) */
  Wind.prototype.patch = function (material, opts) {
    opts = opts || {};
    var self = this, wa = (opts.windAmt != null ? opts.windAmt : 0.5).toFixed(3), pa = (opts.pushAmt != null ? opts.pushAmt : 0.8).toFixed(3), fa = (opts.flutterAmt != null ? opts.flutterAmt : 1).toFixed(3);
    var noFlip = !!opts.noFlip, glow = opts.glow != null ? opts.glow : 0;
    var key = 'foliage|' + wa + '|' + pa + '|' + fa + '|' + noFlip + '|' + glow;
    material.userData.foliage = true;
    material.onBeforeCompile = function (shader) {
      var u = self.uniforms;
      shader.uniforms.uTime = u.uTime; shader.uniforms.uWindA = u.uWindA; shader.uniforms.uWindB = u.uWindB;
      shader.uniforms.uPush = u.uPush; shader.uniforms.uPushK = u.uPushK;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_DECL)
        .replace('#include <project_vertex>', [
          'vec4 mvPosition = vec4( transformed, 1.0 );',
          '#ifdef USE_INSTANCING',
          '  mvPosition = instanceMatrix * mvPosition;',
          '#endif',
          'vec4 fWorld = modelMatrix * mvPosition;',
          'vec4 fBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);',
          '#ifdef USE_INSTANCING',
          '  fBase = modelMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));',
          '#endif',
          'vec4 swV = aSway;', // cada instancia (lamina/flor) tem fase e amplitude proprias: nada oscila em sincronia
          '#ifdef USE_INSTANCING',
          '  float hA = fract(sin(dot(fBase.xz, vec2(12.9898, 78.233))) * 43758.5453);',
          '  float hB = fract(sin(dot(fBase.xz, vec2(39.3468, 11.135))) * 24634.6345);',
          '  swV.z += hA * 6.2831853;',
          '  swV.x *= 0.8 + 0.4 * hB;',
          '#endif',
          'fWorld.xyz += foliageOffset(fWorld.xyz, fBase.xyz, swV, ' + wa + ', ' + pa + ', ' + fa + ');',
          'vGlow = aSway.w;',
          'mvPosition = viewMatrix * fWorld;',
          'gl_Position = projectionMatrix * mvPosition;'
        ].join('\n'));
      var fr = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL);
      if (noFlip) fr = fr.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif');
      if (glow > 0) fr = fr.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance += vColor.rgb * vGlow * ' + glow.toFixed(3) + ' * (0.75 + 0.25 * sin(uTime * 2.2 + vColor.r * 9.0));\n#endif');
      shader.fragmentShader = fr;
    };
    material.customProgramCacheKey = function () { return key; };
    return material;
  };

  return { Wind: Wind, VERT_DECL: VERT_DECL };
});
