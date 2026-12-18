// Aethelgard 3D: protótipo jogável (three.js + motor de src/). Tudo procedural: sem texturas, sem sombras por padrão.
// Convenção: o motor é 2D (x, y em metros); no mundo 3D, y do motor = eixo z do three. Altura (y do three) vem do terreno.
(function () {
  'use strict';
  const W = window;
  const Combat = require('./combat'), St = require('./statuses'), Sm = require('./summons'), Anim = require('./animation'), Cam = require('./camera'),
    Input = require('./input'), Device = require('./device'), Quality = require('./quality'), Env = require('./environment'), Chr = require('./character'),
    Save = require('./save'), Store = require('./storage'), Pos = require('./position');
  // Módulos do motor expostos (testes sem WebGL e depuração).
  W.AETH_ENGINE = { Combat, Statuses: St, Summons: Sm, Animation: Anim, Camera: Cam, Input, Device, Quality, Environment: Env, Character: Chr, Save, Storage: Store, Position: Pos };
  if (W.AETH_TEST || typeof document === 'undefined') return;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RM = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- banco de dados (bundle) ----------
  const B = W.AETH_BUNDLE, tb = B.tables, meta = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(tb.items), relics: asMap(tb.relics), spells: asMap(tb.spells), monsters: asMap(tb.monsters), elements: asMap(tb.elements), recipes: asMap(tb.recipes), factions: asMap(tb.factions), currencies: asMap(tb.currencies), deities: asMap(tb.deities), quests: asMap(tb.quests), endings: asMap(tb.endings) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { categories: meta.spell_categories || [], mastery_grades: Object.keys(tb.mastery_grades).sort().map((k) => tb.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }, recipes: { services: Object.keys(meta.services || {}).map((k) => meta.services[k]) },
    },
  };
  const AURA_WINDOW = meta.reaction_window_seconds || 5;
  const ecolor = (id) => ((tb.elements[id] || {}).color) || '#b3aca0';
  const ename = (id) => ((tb.elements[id] || {}).name) || id;

  // Ícones dos elementos (mesmos glifos da versão 2D).
  const G = {
    physical: '<path d="M5 19 19 5M14 4h6v6M7 17l-3 3M6 14l4 4"/>', fire: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-10z"/>',
    water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>', ice: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    electric: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>', earth: '<path d="M3 19 9 8l4 7 3-5 5 9z"/>', air: '<path d="M3 8h11a3 3 0 1 0-3-3M3 13h16a3 3 0 1 1-3 3M3 18h8"/>',
    nature: '<path d="M5 19C5 10 11 5 20 4c0 9-5 15-14 15zM5 19 13 11"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    dark: '<path d="M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z"/>', spirit: '<path d="M12 3c-4 0-6 3-6 7v10l3-2 3 2 3-2 3 2V10c0-4-2-7-6-7zM9.5 10h.01M14.5 10h.01"/>',
    arcane: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z"/>', blood: '<path d="M12 3s5 5.5 5 10a5 5 0 0 1-10 0c0-4.5 5-10 5-10zM10 14a2 2 0 0 0 2 2"/>',
    sound: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', time: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    gravity: '<circle cx="12" cy="9" r="5"/><path d="M12 16v6M9 19l3 3 3-3"/>', crystal: '<path d="M12 2l6 7-6 13L6 9zM6 9h12M12 2v20"/>',
    dream: '<path d="M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1A4 4 0 0 1 17 17zM9 21h.01M13 21h.01M17 21h.01"/>', void: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    astral: '<path d="m12 2 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17l-5.9 3.2 1.2-6.6L2.5 9l6.6-.9z"/>',
  };
  const glyph = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[String(id).replace('ELEM_', '').toLowerCase()] || '<path d="M12 3l9 9-9 9-9-9z"/>'}</svg>`;

  // ---------- dispositivo, qualidade e renderer ----------
  const devInfo = () => ({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints || 0, width: W.innerWidth, height: W.innerHeight, pixelRatio: W.devicePixelRatio || 1, deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency, hasGamepad: !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)) });
  const device = Device.detectDevice(devInfo());
  const capAuto = (s) => (s.auto && s.profile === 'high' ? { ...s, profile: 'medium' } : s); // automático nunca passa de média (PC fraco primeiro)
  let qState = capAuto(Quality.autoProfile(device));
  let qParams = Quality.params(qState.profile);
  const canvas = $('aeth3d-canvas');
  let renderer;
  function showNoGL(msg) {
    $('loading').hidden = true; $('hud').hidden = true;
    if (msg) $('noglMsg').textContent = msg;
    $('nogl').hidden = false;
  }
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: device.capability !== 'low', powerPreference: 'high-performance', alpha: false });
    if (!renderer.getContext()) throw new Error('sem contexto');
  } catch (err) {
    showNoGL('Não foi possível iniciar o WebGL neste dispositivo (' + (err && err.message ? err.message : 'erro desconhecido') + ').');
    W.AETH3D = { ok: false, reason: 'webgl' };
    return;
  }
  renderer.shadowMap.enabled = false; // sem sombras (leve para PC fraco)

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 420);
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a4030, 0.9);
  const sun = new THREE.DirectionalLight(0xfff0d0, 0.9);
  scene.add(hemi, sun, sun.target);
  const skyCol = new THREE.Color('#86a9c9');
  scene.background = skyCol;
  scene.fog = new THREE.Fog(skyCol, 30, 90);

  const PROFILE_RADIUS = { low: 2, medium: 3, high: 4 };
  const PROFILE_PR = { low: 1, medium: 1.25, high: 1.5 };
  let chunkRadius = PROFILE_RADIUS[qState.profile];
  function resize() {
    const w = W.innerWidth, h = W.innerHeight;
    renderer.setPixelRatio(Math.min(W.devicePixelRatio || 1, PROFILE_PR[qState.profile], 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 1 ? 72 : 55; camera.updateProjectionMatrix();
    if (particles) particles.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }

  // ---------- ruído determinístico (semente de src/environment.js) ----------
  const env = Env.createEnvironment({ seed: 20260518, dayLength: 600, startHour: 9 });
  const SEED = env.seed | 0;
  function hash2(ix, iz, s) { let h = (Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(s | 0, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function vnoise(x, z, s) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, s), b = hash2(ix + 1, iz, s), c = hash2(ix, iz + 1, s), d = hash2(ix + 1, iz + 1, s);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  const WATER = -3.6;
  function groundY(x, z) {
    const n = vnoise(x / 220, z / 220, SEED) * 0.5 + vnoise(x / 90, z / 90, SEED + 1) * 0.32 + vnoise(x / 34, z / 34, SEED + 2) * 0.14 + vnoise(x / 12, z / 12, SEED + 3) * 0.04;
    let h = (n - 0.5) * 46;
    if (h < -2.2) h = -2.2 + (h + 2.2) * 0.35;
    const k = clamp((Math.hypot(x, z) - 10) / 28, 0, 1), s = k * k * (3 - 2 * k);
    return h * s + 0.6 * (1 - s);
  }
  const BIOME0 = vnoise(0, 0, SEED + 9);
  const biomeAt = (x, z) => vnoise(x / 260, z / 260, SEED + 9) - BIOME0 + 0.5; // <0.33 cinzas, meio verde, >0.66 vale dourado
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const cTmp = new THREE.Color();
  const C_ASH = new THREE.Color('#6f6d68'), C_GREEN = new THREE.Color('#4f7a3c'), C_GOLD = new THREE.Color('#b59a46'), C_SAND = new THREE.Color('#b9a673'), C_WET = new THREE.Color('#6d6048'), C_ROCK = new THREE.Color('#7b7873'), C_SNOW = new THREE.Color('#e4e6ee');
  function terrainColor(x, z, h, out) {
    const bm = biomeAt(x, z);
    out.copy(C_GREEN).lerp(C_ASH, 1 - smooth(0.25, 0.42, bm)).lerp(C_GOLD, smooth(0.58, 0.74, bm));
    if (h > 6) out.lerp(C_ROCK, smooth(6, 10, h));
    if (h > 13) out.lerp(C_SNOW, smooth(13, 17, h));
    if (h < WATER + 1.1) out.lerp(h < WATER ? C_WET : C_SAND, smooth(WATER + 1.1, WATER + 0.2, h));
    const j = 0.92 + hash2(Math.floor(x * 0.5), Math.floor(z * 0.5), SEED + 4) * 0.16;
    out.multiplyScalar(j);
    return out;
  }

  // ---------- geometria baked (vértices coloridos, uma malha por parte) ----------
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _col = new THREE.Color();
  function bake(parts) {
    const P = [], C = [];
    for (const [g, col, p, s, r] of parts) {
      const gg = g.index ? g.toNonIndexed() : g.clone();
      _e.set(...(r || [0, 0, 0])); _q.setFromEuler(_e); _v3.set(...p); _s3.set(...(s || [1, 1, 1]));
      gg.applyMatrix4(_m4.compose(_v3, _q, _s3));
      const pos = gg.attributes.position.array; _col.set(col);
      for (let i = 0; i < pos.length; i += 3) { P.push(pos[i], pos[i + 1], pos[i + 2]); C.push(_col.r, _col.g, _col.b); }
      gg.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const U = { box: new THREE.BoxGeometry(1, 1, 1), ico: new THREE.IcosahedronGeometry(0.5, 1), ico0: new THREE.IcosahedronGeometry(0.5, 0), cone: new THREE.ConeGeometry(0.5, 1, 5), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 5), dodeca: new THREE.DodecahedronGeometry(0.5, 0) };
  const vcMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

  // ---------- chunks do mundo aberto ----------
  const CS = 32, SEG = 16;
  const treeGeo = bake([
    [U.cyl, '#5b4130', [0, 0.6, 0], [0.32, 1.2, 0.32]],
    [U.cone, '#2f5a2c', [0, 2.0, 0], [2.2, 2.0, 2.2]],
    [U.cone, '#3b7035', [0, 3.0, 0], [1.6, 1.7, 1.6]],
  ]);
  const rockGeo = bake([[U.dodeca, '#8a8780', [0, 0.25, 0], [1.6, 1.0, 1.4]], [U.ico0, '#6e6c66', [0.5, 0.15, 0.3], [0.8, 0.6, 0.8]]]);
  const propMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const chunks = new Map();
  const killed = new Map(); // "cx,cz,i" -> tempo da morte
  const ckey = (cx, cz) => cx + ',' + cz;
  const TIER_POOLS = [['MOB_001'], ['MOB_001', 'MOB_002', 'MOB_004', 'MOB_008'], ['MOB_007', 'MOB_008', 'MOB_003', 'MOB_002'], ['MOB_005', 'MOB_009', 'MOB_010', 'MOB_006', 'MOB_003']];

  function buildChunk(cx, cz) {
    const geo = new THREE.PlaneGeometry(CS, CS, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = cx * CS + p.getX(i) + CS / 2, z = cz * CS + p.getZ(i) + CS / 2, h = groundY(x, z);
      p.setXYZ(i, x, h, z); terrainColor(x, z, h, cTmp); cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, terrainMat);
    const ch = { cx, cz, mesh, props: [], colliders: [], mons: [] };
    scene.add(mesh);

    const rng = Env.mulberry32(Math.floor(hash2(cx, cz, SEED + 77) * 4294967295) >>> 0);
    const veg = 0.35 + 0.65 * qParams.vegetationDensity;
    const trees = [], rocks = [];
    const nCand = Math.round(56 * veg);
    for (let i = 0; i < nCand; i++) {
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, h = groundY(x, z);
      const f = vnoise(x / 55, z / 55, SEED + 5), r = rng();
      if (h < WATER + 0.7 || h > 11 || Math.hypot(x, z) < 7 || r > f * 1.1) continue;
      trees.push([x, h - 0.05, z, 0.75 + rng() * 0.9, rng() * 6.28, biomeAt(x, z)]);
    }
    for (let i = 0; i < 4; i++) {
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, h = groundY(x, z);
      if (h < WATER + 0.4 || Math.hypot(x, z) < 6) continue;
      rocks.push([x, h - 0.1, z, 0.6 + rng() * 1.3, rng() * 6.28]);
    }
    const mk = (geoI, list, tint) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geoI, propMat, list.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
      list.forEach((t, i) => {
        q.setFromEuler(new THREE.Euler(0, t[4], 0)); pos.set(t[0], t[1], t[2]); sc.set(t[3], t[3] * (0.9 + (i % 3) * 0.12), t[3]);
        im.setMatrixAt(i, mtx.compose(pos, q, sc));
        im.setColorAt(i, tint(t, i));
      });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.frustumCulled = true;
      scene.add(im); ch.props.push(im);
      return im;
    };
    mk(treeGeo, trees, (t) => { const b = t[5]; const c = new THREE.Color('#ffffff'); if (b < 0.35) c.set('#9a9a96'); else if (b > 0.65) c.set('#ffe28a'); else c.setHSL(0.27 + (t[3] % 0.1), 0.3, 0.75); return c; });
    mk(rockGeo, rocks, () => new THREE.Color('#ffffff'));
    for (const t of trees) ch.colliders.push({ type: 'circle', x: t[0], y: t[2], r: 0.45 * t[3] });
    for (const t of rocks) ch.colliders.push({ type: 'circle', x: t[0], y: t[2], r: 0.8 * t[3] });

    // monstros determinísticos do chunk (não perto do ponto inicial)
    let idx = 0;
    const nMon = rng() < 0.24 ? (rng() < 0.25 ? 2 : 1) : 0;
    for (let i = 0; i < nMon; i++) {
      const x = cx * CS + 4 + rng() * (CS - 8), z = cz * CS + 4 + rng() * (CS - 8), d = Math.hypot(x, z), id = pickId(d, rng);
      const k = ckey(cx, cz) + ',' + idx++;
      if (groundY(x, z) < WATER + 0.6 || d < 30) continue;
      const t = killed.get(k);
      if (t !== undefined && now - t < Math.min((tb.monsters[id].respawn_seconds || 300), 240)) continue;
      ch.mons.push(spawnMonster(id, x, z, k, ch));
    }
    chunks.set(ckey(cx, cz), ch);
    return ch;
  }
  const pickId = (d, rng) => { const pool = TIER_POOLS[Math.min(3, Math.floor(d / 110))]; return pool[Math.floor(rng() * pool.length)]; };
  function disposeChunk(ch) {
    scene.remove(ch.mesh); ch.mesh.geometry.dispose();
    for (const im of ch.props) { scene.remove(im); im.dispose(); }
    for (const m of [...ch.mons]) removeMonster(m);
    chunks.delete(ckey(ch.cx, ch.cz));
  }
  function collidersNear(x, z, r) {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const ch = chunks.get(ckey(cx + i, cz + j)); if (!ch) continue;
      for (const c of ch.colliders) if (Math.abs(c.x - x) < r && Math.abs(c.y - z) < r) out.push(c);
    }
    return out;
  }
  let lastCC = [1e9, 1e9];
  function streamChunks(force, budget) {
    const cx = Math.floor(chr.pos.x / CS), cz = Math.floor(chr.pos.y / CS);
    let made = 0;
    const want = [];
    for (let i = -chunkRadius; i <= chunkRadius; i++) for (let j = -chunkRadius; j <= chunkRadius; j++) want.push([cx + i, cz + j, Math.hypot(i, j)]);
    want.sort((a, b) => a[2] - b[2]);
    for (const [x, z] of want) { if (!chunks.has(ckey(x, z))) { buildChunk(x, z); if (++made >= budget) break; } }
    for (const ch of [...chunks.values()]) if (Math.max(Math.abs(ch.cx - cx), Math.abs(ch.cz - cz)) > chunkRadius + 1) disposeChunk(ch);
    lastCC = [cx, cz];
  }
  function resetWorld() {
    for (const ch of [...chunks.values()]) disposeChunk(ch);
    streamChunks(true, 1e9);
  }

  // ---------- partículas (Points + shader de brilho) ----------
  const PMAX = 1000;
  const particles = (() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(PMAX * 3), col = new Float32Array(PMAX * 3), size = new Float32Array(PMAX), alpha = new Float32Array(PMAX);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(35048));
    geo.setAttribute('pcol', new THREE.BufferAttribute(col, 3).setUsage(35048));
    geo.setAttribute('psize', new THREE.BufferAttribute(size, 1).setUsage(35048));
    geo.setAttribute('palpha', new THREE.BufferAttribute(alpha, 1).setUsage(35048));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 pcol;attribute float psize;attribute float palpha;varying vec3 vC;varying float vA;uniform float uScale;void main(){vC=pcol;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=min(psize*uScale/max(-mv.z,0.5),96.0);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-vec2(0.5));if(d>0.5)discard;float a=smoothstep(0.5,0.0,d);gl_FragColor=vec4(vC*(0.6+a*0.8),a*vA);}',
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 5;
    scene.add(pts);
    const P = { pts, geo, mat, n: 0, next: 0, life: new Float32Array(PMAX), maxLife: new Float32Array(PMAX), vel: new Float32Array(PMAX * 3), grav: new Float32Array(PMAX), size0: new Float32Array(PMAX), grow: new Float32Array(PMAX), drag: new Float32Array(PMAX), cap: 400 };
    P.spawn = (x, y, z, vx, vy, vz, life, sz, color, grav, grow, drag) => {
      const i = P.next; P.next = (P.next + 1) % P.cap; if (i >= P.n) P.n = i + 1;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; P.vel[i * 3] = vx; P.vel[i * 3 + 1] = vy; P.vel[i * 3 + 2] = vz;
      _col.set(color); col[i * 3] = _col.r; col[i * 3 + 1] = _col.g; col[i * 3 + 2] = _col.b;
      P.life[i] = P.maxLife[i] = life; P.size0[i] = sz; size[i] = sz; alpha[i] = 1; P.grav[i] = grav || 0; P.grow[i] = grow || 0; P.drag[i] = drag || 0;
    };
    P.update = (dt) => {
      let hi = 0;
      for (let i = 0; i < P.n; i++) {
        if (P.life[i] <= 0) { alpha[i] = 0; continue; }
        P.life[i] -= dt; hi = i + 1;
        if (P.life[i] <= 0) { alpha[i] = 0; continue; }
        const k = P.life[i] / P.maxLife[i], dr = Math.max(0, 1 - P.drag[i] * dt);
        P.vel[i * 3] *= dr; P.vel[i * 3 + 2] *= dr; P.vel[i * 3 + 1] = P.vel[i * 3 + 1] * dr - P.grav[i] * dt;
        pos[i * 3] += P.vel[i * 3] * dt; pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
        alpha[i] = Math.min(1, k * 1.6); size[i] = P.size0[i] * (1 + P.grow[i] * (1 - k));
      }
      P.n = Math.max(hi, 0);
      geo.setDrawRange(0, P.n);
      geo.attributes.position.needsUpdate = true; geo.attributes.pcol.needsUpdate = true; geo.attributes.psize.needsUpdate = true; geo.attributes.palpha.needsUpdate = true;
    };
    return P;
  })();
  const pscale = () => clamp(particles.cap / 400, 0.35, 1.8);
  const rnd = (a, b) => a + Math.random() * (b - a);
  // Padrões de partícula por nome (data/elements.json: reactions[].vfx.particle) e fallback por elemento.
  const PATTERN = { lightning_arc: 'spark', ice_shatter: 'shards', fire_swirl: 'swirl', mud_splash: 'splash', steam_cloud: 'mist', vine_burst: 'burst', holy_burst: 'up', dark_spirit: 'swirl', shard_ring: 'ring', singularity: 'implode', time_freeze: 'ring', void_drain: 'implode', nightmare_mist: 'mist', star_flare: 'burst' };
  const ELEM_PATTERN = { fire: 'up', water: 'splash', ice: 'shards', electric: 'spark', earth: 'splash', air: 'swirl', nature: 'burst', light: 'up', dark: 'implode', spirit: 'mist', arcane: 'ring', blood: 'splash', sound: 'ring', time: 'ring', gravity: 'implode', crystal: 'shards', dream: 'mist', void: 'implode', astral: 'burst' };
  function fxBurst(x, y, z, color, pattern, n, power) {
    n = Math.max(4, Math.round(n * pscale())); power = power || 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, el = rnd(-0.2, 1), sp = rnd(2, 6) * power;
      const dx = Math.cos(a), dz = Math.sin(a);
      switch (pattern) {
        case 'ring': { const aa = (i / n) * 6.283; particles.spawn(x, y, z, Math.cos(aa) * 5 * power, 0.3, Math.sin(aa) * 5 * power, 0.7, 0.55, color, 0, 0.8, 1.2); break; }
        case 'up': particles.spawn(x + dx * rnd(0, 0.8), y, z + dz * rnd(0, 0.8), dx * 0.8, rnd(2, 5) * power, dz * 0.8, rnd(0.6, 1.1), rnd(0.35, 0.7), color, -1, 0.4, 0.3); break;
        case 'swirl': { const r = rnd(0.4, 1.4); particles.spawn(x + dx * r, y + rnd(0, 1.6), z + dz * r, -dz * 4 * power, rnd(0.5, 2.5), dx * 4 * power, rnd(0.6, 1), 0.45, color, 0, 0.3, 0.6); break; }
        case 'spark': particles.spawn(x, y + rnd(0, 1.4), z, dx * sp * 1.4, rnd(-1, 3), dz * sp * 1.4, rnd(0.18, 0.45), 0.3, color, 0, 0, 2); break;
        case 'shards': particles.spawn(x, y + 0.6, z, dx * sp, rnd(2, 6), dz * sp, rnd(0.6, 1.0), 0.32, color, 14, 0, 0.3); break;
        case 'splash': particles.spawn(x, y + 0.3, z, dx * sp, rnd(2, 5), dz * sp, rnd(0.5, 0.9), 0.4, color, 12, 0, 0.4); break;
        case 'mist': particles.spawn(x + dx * rnd(0, 1), y + rnd(0, 1), z + dz * rnd(0, 1), dx * 0.7, rnd(0.3, 1.2), dz * 0.7, rnd(1, 1.7), 0.9, color, -0.2, 1.4, 0.5); break;
        case 'implode': { const r = rnd(2, 3.5); particles.spawn(x + dx * r, y + rnd(0.2, 1.8), z + dz * r, -dx * r * 1.8, 0, -dz * r * 1.8, 0.7, 0.45, color, 0, -0.3, 0); break; }
        default: particles.spawn(x, y + 0.8, z, dx * sp, el * sp * 0.8 + 1, dz * sp, rnd(0.4, 0.85), 0.5, color, 4, 0, 0.5);
      }
    }
  }
  function fxRing(x, y, z, color, radius, n) {
    n = Math.max(10, Math.round(n * pscale()));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; particles.spawn(x + Math.cos(a) * radius, y + 0.25, z + Math.sin(a) * radius, Math.cos(a) * 1.2, rnd(0.2, 1.5), Math.sin(a) * 1.2, rnd(0.5, 0.9), 0.5, color, -0.5, 0.2, 0.3); }
  }

  // ---------- texto flutuante (DOM projetado) ----------
  const fxLayer = $('fx'), floaters = [];
  function floatText(txt, x, y, z, cls, color) {
    if (floaters.length > 26) { const o = floaters.shift(); o.el.remove(); }
    const el = document.createElement('div'); el.className = 'ft ' + (cls || ''); el.textContent = txt; if (color) el.style.color = color;
    fxLayer.appendChild(el);
    floaters.push({ el, x, y, z, t: 0, life: cls && cls.includes('big') ? 1.6 : 1.1, jx: rnd(-12, 12) });
  }
  const _pv = new THREE.Vector3();
  function updateFloaters(dt) {
    const w = W.innerWidth, h = W.innerHeight;
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.t += dt;
      if (f.t >= f.life) { f.el.remove(); floaters.splice(i, 1); continue; }
      _pv.set(f.x, f.y + (RM ? 0.6 : f.t * 1.1), f.z).project(camera);
      if (_pv.z > 1 || _pv.z < -1) { f.el.style.opacity = 0; continue; }
      const sx = (_pv.x * 0.5 + 0.5) * w + f.jx, sy = (-_pv.y * 0.5 + 0.5) * h;
      f.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
      f.el.style.opacity = f.t > f.life * 0.6 ? Math.max(0, 1 - (f.t - f.life * 0.6) / (f.life * 0.4)).toFixed(2) : 1;
    }
  }

  // ---------- Kael (personagem procedural) ----------
  const flatMat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const heroMats = [];
  const hm = (c) => { const m = flatMat(c); heroMats.push(m); return m; };
  const part = (g, m, p, s) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (s) o.scale.set(...s); return o; };
  function buildKael() {
    const R = {};
    const root = new THREE.Group(); root.rotation.order = 'YXZ'; R.root = root;
    const body = new THREE.Group(); body.position.y = 0.88; root.add(body); R.body = body;
    const upper = new THREE.Group(); body.add(upper); R.upper = upper;
    const cloth = hm('#3b4a6b'), trim = hm('#cfae6a'), skin = hm('#e2b88f'), hair = hm('#dcd8e8'), dark = hm('#2a2c33'), cape = hm('#8a2e2a'), wood = hm('#4a3626');
    upper.add(part(U.box, cloth, [0, 0.34, 0], [0.46, 0.58, 0.27]));
    upper.add(part(U.box, trim, [0, 0.06, 0], [0.48, 0.07, 0.29]));
    upper.add(part(U.box, trim, [0, 0.58, 0.14], [0.5, 0.06, 0.06]));
    const head = new THREE.Group(); head.position.set(0, 0.74, 0); upper.add(head); R.head = head;
    head.add(part(U.ico, skin, [0, 0.1, 0], [0.34, 0.36, 0.34]));
    head.add(part(U.ico, hair, [0, 0.17, -0.03], [0.4, 0.32, 0.4]));
    head.add(part(U.box, hair, [0, 0.0, -0.2], [0.1, 0.34, 0.1]));
    head.add(part(U.box, dark, [-0.065, 0.09, 0.165], [0.045, 0.05, 0.03]));
    head.add(part(U.box, dark, [0.065, 0.09, 0.165], [0.045, 0.05, 0.03]));
    const capeP = new THREE.Group(); capeP.position.set(0, 0.6, -0.15); upper.add(capeP); R.cape = capeP;
    capeP.add(part(U.box, cape, [0, -0.38, -0.02], [0.42, 0.8, 0.04]));
    const arm = (sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.31, 0.58, 0); upper.add(p);
      p.add(part(U.box, cloth, [0, -0.25, 0], [0.14, 0.5, 0.14])); p.add(part(U.ico0, skin, [0, -0.54, 0], [0.16, 0.16, 0.16]));
      return p;
    };
    R.armL = arm(-1); R.armR = arm(1);
    const staff = new THREE.Group(); staff.position.set(0, -0.54, 0.02); R.armR.add(staff);
    staff.add(part(U.cyl, wood, [0, 0.3, 0], [0.05, 1.7, 0.05])); staff.add(part(U.ico0, trim, [0, 1.14, 0], [0.16, 0.16, 0.16]));
    const orbMat = new THREE.MeshBasicMaterial({ color: '#ee6a22', fog: false }); R.orbMat = orbMat;
    const orb = part(U.ico, orbMat, [0, 1.3, 0], [0.22, 0.22, 0.22]); staff.add(orb); R.orb = orb;
    const leg = (sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.13, 0, 0); body.add(p);
      p.add(part(U.box, dark, [0, -0.4, 0], [0.2, 0.74, 0.22])); p.add(part(U.box, hm('#3a2d25'), [0, -0.79, 0.04], [0.22, 0.1, 0.32]));
      return p;
    };
    R.legL = leg(-1); R.legR = leg(1);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.06; root.add(blob); R.blob = blob;
    R.phase = 0; R.flash = 0; R.faceAng = 0;
    return R;
  }
  const kael = buildKael();
  scene.add(kael.root);
  const swingKey = (p) => (p < 0.3 ? lerp(0.2, -2.7, p / 0.3) : p < 0.55 ? lerp(-2.7, -0.2, (p - 0.3) / 0.25) : lerp(-0.2, 0, (p - 0.55) / 0.45));
  // Alvos de pose por estado (src/animation.js manda o estado; aqui só se desenha).
  function poseFor(st, p, ph, speed, t) {
    const o = { aL: 0, aR: 0, lL: 0, lR: 0, lean: 0, twist: 0, bob: 0, crouch: 0, cape: 0.15, aLz: 0.06, aRz: -0.06, tilt: 0 };
    switch (st) {
      case 'idle': o.aL = Math.sin(t * 1.6) * 0.05 + 0.04; o.aR = -Math.sin(t * 1.6) * 0.05; o.bob = Math.sin(t * 2.2) * 0.012; o.cape = 0.12 + Math.sin(t * 1.3) * 0.04; break;
      case 'walk': o.lL = Math.sin(ph) * 0.7; o.lR = -o.lL; o.aL = -o.lL * 0.7; o.aR = -o.lR * 0.4; o.bob = Math.abs(Math.sin(ph)) * 0.04; o.lean = 0.06; o.cape = 0.3; break;
      case 'run': o.lL = Math.sin(ph) * 1.0; o.lR = -o.lL; o.aL = -o.lL * 1.0 - 0.3; o.aR = -o.lR * 0.5 - 0.1; o.bob = Math.abs(Math.sin(ph)) * 0.075; o.lean = 0.24; o.cape = 0.75; break;
      case 'turn': o.twist = Math.sin(p * Math.PI) * 0.7; o.lean = 0.1; o.aL = -0.3; o.aR = 0.2; break;
      case 'jump': o.lL = -0.7; o.lR = 0.3; o.aL = -2.3; o.aR = -2.0; o.cape = 0.9; o.lean = 0.05; break;
      case 'fall': o.lL = 0.35; o.lR = -0.25; o.aL = -0.9; o.aR = -0.8; o.aLz = 0.9; o.aRz = -0.9; o.cape = 1.0; break;
      case 'land': o.crouch = 0.16 * (1 - p); o.lL = -0.5; o.lR = -0.5; o.aL = -0.5; o.aR = -0.4; o.lean = 0.2; break;
      case 'interact': o.aR = swingKey(p); o.twist = p < 0.3 ? -0.5 * (p / 0.3) : lerp(-0.5, 0.4, clamp((p - 0.3) / 0.25, 0, 1)) * (1 - clamp((p - 0.6) / 0.4, 0, 1)); o.aL = -0.3; o.lean = p > 0.3 && p < 0.6 ? 0.25 : 0; o.lL = -0.25; o.lR = 0.25; break;
      case 'cast': o.aL = o.aR = p < 0.35 ? lerp(-0.4, -1.0, p / 0.35) : -1.5; o.aLz = 0.25; o.aRz = -0.25; o.lean = p < 0.35 ? -0.15 : 0.18; o.lL = -0.2; o.lR = 0.2; o.cape = 0.5; break;
      case 'hurt': o.lean = -0.35; o.aL = 0.5; o.aR = 0.7; o.aLz = 0.5; o.aRz = -0.5; o.bob = -0.03; o.lL = 0.3; o.lR = -0.3; o.cape = 0.6; break;
      case 'death': o.aL = 0.4; o.aR = 0.4; o.aLz = 0.7; o.aRz = -0.7; o.cape = 0.2; break;
      default: break;
    }
    return o;
  }
  const ease = (cur, tar, k) => cur + (tar - cur) * k;
  function poseKael(R, anim, dt, speed, t, facing) {
    const st = anim.state, k = 1 - Math.exp(-(st === 'interact' || st === 'cast' ? 30 : 16) * dt);
    R.phase += dt * (st === 'run' ? 11.5 : 7.5) * (speed > 0.1 ? 1 : 0);
    const o = poseFor(st, anim.progress, R.phase, speed, t);
    R.armL.rotation.x = ease(R.armL.rotation.x, o.aL, k); R.armR.rotation.x = ease(R.armR.rotation.x, o.aR, k);
    R.armL.rotation.z = ease(R.armL.rotation.z, o.aLz, k); R.armR.rotation.z = ease(R.armR.rotation.z, o.aRz, k);
    R.legL.rotation.x = ease(R.legL.rotation.x, o.lL, k); R.legR.rotation.x = ease(R.legR.rotation.x, o.lR, k);
    R.upper.rotation.x = ease(R.upper.rotation.x, o.lean, k); R.upper.rotation.y = ease(R.upper.rotation.y, o.twist, k);
    R.body.position.y = ease(R.body.position.y, 0.88 + o.bob - o.crouch, k);
    R.cape.rotation.x = ease(R.cape.rotation.x, o.cape + Math.sin(t * 5) * 0.05 * (0.3 + speed * 0.2), k);
    // orbe pulsa ao conjurar
    const pul = st === 'cast' ? 1 + Math.sin(anim.progress * 14) * 0.25 + anim.progress * 0.6 : 1 + Math.sin(t * 3) * 0.06;
    R.orb.scale.setScalar(0.22 * pul);
    // direção
    const targetAng = Math.atan2(facing.x, facing.y);
    let d = targetAng - R.faceAng; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    R.faceAng += d * (1 - Math.exp(-14 * dt));
    R.root.rotation.y = R.faceAng;
    R.root.rotation.x = st === 'death' ? -Math.PI / 2 * Math.min(1, anim.progress * 1.2) : 0;
    R.flash = Math.max(0, R.flash - dt * 4.5);
    for (const m of heroMats) m.emissive.setRGB(R.flash * 0.5, R.flash * 0.05, R.flash * 0.05);
  }

  // ---------- monstros procedurais ----------
  const SPEC = {
    MOB_001: { a: 'quad', c1: '#6d6c70', c2: '#3c3c40', s: 0.95, fangs: 1 },
    MOB_002: { a: 'quad', c1: '#4a3a3a', c2: '#2a2020', s: 1.15, flame: 1, nohead: 1 },
    MOB_003: { a: 'biped', c1: '#6b8a3a', c2: '#c4562a', s: 0.8, hair: 1 },
    MOB_004: { a: 'quad', c1: '#8b8478', c2: '#5c574e', s: 1.0, long: 1 },
    MOB_005: { a: 'quad', c1: '#3a2f55', c2: '#d46a2a', s: 1.15, tails: 3, flame: 0 },
    MOB_006: { a: 'wing', c1: '#3f8a6a', c2: '#e8c24a', s: 1.5 },
    MOB_007: { a: 'quad', c1: '#7d8896', c2: '#444c58', s: 1.3, fangs: 2 },
    MOB_008: { a: 'quad', c1: '#c4a24a', c2: '#2b2418', s: 1.05, ears: 2 },
    MOB_009: { a: 'biped', c1: '#a8382c', c2: '#2c1a18', s: 1.45, horns: 1 },
    MOB_010: { a: 'snake', c1: '#c0501c', c2: '#ffb347', s: 1.2 },
  };
  const RARITY_S = { comum: 1, incomum: 1.05, raro: 1.15, raro_alfa: 1.25, elite: 1.2 };
  const monGeo = {};
  const mg = (k, f) => monGeo[k] || (monGeo[k] = f());
  function buildMonster(id, def) {
    const sp = SPEC[id] || { a: 'biped', c1: '#5a4a6a', c2: '#2a2030', s: 2.2, horns: 1 };
    const eye = ecolor((def.elements.primary || [])[0]);
    const mat = vcMat();
    const root = new THREE.Group(); root.rotation.order = 'YXZ';
    const inner = new THREE.Group(); root.add(inner); inner.scale.setScalar(sp.s * (RARITY_S[def.rarity] || 1.6));
    const M = { root, inner, mat, legs: [], arms: [], extras: [], sp, eye, height: 1.6 };
    const addLeg = (x, y, z, w, h) => { const g = mg('leg' + w + h + sp.c2, () => bake([[U.box, sp.c2, [0, -h / 2, 0], [w, h, w]]])); const p = new THREE.Group(); p.position.set(x, y, z); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.legs.push(p); return p; };
    const flameMat = new THREE.MeshBasicMaterial({ color: eye, fog: true }); M.flameMat = flameMat;
    if (sp.a === 'quad') {
      const L = sp.long ? 1.6 : 1.25;
      const parts = [[U.ico, sp.c1, [0, 0.78, 0], [0.7, 0.6, L]], [U.box, sp.c1, [0, 0.9, L * 0.25], [0.5, 0.4, 0.5]]];
      if (!sp.nohead) {
        parts.push([U.ico, sp.c1, [0, 1.0, L * 0.55 + 0.1], [0.42, 0.4, 0.5]], [U.box, sp.c2, [0, 0.93, L * 0.55 + 0.4], [0.22, 0.2, 0.3]],
          [U.box, eye, [-0.1, 1.06, L * 0.55 + 0.32], [0.07, 0.06, 0.04]], [U.box, eye, [0.1, 1.06, L * 0.55 + 0.32], [0.07, 0.06, 0.04]]);
        const ears = sp.ears === 2 ? 0.34 : 0.22;
        parts.push([U.cone, sp.c2, [-0.14, 1.28, L * 0.55], [0.13, ears, 0.13]], [U.cone, sp.c2, [0.14, 1.28, L * 0.55], [0.13, ears, 0.13]]);
      } else {
        parts.push([U.box, sp.c2, [0, 1.02, L * 0.55 + 0.1], [0.3, 0.3, 0.3]]);
        const fl = new THREE.Mesh(mg('flameC', () => new THREE.ConeGeometry(0.28, 0.7, 5)), flameMat); fl.position.set(0, 1.4, L * 0.55 + 0.1); inner.add(fl); M.flame = fl;
      }
      if (sp.fangs) parts.push([U.cone, '#e8e2d0', [-0.07, 0.8, L * 0.55 + 0.45], [0.05, 0.16 * sp.fangs, 0.05], [Math.PI, 0, 0]], [U.cone, '#e8e2d0', [0.07, 0.8, L * 0.55 + 0.45], [0.05, 0.16 * sp.fangs, 0.05], [Math.PI, 0, 0]]);
      const nt = sp.tails || 1;
      for (let i = 0; i < nt; i++) parts.push([U.cone, sp.c2, [(i - (nt - 1) / 2) * 0.25, 0.92, -L * 0.5 - 0.25], [0.15, 0.8, 0.15], [-1.25, 0, (i - (nt - 1) / 2) * 0.5]]);
      inner.add(new THREE.Mesh(mg('q' + id, () => bake(parts)), mat));
      addLeg(-0.22, 0.6, L * 0.32, 0.17, 0.62); addLeg(0.22, 0.6, L * 0.32, 0.17, 0.62); addLeg(-0.22, 0.6, -L * 0.32, 0.17, 0.62); addLeg(0.22, 0.6, -L * 0.32, 0.17, 0.62);
      M.height = 1.5;
    } else if (sp.a === 'biped') {
      const parts = [[U.ico, sp.c1, [0, 1.2, 0], [0.7, 0.85, 0.5]], [U.ico, sp.c1, [0, 1.85, 0.03], [0.4, 0.42, 0.4]], [U.box, eye, [-0.1, 1.9, 0.19], [0.07, 0.06, 0.04]], [U.box, eye, [0.1, 1.9, 0.19], [0.07, 0.06, 0.04]], [U.box, sp.c2, [0, 0.78, 0], [0.5, 0.18, 0.34]]];
      if (sp.horns) parts.push([U.cone, '#e8dfc8', [-0.17, 2.18, 0], [0.1, 0.32, 0.1], [0, 0, 0.4]], [U.cone, '#e8dfc8', [0.17, 2.18, 0], [0.1, 0.32, 0.1], [0, 0, -0.4]]);
      if (sp.hair) parts.push([U.cone, sp.c2, [0, 2.2, -0.02], [0.45, 0.55, 0.45]]);
      inner.add(new THREE.Mesh(mg('b' + id, () => bake(parts)), mat));
      addLeg(-0.2, 0.85, 0, 0.22, 0.85); addLeg(0.2, 0.85, 0, 0.22, 0.85);
      for (const sx of [-1, 1]) { const g = mg('arm' + sp.c2, () => bake([[U.box, sp.c1, [0, -0.35, 0], [0.18, 0.72, 0.18]]])); const p = new THREE.Group(); p.position.set(sx * 0.5, 1.5, 0); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.arms.push(p); }
      M.height = 2.6;
    } else if (sp.a === 'wing') {
      inner.add(new THREE.Mesh(mg('w' + id, () => bake([[U.ico, sp.c1, [0, 0, 0], [0.55, 0.5, 1.2]], [U.ico, sp.c1, [0, 0.12, 0.7], [0.3, 0.3, 0.38]], [U.cone, sp.c2, [0, 0.08, 1.05], [0.12, 0.34, 0.12], [Math.PI / 2, 0, 0]], [U.box, eye, [-0.08, 0.2, 0.84], [0.06, 0.06, 0.04]], [U.box, eye, [0.08, 0.2, 0.84], [0.06, 0.06, 0.04]], [U.cone, sp.c2, [0, 0, -0.9], [0.3, 1.0, 0.1], [-Math.PI / 2, 0, 0]]])), mat));
      inner.position.y = 0;
      for (const sx of [-1, 1]) { const g = mg('wing' + sp.c2, () => bake([[U.box, sp.c2, [sx * 0.7, 0, 0], [1.4, 0.05, 0.7]]])); const p = new THREE.Group(); p.position.set(sx * 0.2, 0.1, 0); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.arms.push(p); }
      M.fly = 1.9; M.height = 3.2;
    } else { // snake
      M.segs = [];
      const sg = mg('seg' + sp.c1, () => bake([[U.ico, sp.c1, [0, 0, 0], [1, 1, 1]]]));
      for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(sg, mat); const sc = i === 0 ? 0.62 : 0.55 - i * 0.03; m.scale.setScalar(sc * 1.5); inner.add(m); M.segs.push(m); }
      const fl = new THREE.Mesh(mg('flameC', () => new THREE.ConeGeometry(0.28, 0.7, 5)), flameMat); fl.position.set(0, 0.7, 0); M.segs[0].add(fl); fl.scale.setScalar(0.5); M.flame = fl;
      M.height = 1.6;
    }
    const blob = new THREE.Mesh(mg('blobG', () => new THREE.CircleGeometry(0.8, 12)), mg('blobM', () => new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.07; root.add(blob); M.blob = blob;
    return M;
  }
  // barra de vida flutuante + marcas de aura
  const barGeo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  const barBgMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65, depthTest: false, depthWrite: false, fog: false });
  const hpMat = new THREE.MeshBasicMaterial({ color: '#d4463c', depthTest: false, depthWrite: false, fog: false });
  const auraMats = {};
  const auraBarMat = (el) => auraMats['b' + el] || (auraMats['b' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), depthTest: false, depthWrite: false, fog: false }));
  const ringGeo = new THREE.RingGeometry(0.85, 1.0, 30).rotateX(-Math.PI / 2);
  const orbGeo = new THREE.IcosahedronGeometry(0.16, 0);
  const auraRingMat = (el) => auraMats['r' + el] || (auraMats['r' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  const auraOrbMat = (el) => auraMats['o' + el] || (auraMats['o' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), fog: false }));

  const mons = [];
  let monUid = 1;
  function spawnMonster(id, x, z, key, ch) {
    const def = Combat.spawnMonster(data, id);
    def.uid = monUid++; def.pos = { x, y: z };
    const M = buildMonster(id, def);
    const m = { def, id, M, key, ch, pos: def.pos, facing: { x: Math.sin(hash2(Math.floor(x), Math.floor(z), 3) * 6.28), y: Math.cos(hash2(Math.floor(x), Math.floor(z), 3) * 6.28) }, home: { x, y: z }, st: 'idle', atkCd: rnd(0.5, 1.5), atkT: 0, phase: Math.random() * 6, dying: false, deathT: 0, flash: 0, impactAt: 0, wander: null, wt: rnd(1, 4), tickAcc: 0, speed: 0, aggro: id.startsWith('BOSS') ? 26 : 15 + (def.level > 30 ? 4 : 0), auraViz: {} };
    m.bar = new THREE.Group(); m.bar.renderOrder = 20;
    const bg = new THREE.Mesh(barGeo, barBgMat); bg.scale.set(1.3, 0.16, 1); bg.position.x = -0.65; bg.renderOrder = 20;
    m.fill = new THREE.Mesh(barGeo, hpMat); m.fill.scale.set(1.24, 0.1, 1); m.fill.position.set(-0.62, 0, 0.001); m.fill.renderOrder = 21;
    m.bar.add(bg, m.fill); m.bar.position.y = M.height * (M.sp.s * (RARITY_S[def.rarity] || 1.6)) + 0.5 + (M.fly || 0);
    M.root.add(m.bar);
    M.root.position.set(x, groundY(x, z), z);
    scene.add(M.root); mons.push(m);
    return m;
  }
  function removeMonster(m) {
    scene.remove(m.M.root); m.M.mat.dispose(); m.M.flameMat.dispose();
    const i = mons.indexOf(m); if (i >= 0) mons.splice(i, 1);
    if (m.ch) { const c = m.ch.mons.indexOf(m); if (c >= 0) m.ch.mons.splice(c, 1); }
    if (focus === m) focus = null;
  }

  // ---------- estado do herói ----------
  const mastery = {}; Object.keys(tb.elements).forEach((e) => (mastery[e] = 5));
  const hero = { id: 'HERO', stats: { hp: 900, mana: 500, attack: 62, defense: 22, magic: 62, speed: 12 }, hp: 900, mana: 500, level: 99, mastery, cooldowns: {}, defeated: [], statuses: {} };
  const chr = Chr.createCharacter({ pos: { x: 0, y: 4 }, facing: { x: 0, y: -1 } });
  hero.pos = chr.pos;
  const anim = Anim.createAnimation('idle');
  let now = 0, dead = false, lastHit = -99, camYaw = -Math.PI / 2, pitchScale = 1, paused = true, timeLock = null, forcedWeather = null;
  const cam = Cam.createCamera({ yaw: camYaw, focus: { x: chr.pos.x, y: chr.pos.y }, pos: { x: chr.pos.x, y: chr.pos.y + 8 } });
  let focus = null;
  const HOT = ['SPELL_001', 'SPELL_002', 'SPELL_004', 'SPELL_015', 'SPELL_007', 'SPELL_006', 'SPELL_017', 'SPELL_008', 'SPELL_013'];
  const later = [];
  const after = (dt, fn) => later.push({ t: now + dt, fn });

  // ---------- log e HUD ----------
  const logEl = $('log');
  function log(msg, cls) {
    const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg; logEl.appendChild(d);
    while (logEl.children.length > 5) logEl.removeChild(logEl.firstChild);
  }
  const hotbar = $('hotbar'), slots = [];
  HOT.forEach((id, i) => {
    const sp = data.maps.spells.get(id), b = document.createElement('button');
    b.type = 'button'; b.className = 'slot'; b.style.setProperty('--ec', ecolor(sp.school)); b.dataset.i = i; b.dataset.key = 'btn_spell_' + (i + 1);
    const cost = Combat.spellCost(data, sp, mastery[sp.school]);
    b.setAttribute('aria-label', `${sp.name}, tecla ${i + 1}, custo ${cost.type === 'mana' ? cost.amount + ' de mana' : 'vida'}, elemento ${ename(sp.school)}`);
    b.title = `${sp.name} (${i + 1}): ${sp.description}`;
    b.innerHTML = `<span class="k">${i + 1}</span>${glyph(sp.school)}<span class="c">${cost.type === 'mana' ? cost.amount : '-'}</span><span class="cd"></span><span class="t"></span>`;
    hotbar.appendChild(b); slots.push({ b, sp, cost, cd: b.querySelector('.cd'), t: b.querySelector('.t') });
  });
  const STN = { shocked: 'Eletrocutado', frozen: 'Congelado', slowed: 'Lento', blinded: 'Cego', corrupted: 'Corrompido', silenced: 'Silenciado', armor_shred: 'Armadura rasgada', mud_locked: 'Preso na lama', stealth: 'Furtivo', bleeding: 'Sangrando', regen: 'Regeneração' };
  const fmtClock = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  const WXN = { clear: 'Céu limpo', cloudy: 'Nublado', rain: 'Chuva', storm: 'Tempestade', fog: 'Neblina' };
  let hudT = 0, fpsAcc = 0, fpsN = 0, fpsShown = 0, fpsTimer = 0;
  function updateHud(dt) {
    $('hpFill').style.width = (100 * clamp(hero.hp / hero.stats.hp, 0, 1)).toFixed(1) + '%';
    $('mpFill').style.width = (100 * clamp(hero.mana / hero.stats.mana, 0, 1)).toFixed(1) + '%';
    hudT += dt; if (hudT < 0.1) return; hudT = 0;
    $('hpTxt').textContent = `${Math.max(0, Math.round(hero.hp))} / ${hero.stats.hp}`; $('mpTxt').textContent = `${Math.round(hero.mana)} / ${hero.stats.mana}`;
    $('hpBar').setAttribute('aria-valuenow', Math.round((100 * hero.hp) / hero.stats.hp)); $('mpBar').setAttribute('aria-valuenow', Math.round((100 * hero.mana) / hero.stats.mana));
    for (const s of slots) {
      const cd = (hero.cooldowns[s.sp.id] || 0) - now, low = s.cost.type === 'mana' && hero.mana < s.cost.amount;
      s.b.classList.toggle('cool', cd > 0); s.b.classList.toggle('off', cd > 0 || low || dead);
      s.cd.style.height = cd > 0 ? Math.min(100, (100 * cd) / Combat.spellCooldown(data, s.sp, mastery[s.sp.school])) + '%' : '0';
      s.t.textContent = cd > 0 ? Math.ceil(cd) : '';
    }
    const tg = $('target');
    if (focus && !focus.dying) {
      tg.hidden = false; $('tName').textContent = focus.def.name; $('tLvl').textContent = 'Nv ' + focus.def.level;
      $('tFill').style.width = (100 * clamp(focus.def.hp / focus.def.stats.hp, 0, 1)).toFixed(1) + '%'; $('tTxt').textContent = `${Math.max(0, Math.round(focus.def.hp))} / ${focus.def.stats.hp}`;
      let h = '';
      for (const [el, t0] of Object.entries(focus.def.auras)) { const left = AURA_WINDOW - (now - t0); if (left > 0) h += `<span class="chip" style="--c:${ecolor(el)}" title="${esc(ename(el))}">${glyph(el)}${left.toFixed(1)}s</span>`; }
      for (const [k, s] of Object.entries(focus.def.statuses || {})) if (s.until > now) h += `<span class="chip" style="--c:#ff9a5c">${esc(STN[k] || k.replace(/_/g, ' '))} ${(s.until - now).toFixed(0)}s</span>`;
      $('auras').innerHTML = h;
    } else tg.hidden = true;
    $('clock').textContent = fmtClock(env.hour);
    $('wx').textContent = WXN[env.weather] || env.weather;
    $('perf').textContent = `${fpsShown} FPS · ${qState.profile}`;
  }

  // ---------- combate: alvo, magias, ataque ----------
  const camFwd = () => ({ x: Math.cos(cam.yaw), y: Math.sin(cam.yaw) });
  function pickTarget() {
    const f = camFwd(); let best = null, bs = 1e9;
    for (const m of mons) {
      if (m.dying || m.def.hp <= 0) continue;
      const dx = m.pos.x - chr.pos.x, dy = m.pos.y - chr.pos.y, d = Math.hypot(dx, dy);
      if (d > 28) continue;
      const dot = d > 0.01 ? (dx * f.x + dy * f.y) / d : 1, sc = d * (1.6 - dot);
      if (sc < bs) { bs = sc; best = m; }
    }
    return best;
  }
  const REASON = { em_recarga: 'Em recarga', mana_insuficiente: 'Mana insuficiente', dominio_insuficiente: 'Domínio insuficiente', hp_insuficiente: 'Vida insuficiente', magia_bloqueada: 'Magia bloqueada', sem_criatura_derrotada: 'Derrote uma criatura primeiro' };
  const handPos = () => { const y = groundY(chr.pos.x, chr.pos.y) + chr.z; return { x: chr.pos.x + chr.facing.x * 0.4, y: y + 1.5, z: chr.pos.y + chr.facing.y * 0.4 }; };
  const projectiles = [];
  function faceTo(x, y) { const dx = x - chr.pos.x, dy = y - chr.pos.y, d = Math.hypot(dx, dy); if (d > 0.01) chr.facing = { x: dx / d, y: dy / d }; }
  function beginState(st) {
    if (anim.state === st) return true;
    if (anim.state === 'run' || anim.state === 'land') Anim.requestState(anim, 'idle');
    return Anim.requestState(anim, st).ok;
  }
  function castSlot(i) {
    if (dead || paused) return;
    const sp = slots[i] && slots[i].sp; if (!sp) return;
    const heal = (sp.effects || []).some((e) => e.type === 'heal_allies');
    const tgt = heal ? null : (focus && !focus.dying ? focus : pickTarget());
    if (!heal && !tgt) { log('Sem alvo à vista.', 'bad'); return; }
    if (tgt && Math.hypot(tgt.pos.x - chr.pos.x, tgt.pos.y - chr.pos.y) > 28) { log('Alvo longe demais.', 'bad'); return; }
    const alive = mons.filter((m) => !m.dying && m.def.hp > 0);
    const before = new Map(alive.map((m) => [m, m.def.hp]));
    const hpHero = hero.hp;
    const res = Combat.castSpell(data, hero, sp, tgt ? tgt.def : hero, now, { allies: [], nearby: alive.filter((m) => m !== tgt).map((m) => m.def) });
    if (!res.ok) { const s = slots[i]; if (res.reason !== 'em_recarga') log(`${sp.name}: ${REASON[res.reason] || res.reason}.`, 'bad'); s.b.animate && !RM && s.b.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 160 }); return; }
    if (tgt) { faceTo(tgt.pos.x, tgt.pos.y); focus = tgt; }
    beginState('cast');
    const col = ecolor(sp.school), el = sp.school.replace('ELEM_', '').toLowerCase(), hp0 = handPos();
    kael.orbMat.color.set(col);
    if (heal) {
      after(0.2, () => { const gy = groundY(chr.pos.x, chr.pos.y); fxBurst(chr.pos.x, gy, chr.pos.y, col, 'up', 36, 1); fxRing(chr.pos.x, gy, chr.pos.y, col, 1.4, 22); const gain = Math.round(hero.hp - hpHero); floatText(gain > 0 ? '+' + gain : 'Vida cheia', chr.pos.x, gy + 2.2, chr.pos.y, 'good', '#9be07a'); });
      log(`Você conjura ${sp.name}.`, 'good');
      return;
    }
    const dist = Math.hypot(tgt.pos.x - chr.pos.x, tgt.pos.y - chr.pos.y), delay = clamp(0.18 + dist / 38, 0.2, 0.9);
    projectiles.push({ x0: hp0.x, y0: hp0.y, z0: hp0.z, tgt, t0: now + 0.15, dur: delay, color: col, pattern: ELEM_PATTERN[el] || 'burst', last: 0 });
    for (const m of alive) m.impactAt = Math.max(m.impactAt, now + 0.15 + delay);
    log(`${sp.name} (${ename(sp.school)}) em ${tgt.def.name}.`);
    const aoeEff = (sp.effects || []).find((e) => e.type === 'damage_aoe');
    after(0.15 + delay, () => {
      const ty = groundY(tgt.pos.x, tgt.pos.y) + tgt.M.height * 0.45;
      const reaction = res.reaction;
      fxBurst(tgt.pos.x, ty, tgt.pos.y, col, ELEM_PATTERN[el] || 'burst', 34, 1);
      if (aoeEff) fxRing(tgt.pos.x, groundY(tgt.pos.x, tgt.pos.y), tgt.pos.y, col, Math.min(aoeEff.radius || 4, 6), 28);
      for (const m of alive) {
        const d = before.get(m) - m.def.hp;
        if (d > 0) { m.flash = 1; const crit = m === tgt && res.isCrit; floatText((crit ? '' : '') + d + (crit ? '!' : ''), m.pos.x, groundY(m.pos.x, m.pos.y) + m.M.height * 0.9, m.pos.y, crit ? 'big' : '', crit ? '#ffd45a' : '#fff'); }
      }
      if (res.elementMultiplier === 0) floatText('Imune', tgt.pos.x, ty + 0.8, tgt.pos.y, '', '#aaa');
      else if (res.elementMultiplier > 1) floatText('Fraqueza', tgt.pos.x, ty + 1.0, tgt.pos.y, '', ecolor(sp.school));
      else if (res.elementMultiplier < 1) floatText('Resiste', tgt.pos.x, ty + 1.0, tgt.pos.y, '', '#9a9a9a');
      if (reaction) {
        const v = reaction.vfx || {}, rc = v.color || col;
        floatText(v.label || reaction.name, tgt.pos.x, ty + 1.7, tgt.pos.y, 'big', rc);
        fxBurst(tgt.pos.x, ty, tgt.pos.y, rc, PATTERN[v.particle] || 'burst', 54, 1.2);
        fxRing(tgt.pos.x, groundY(tgt.pos.x, tgt.pos.y), tgt.pos.y, rc, Math.max(1.5, Math.min(reaction.radius_m || 3, 6)), 32);
        Cam.shake(cam, v.screen_shake || 0.1);
        log(`Reação: ${reaction.name}! (x${reaction.damage_multiplier})`, 'good');
      } else if (aoeEff) Cam.shake(cam, 0.12);
    });
  }
  function attack() {
    if (dead || paused) return;
    const t = focus && !focus.dying ? focus : pickTarget();
    if (anim.state === 'interact' || anim.state === 'cast') return;
    if (t) faceTo(t.pos.x, t.pos.y);
    if (!beginState('interact')) return;
    after(0.25, () => {
      const tt = (t && !t.dying && t.def.hp > 0) ? t : null;
      if (!tt || Math.hypot(tt.pos.x - chr.pos.x, tt.pos.y - chr.pos.y) > 3.4 + tt.M.sp.s * 0.4) { floatText('Errou', chr.pos.x + chr.facing.x * 1.6, groundY(chr.pos.x, chr.pos.y) + 1.5, chr.pos.y + chr.facing.y * 1.6, '', '#aaa'); return; }
      const hp0 = tt.def.hp, r = Combat.physicalAttack(data, hero, tt.def, { now });
      const d = hp0 - tt.def.hp; tt.flash = 1; tt.impactAt = now; focus = tt;
      fxBurst(tt.pos.x, groundY(tt.pos.x, tt.pos.y) + tt.M.height * 0.5, tt.pos.y, '#e8e2d0', 'spark', 14, 0.8);
      floatText(String(d) + (r.isCrit ? '!' : ''), tt.pos.x, groundY(tt.pos.x, tt.pos.y) + tt.M.height * 0.9, tt.pos.y, r.isCrit ? 'big' : '', r.isCrit ? '#ffd45a' : '#fff');
      Cam.shake(cam, 0.05);
      log(`Golpe em ${tt.def.name}: ${d}.`);
    });
  }
  function hurtHero(dmg, from) {
    hero.hp -= dmg; lastHit = now; kael.flash = 1;
    floatText('-' + dmg, chr.pos.x, groundY(chr.pos.x, chr.pos.y) + 2.2, chr.pos.y, 'hurt');
    if (!RM) Cam.shake(cam, 0.18);
    if (hero.hp <= 0) { hero.hp = 0; dead = true; Anim.requestState(anim, 'death'); $('dead').hidden = false; $('mRespawn').focus(); log('Kael caiu.', 'bad'); return; }
    Anim.requestState(anim, 'hurt');
  }
  function killMonster(m) {
    m.dying = true; m.deathT = 0;
    if (m.key) killed.set(m.key, now);
    Sm.recordDefeat(hero, m.id);
    const drops = [];
    for (const dr of m.def.drops || []) if (Math.random() < dr.chance) { const it = data.maps.items.get(dr.item_id) || data.maps.relics.get(dr.item_id); drops.push(`${it ? it.name : dr.item_id} x${dr.min + Math.floor(Math.random() * (dr.max - dr.min + 1))}`); }
    log(`${m.def.name} foi derrotado.${drops.length ? ' Saque: ' + drops.slice(0, 3).join(', ') + '.' : ''}`, 'good');
    fxBurst(m.pos.x, groundY(m.pos.x, m.pos.y) + 0.8, m.pos.y, '#cfae6a', 'up', 24, 0.8);
  }

  // ---------- IA e animação dos monstros ----------
  function updateMonster(m, dt) {
    const M = m.M, d = m.def;
    if (m.dying) {
      m.deathT += dt;
      M.root.rotation.z = Math.min(1, m.deathT / 0.5) * (Math.PI / 2); m.bar.visible = false;
      M.root.position.y = groundY(m.pos.x, m.pos.y) - Math.max(0, m.deathT - 1.2) * 1.2;
      if (m.deathT > 2.4) removeMonster(m);
      return;
    }
    if (d.hp <= 0 && now >= m.impactAt - 0.001) { killMonster(m); return; }
    m.tickAcc += dt; if (m.tickAcc >= 1) { St.tick(d, now, 1); m.tickAcc = 0; }
    const dx = chr.pos.x - m.pos.x, dy = chr.pos.y - m.pos.y, dist = Math.hypot(dx, dy);
    const frozen = St.isImmobilized(d, now), mult = St.moveSpeedMultiplier(d, now);
    const hx = m.home.x - m.pos.x, hy = m.home.y - m.pos.y, hd = Math.hypot(hx, hy);
    let want = null, spd = 0;
    const reach = 1.5 + M.sp.s * 0.7;
    if (!dead && dist < m.aggro && !frozen && (hd < 55 || dist < 8)) {
      m.st = 'chase'; faceM(m, dx, dy, dt);
      if (dist > reach) { want = { x: dx / dist, y: dy / dist }; spd = (1.9 + d.stats.speed * 0.08) * mult; }
      else if (m.atkCd <= 0 && m.atkT <= 0) { m.atkT = 0.5; m.atkCd = 1.7; }
    } else if (hd > 3 && (dead || dist >= m.aggro || hd >= 55)) { m.st = 'return'; want = { x: hx / hd, y: hy / hd }; spd = 2.2 * mult; if (frozen) spd = 0; }
    else {
      m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(2, 5); const a = Math.random() * 6.28, r = rnd(0, 6); m.wander = { x: m.home.x + Math.cos(a) * r, y: m.home.y + Math.sin(a) * r }; }
      if (m.wander && !frozen) { const wx = m.wander.x - m.pos.x, wy = m.wander.y - m.pos.y, wd = Math.hypot(wx, wy); if (wd > 0.6) { want = { x: wx / wd, y: wy / wd }; spd = 1.0 * mult; } }
    }
    m.atkCd -= dt;
    if (m.atkT > 0) {
      m.atkT -= dt; spd = 0; want = null;
      if (m.atkT <= 0) {
        if (!dead && dist < reach + 0.9 && !frozen) {
          const r = Combat.computeDamage(data, { base: Math.round(d.stats.attack * 0.5), defense: hero.stats.defense });
          hurtHero(r.damage, m);
        }
      }
    }
    if (want) { m.facing = { x: lerp(m.facing.x, want.x, 1 - Math.exp(-8 * dt)), y: lerp(m.facing.y, want.y, 1 - Math.exp(-8 * dt)) }; m.pos.x += want.x * spd * dt; m.pos.y += want.y * spd * dt; }
    m.speed = spd; m.phase += dt * (3 + spd * 2.2) * (spd > 0 ? 1 : 0);
    // visual
    const gy = groundY(m.pos.x, m.pos.y);
    M.root.position.set(m.pos.x, gy + (M.fly ? M.fly + Math.sin(now * 3 + m.phase) * 0.2 : 0), m.pos.y);
    M.root.rotation.y = Math.atan2(m.facing.x, m.facing.y); M.root.rotation.z = 0;
    const lunge = m.atkT > 0 ? Math.sin((1 - m.atkT / 0.5) * Math.PI) : 0;
    M.inner.position.z = lunge * 0.5; M.inner.position.y = (M.fly ? 0 : Math.abs(Math.sin(m.phase)) * 0.05 * (spd > 0 ? 1 : 0)) + (spd === 0 && !M.fly ? Math.sin(now * 2 + m.phase) * 0.012 : 0);
    M.inner.rotation.x = -lunge * 0.3;
    if (M.legs.length === 4) { const s = Math.sin(m.phase) * 0.7 * (spd > 0 ? 1 : 0); M.legs[0].rotation.x = s; M.legs[3].rotation.x = s; M.legs[1].rotation.x = -s; M.legs[2].rotation.x = -s; }
    else if (M.legs.length === 2) { const s = Math.sin(m.phase) * 0.8 * (spd > 0 ? 1 : 0); M.legs[0].rotation.x = s; M.legs[1].rotation.x = -s; if (M.arms.length) { M.arms[0].rotation.x = -s * 0.8 - lunge * 1.8; M.arms[1].rotation.x = s * 0.8 - lunge * 1.8; } }
    if (M.sp.a === 'wing') { const f = Math.sin(now * 9 + m.phase) * 0.7; M.arms[0].rotation.z = f; M.arms[1].rotation.z = -f; }
    if (M.segs) for (let i = 0; i < M.segs.length; i++) { const s = M.segs[i]; s.position.set(Math.sin(now * 2.6 - i * 0.8 + m.phase) * 0.28 * (i / 3 + 0.3), 0.32 + (i === 0 ? 0.25 : 0) + (i === 0 ? 0 : Math.max(0, 0.25 - i * 0.03)), -i * 0.5); }
    if (M.flame) { M.flame.scale.y = 0.8 + Math.sin(now * 14 + m.phase) * 0.25; M.flame.rotation.y = now * 3; }
    m.flash = Math.max(0, m.flash - dt * 3.5);
    M.mat.emissive.setRGB(m.flash * 0.55, m.flash * 0.08, m.flash * 0.05);
    M.mat.color.set(frozen ? '#9fd3ff' : '#ffffff');
    // barra, auras
    const showBar = d.hp < d.stats.hp || focus === m || dist < 18;
    m.bar.visible = showBar;
    if (showBar) {
      m.bar.quaternion.copy(camera.quaternion);
      m.fill.scale.x = 1.24 * clamp(d.hp / d.stats.hp, 0, 1);
      let row = 0;
      for (const [el, t0] of Object.entries(d.auras)) {
        const left = AURA_WINDOW - (now - t0);
        let v = m.auraViz[el];
        if (left <= 0) { if (v) v.bar.visible = false; continue; }
        if (!v) { const bar = new THREE.Mesh(barGeo, auraBarMat(el)); bar.renderOrder = 22; m.bar.add(bar); v = m.auraViz[el] = { bar }; }
        v.bar.visible = true; v.bar.scale.set(1.24 * (left / AURA_WINDOW), 0.07, 1); v.bar.position.set(-0.62, -0.17 - row * 0.1, 0.002); row++;
      }
    }
    let ringN = 0;
    for (const [el, t0] of Object.entries(d.auras)) {
      const left = AURA_WINDOW - (now - t0); let v = m.auraViz[el];
      if (!v) continue;
      if (left <= 0) { if (v.ring) v.ring.visible = false; if (v.orb) v.orb.visible = false; continue; }
      if (!v.ring) { v.ring = new THREE.Mesh(ringGeo, auraRingMat(el)); v.ring.renderOrder = 6; M.root.add(v.ring); v.orb = new THREE.Mesh(orbGeo, auraOrbMat(el)); M.root.add(v.orb); }
      const k = left / AURA_WINDOW, rr = (0.9 + ringN * 0.35) * (0.6 + 0.4 * k) * (M.sp.s * 0.9 + 0.5);
      v.ring.visible = v.orb.visible = true; v.ring.scale.set(rr, 1, rr); v.ring.position.y = 0.12 + ringN * 0.04; v.ring.rotation.y = now * (1 + ringN);
      v.orb.position.set(Math.cos(now * 3 + ringN * 2) * rr, M.height * 0.4 + 0.3 + Math.sin(now * 4) * 0.12, Math.sin(now * 3 + ringN * 2) * rr);
      ringN++;
    }
  }
  function faceM(m, dx, dy, dt) { const l = Math.hypot(dx, dy) || 1; m.facing = { x: lerp(m.facing.x, dx / l, 1 - Math.exp(-10 * dt)), y: lerp(m.facing.y, dy / l, 1 - Math.exp(-10 * dt)) }; }

  // ---------- ambiente visual: dia/noite, clima ----------
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(14, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: false }));
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 8), new THREE.MeshBasicMaterial({ color: '#dfe6ff', fog: false }));
  scene.add(sunMesh, moonMesh);
  const stars = (() => {
    const p = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) { const a = Math.random() * 6.283, e = Math.acos(Math.random() * 0.95 + 0.05), r = 330; p[i * 3] = Math.sin(e) * Math.cos(a) * r; p[i * 3 + 1] = Math.cos(e) * r; p[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'void main(){gl_PointSize=2.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform float uA;void main(){gl_FragColor=vec4(1.0,1.0,0.95,uA);}' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); return pts;
  })();
  const RAIN_N = 160;
  const rain = (() => {
    const p = new Float32Array(RAIN_N * 6), g = new THREE.BufferGeometry();
    for (let i = 0; i < RAIN_N; i++) { p[i * 6] = rnd(-18, 18); p[i * 6 + 1] = rnd(0, 14); p[i * 6 + 2] = rnd(-18, 18); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(35048));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fb4d0', transparent: true, opacity: 0.55 })); l.frustumCulled = false; l.visible = false; scene.add(l); return l;
  })();
  const SKY_DAY = new THREE.Color('#86abd0'), SKY_DUSK = new THREE.Color('#d98a62'), SKY_NIGHT = new THREE.Color('#121a40'), SKY_GREY = new THREE.Color('#6d7580');
  const WEATHER_GREY = { clear: 0, cloudy: 0.35, rain: 0.6, storm: 0.8, fog: 0.5 }, WEATHER_FOG = { clear: 1, cloudy: 0.9, rain: 0.7, storm: 0.55, fog: 0.4 };
  const WEATHER_LIGHT = { clear: 1, cloudy: 0.85, rain: 0.7, storm: 0.5, fog: 0.75 };
  let fogK = 1;
  function applyEnv(dt, hx, hz) {
    const ang = ((env.hour - 6) / 12) * Math.PI, sy = Math.sin(ang), sdir = _v3.set(Math.cos(ang) * 0.8, sy, 0.35).normalize();
    const dayK = smooth(-0.1, 0.35, sy);
    skyCol.copy(SKY_NIGHT).lerp(SKY_DUSK, smooth(-0.25, 0.0, sy)).lerp(SKY_DAY, dayK);
    const grey = (WEATHER_GREY[env.weather] || 0) * (0.35 + 0.65 * dayK);
    skyCol.lerp(SKY_GREY.clone().multiplyScalar(0.25 + 0.75 * Math.max(dayK, 0.2)), grey);
    const fk = WEATHER_FOG[env.weather] || 1; fogK = lerp(fogK, fk, 1 - Math.exp(-0.8 * dt));
    const far = chunkRadius * CS * 0.95 * fogK;
    scene.fog.color.copy(skyCol); scene.fog.near = far * 0.3; scene.fog.far = far;
    const lightK = clamp(env.light, 0.12, 1);
    if (sy > 0.02) { sun.color.setHSL(0.1, 0.5 + 0.4 * (1 - dayK), 0.55 + 0.4 * dayK); sun.intensity = 0.15 + 0.95 * dayK * (WEATHER_LIGHT[env.weather] || 1); sun.position.set(hx + sdir.x * 60, sdir.y * 60 + 5, hz + sdir.z * 60); }
    else { sun.color.set('#8fa4ff'); sun.intensity = 0.5; sun.position.set(hx - sdir.x * 60, Math.abs(sdir.y) * 60 + 20, hz - sdir.z * 60); }
    sun.target.position.set(hx, 0, hz);
    hemi.color.copy(skyCol).lerp(new THREE.Color('#ffffff'), 0.3); hemi.groundColor.set('#4a4030').lerp(new THREE.Color('#10121c'), 1 - dayK);
    hemi.intensity = 0.5 + 0.45 * lightK;
    // corpos celestes e estrelas seguem a câmera
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    sunMesh.position.set(cx + sdir.x * 300, cy + sdir.y * 300, cz + sdir.z * 300); sunMesh.visible = sy > -0.05 && env.weather !== 'storm';
    moonMesh.position.set(cx - sdir.x * 300, cy - sdir.y * 300, cz - sdir.z * 300); moonMesh.visible = -sy > -0.05;
    stars.position.set(cx, cy, cz); stars.material.uniforms.uA.value = clamp(1 - dayK * 1.4, 0, 1) * (1 - grey);
    // chuva
    const raining = env.weather === 'rain' || env.weather === 'storm';
    rain.visible = raining;
    if (raining) {
      const p = rain.geometry.attributes.position.array, fall = (env.weather === 'storm' ? 26 : 18) * dt;
      for (let i = 0; i < RAIN_N; i++) {
        const o = i * 6; p[o + 1] -= fall; if (p[o + 1] < -2) { p[o] = rnd(-18, 18); p[o + 1] = 14; p[o + 2] = rnd(-18, 18); }
        p[o + 3] = p[o] - 0.12; p[o + 4] = p[o + 1] + 0.7; p[o + 5] = p[o + 2];
      }
      rain.geometry.attributes.position.needsUpdate = true; rain.position.set(cx, cy - 4, cz);
    }
  }

  // ---------- entrada (teclado, mouse, toque) ----------
  const bindings = JSON.parse(JSON.stringify(Input.DEFAULT_BINDINGS));
  bindings.attack = { keyboard: ['f'], gamepad: ['button_b'], touch: ['btn_attack'] };
  const imap = Input.createInputMap(bindings), held = new Set(), raw = [];
  const stick = { on: false, id: null, dx: 0, dy: 0 };
  let walkSlow = false;
  const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const HANDLED = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'f', 'Escape', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  W.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Shift') walkSlow = true;
    const k = keyOf(e);
    if (!HANDLED.has(k)) return;
    if (!menuOpen() || k === 'Escape') { if (e.target && e.target.tagName === 'BUTTON' && (k === ' ' || k === 'Enter')) return; e.preventDefault(); }
    if (e.repeat) return;
    raw.push({ source: 'keyboard', key: k, pressed: true });
  });
  W.addEventListener('keyup', (e) => { if (e.key === 'Shift') walkSlow = false; const k = keyOf(e); if (HANDLED.has(k)) raw.push({ source: 'keyboard', key: k, pressed: false }); });
  W.addEventListener('blur', () => { held.clear(); stick.on = false; walkSlow = false; $('knob').style.transform = ''; });
  // câmera: arrastar (mouse) / arrastar fora do joystick (toque); clique rápido do mouse = ataque
  const drag = { id: null, x: 0, y: 0, moved: 0, t: 0, type: '' };
  canvas.addEventListener('pointerdown', (e) => { if (paused) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; drag.t = performance.now(); drag.type = e.pointerType; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ok */ } canvas.focus({ preventScroll: true }); });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    camYaw += dx * 0.0065; pitchScale = clamp(pitchScale + dy * 0.004, 0.45, 1.9);
  });
  const endDrag = (e) => {
    if (e.pointerId !== drag.id) return; drag.id = null;
    if (drag.type === 'mouse' && drag.moved < 7 && performance.now() - drag.t < 400 && e.button === 0) raw.push({ source: 'touch', key: 'btn_attack', pressed: true });
  };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === drag.id) drag.id = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // joystick virtual
  const stickEl = $('stick'), knob = $('knob'), STICK_R = 46;
  const stickMove = (e) => { const r = stickEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const l = Math.hypot(dx, dy); if (l > STICK_R) { dx = (dx / l) * STICK_R; dy = (dy / l) * STICK_R; } stick.dx = dx; stick.dy = dy; knob.style.transform = `translate(${dx}px,${dy}px)`; };
  stickEl.addEventListener('pointerdown', (e) => { stick.on = true; stick.id = e.pointerId; try { stickEl.setPointerCapture(e.pointerId); } catch (_) { /* ok */ } stickMove(e); e.preventDefault(); });
  stickEl.addEventListener('pointermove', (e) => { if (stick.on && e.pointerId === stick.id) stickMove(e); });
  const stickEnd = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.dx = stick.dy = 0; knob.style.transform = ''; };
  stickEl.addEventListener('pointerup', stickEnd); stickEl.addEventListener('pointercancel', stickEnd);
  // botões de toque e barra de magias
  for (const b of document.querySelectorAll('[data-key]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); raw.push({ source: 'touch', key: b.dataset.key, pressed: true }); });
  for (const b of document.querySelectorAll('[data-key]')) b.addEventListener('keydown', (e) => { if (e.key === 'Enter') raw.push({ source: 'touch', key: b.dataset.key, pressed: true }); });

  // ---------- menu, salvar/carregar ----------
  const adapter = (() => { try { const ls = W.localStorage; ls.setItem('aeth3d:t', '1'); ls.removeItem('aeth3d:t'); return { getItem: (k) => ls.getItem(k), setItem: (k, v) => ls.setItem(k, v), removeItem: (k) => ls.removeItem(k) }; } catch (_) { return Store.memoryAdapter(); } })();
  const SLOT = 'web3d';
  const menuOpen = () => !$('menu').hidden;
  function setMenu(open) {
    $('menu').hidden = !open; paused = open;
    if (open) { $('mResume').focus(); $('menuMsg').textContent = ''; $('mQuality').value = qState.auto ? 'auto' : qState.profile; } else canvas.focus({ preventScroll: true });
  }
  const toState = () => {
    const st = Save.defaultState(data);
    st.survival.hp = Math.max(0, Math.round(hero.hp)); st.survival.dead = hero.hp <= 0; st.survival.mana = Math.round(hero.mana); st.survival.maxHp = hero.stats.hp; st.survival.maxMana = hero.stats.mana;
    st.defeated = hero.defeated.slice(-5); st.cooldowns = { ...hero.cooldowns }; st.position = { x: chr.pos.x, y: chr.pos.y };
    return st;
  };
  function saveNow() {
    const r = Store.saveGame(adapter, SLOT, toState(), data, { gameTime: now });
    const msg = r.ok ? 'Jogo salvo neste navegador.' : 'Não foi possível salvar (' + r.reason + ').';
    $('menuMsg').textContent = msg; log(msg, r.ok ? 'good' : 'bad'); return r.ok;
  }
  function loadNow() {
    const r = Store.loadGame(adapter, SLOT, data, { now });
    if (!r.ok) { const msg = r.reason === 'sem_save' ? 'Nenhum jogo salvo ainda.' : 'Save inválido (' + r.reason + ').'; $('menuMsg').textContent = msg; log(msg, 'bad'); return false; }
    const s = r.state;
    chr.pos = { x: s.position.x, y: s.position.y }; chr.vel = { x: 0, y: 0 }; hero.pos = chr.pos; cam.focus = { ...chr.pos };
    hero.hp = Math.max(1, s.survival.hp); hero.mana = s.survival.mana; hero.cooldowns = { ...s.cooldowns }; hero.defeated = (s.defeated || []).slice();
    dead = false; $('dead').hidden = true; anim.state = 'idle'; anim.time = 0; anim.progress = 0; kael.root.rotation.x = 0;
    killed.clear(); mons.slice().forEach(removeMonster); resetWorld();
    const msg = 'Jogo carregado.' + (r.recovered ? ' (cópia de segurança)' : ''); $('menuMsg').textContent = msg; log(msg, 'good'); return true;
  }
  function respawn() {
    dead = false; $('dead').hidden = true; hero.hp = hero.stats.hp; hero.mana = hero.stats.mana; chr.pos = { x: 0, y: 4 }; chr.vel = { x: 0, y: 0 }; hero.pos = chr.pos; cam.focus = { ...chr.pos };
    anim.state = 'idle'; anim.time = 0; anim.progress = 0; kael.root.rotation.x = 0; paused = menuOpen(); mons.slice().forEach(removeMonster); resetWorld(); log('Kael renasce no acampamento.', 'good');
  }
  function applyQuality(rebuild) {
    qParams = Quality.params(qState.profile); chunkRadius = PROFILE_RADIUS[qState.profile]; particles.cap = Math.min(PMAX, qParams.maxParticles); particles.next = 0;
    resize(); if (rebuild) { mons.slice().forEach(removeMonster); resetWorld(); }
  }
  $('menuBtn').addEventListener('click', () => setMenu(!menuOpen()));
  $('mResume').addEventListener('click', () => setMenu(false));
  $('mSave').addEventListener('click', saveNow);
  $('mLoad').addEventListener('click', loadNow);
  $('mRespawn').addEventListener('click', respawn);
  $('mQuality').addEventListener('change', (e) => {
    const v = e.target.value, prev = qState.profile;
    qState = v === 'auto' ? capAuto(Quality.autoProfile(device)) : Quality.setManual(qState, v);
    $('menuMsg').textContent = 'Qualidade: ' + (v === 'auto' ? 'automática (' + qState.profile + ')' : v) + '.';
    applyQuality(qState.profile !== prev);
  });
  $('mTime').addEventListener('change', (e) => { timeLock = e.target.value === '' ? null : Number(e.target.value); $('menuMsg').textContent = timeLock === null ? 'Ciclo de dia e noite ativo.' : 'Hora fixada em ' + fmtClock(timeLock) + '.'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) setMenu(true); });

  // ---------- laço principal ----------
  const STEP = 1 / 60;
  let acc = 0, last = performance.now(), yawCam = camYaw, aliveFrames = 0;
  function simulate(dt) {
    // entrada -> comandos do motor
    const evs = raw.splice(0);
    if (stick.on) evs.push({ source: 'joystick', dx: stick.dx, dy: stick.dy, radius: STICK_R });
    const actions = Input.resolve(imap, evs, held);
    let mv = { x: 0, y: 0 }, jump = false;
    for (const a of actions) {
      if (a.action === 'move') mv = a.value;
      else if (a.action === 'menu') setMenu(!menuOpen());
      else if (a.action === 'jump') jump = true;
      else if (a.action === 'attack' || a.action === 'interact') attack();
      else if (/^spell_\d$/.test(a.action)) castSlot(Number(a.action.slice(6)) - 1);
    }
    if (paused) return;
    now += dt;
    const f = camFwd(), right = { x: -f.y, y: f.x };
    let wx = f.x * -mv.y + right.x * mv.x, wy = f.y * -mv.y + right.y * mv.x;
    const busy = anim.state === 'cast' || anim.state === 'interact';
    const slow = busy ? 0.35 : 1;
    if (dead || St.isImmobilized(hero, now)) { wx = 0; wy = 0; }
    const cmd = { move: { x: wx * slow, y: wy * slow }, run: !walkSlow, jump: jump && !dead };
    Chr.stepCharacter(chr, cmd, dt, { colliders: collidersNear(chr.pos.x, chr.pos.y, 3), terrain: (p) => (groundY(p.x, p.y) < WATER + 0.25 ? 'water' : 'normal') });
    hero.pos = chr.pos;
    if (!dead) {
      Anim.updateAnimation(anim, chr, dt);
      if (anim.state === 'hurt' && anim.time > 0.29) Anim.requestState(anim, 'idle');
      hero.mana = Math.min(hero.stats.mana, hero.mana + 9 * dt);
      if (now - lastHit > 6) hero.hp = Math.min(hero.stats.hp, hero.hp + 4 * dt);
    } else Anim.updateAnimation(anim, chr, dt);
    // fila de efeitos
    for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= now) { const fn = later[i].fn; later.splice(i, 1); fn(); }
    // ambiente
    if (timeLock !== null) env.time = (((timeLock - env.startHour) / 24) % 1 + 1) % 1 * env.dayLength;
    Env.stepEnvironment(env, dt);
    if (forcedWeather) { const o = env.weather; env.weather = forcedWeather; env.light = clamp(env.light / (WEATHER_LIGHT[o] || 1) * (WEATHER_LIGHT[forcedWeather] || 1), 0, 1); }
    for (const m of mons.slice()) updateMonster(m, dt);
    // projéteis
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i], k = (now - p.t0) / p.dur;
      if (k < 0) continue;
      if (k >= 1 || p.tgt.dying && k > 0.6) { projectiles.splice(i, 1); continue; }
      const tx = p.tgt.pos.x, tz = p.tgt.pos.y, ty = groundY(tx, tz) + p.tgt.M.height * 0.45;
      const x = lerp(p.x0, tx, k), z = lerp(p.z0, tz, k), y = lerp(p.y0, ty, k) + Math.sin(k * Math.PI) * 0.6;
      p.last += dt;
      for (let j = 0; j < Math.max(1, Math.round(3 * pscale())); j++) particles.spawn(x + rnd(-0.1, 0.1), y + rnd(-0.1, 0.1), z + rnd(-0.1, 0.1), rnd(-0.6, 0.6), rnd(-0.2, 1.0), rnd(-0.6, 0.6), rnd(0.25, 0.5), p.pattern === 'spark' ? 0.4 : 0.6, p.color, 0, -0.3, 1);
      particles.spawn(x, y, z, 0, 0, 0, 0.12, 1.1, '#ffffff', 0, 0, 0);
    }
    focus = (() => { const t = pickTarget(); return t; })();
  }
  function frame(tnow) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (tnow - last) / 1000); last = tnow;
    fpsAcc += dt; fpsN++; fpsTimer += dt;
    if (fpsTimer >= 1) {
      fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; fpsTimer = 0;
      if (!paused) { const before = qState.profile; qState = capAuto(Quality.adjustForFps(qState, [fpsShown])); if (qState.profile !== before) { applyQuality(true); log('Qualidade ajustada automaticamente: ' + qState.profile + '.', 'dim'); } }
    }
    acc += dt; let steps = 0;
    while (acc >= STEP && steps < 5) { simulate(STEP); acc -= STEP; steps++; }
    if (steps === 5) acc = 0;
    if (paused && !menuOpen()) { /* morto: mantém animação de morte */ }
    // streaming de chunks
    const ccx = Math.floor(chr.pos.x / CS), ccz = Math.floor(chr.pos.y / CS);
    if (ccx !== lastCC[0] || ccz !== lastCC[1] || chunks.size < (2 * chunkRadius + 1) ** 2) streamChunks(false, 1);
    // visual do herói
    const gy = groundY(chr.pos.x, chr.pos.y);
    kael.root.position.set(chr.pos.x, gy + chr.z, chr.pos.y);
    if (!paused || dead) poseKael(kael, anim, Math.min(dt, 0.05), Math.hypot(chr.vel.x, chr.vel.y), now, chr.facing);
    // câmera (src/camera.js decide posição, foco, distância e tremor)
    const near = focus && Math.hypot(focus.pos.x - chr.pos.x, focus.pos.y - chr.pos.y) < 14;
    Cam.stepCamera(cam, { pos: chr.pos, facing: chr.facing }, Math.min(dt, 0.05), near ? 'combat' : 'exploration', { yaw: camYaw, colliders: collidersNear(cam.focus.x, cam.focus.y, 12), reduceMotion: RM });
    const fy = groundY(cam.focus.x, cam.focus.y), cpx = cam.pos.x + cam.offset.x, cpz = cam.pos.y + cam.offset.y;
    camera.position.set(cpx, Math.max(fy + cam.height * pitchScale * 0.55 + chr.z * 0.5 + 0.8, groundY(cpx, cpz) + 1.0), cpz);
    camera.lookAt(cam.focus.x, gy + chr.z + 1.3, cam.focus.y);
    applyEnv(Math.min(dt, 0.05), chr.pos.x, chr.pos.y);
    // marcador de alvo
    marker.visible = !!focus && !paused;
    if (focus) { marker.position.set(focus.pos.x, groundY(focus.pos.x, focus.pos.y) + 0.15, focus.pos.y); const s = (focus.M.sp.s * 0.9 + 0.7) * (1 + Math.sin(now * 5) * 0.05); marker.scale.set(s, 1, s); marker.rotation.y = now * 1.5; }
    water.position.set(Math.round(chr.pos.x / 8) * 8, WATER + 0.55 + Math.sin(tnow / 900) * 0.04, Math.round(chr.pos.y / 8) * 8);
    particles.update(Math.min(dt, 0.05));
    updateFloaters(dt);
    updateHud(dt);
    renderer.render(scene, camera);
  }
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f3d98a', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  marker.visible = false; marker.renderOrder = 6; scene.add(marker);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3d6f96', transparent: true, opacity: 0.72, depthWrite: false }));
  water.renderOrder = 1; scene.add(water);

  // ---------- inicialização ----------
  function start() {
    try {
      resize(); W.addEventListener('resize', resize);
      applyQuality(false);
      streamChunks(true, 1e9);
      $('loading').hidden = true; $('hud').hidden = false; $('lvl').textContent = 'Nv ' + hero.level;
      log('Bem-vindo a Aethelgard. Use WASD e as teclas 1-9.', 'good');
      log('Combine elementos em até ' + AURA_WINDOW + ' s para reações.');
      paused = false; canvas.focus({ preventScroll: true });
      last = performance.now(); requestAnimationFrame(frame);
    } catch (err) {
      showNoGL('Erro ao iniciar o mundo 3D: ' + (err && err.message ? err.message : err));
      if (W.console) console.error(err);
    }
  }
  renderer.getContext().canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); showNoGL('O contexto gráfico foi perdido. Recarregue a página.'); });

  // API de depuração/teste (também usada pelo Playwright).
  W.AETH3D = {
    ok: true, THREE, data, hero, chr, cam, env, anim, kael, mons, chunks, killed, particles, renderer, scene, camera, floaters,
    get now() { return now; }, get quality() { return qState; }, get dead() { return dead; }, get paused() { return paused; }, get focus() { return focus; },
    cast: castSlot, attack, save: saveNow, load: loadNow, setMenu, groundY, spawnNear(id, d) { const a = cam.yaw; const x = chr.pos.x + Math.cos(a) * d, z = chr.pos.y + Math.sin(a) * d; const m = spawnMonster(id, x, z, null, null); return m; },
    setHour(h) { timeLock = h; }, setWeather(w) { forcedWeather = w || null; }, teleport(x, z) { chr.pos = { x, y: z }; hero.pos = chr.pos; cam.focus = { x, y: z }; streamChunks(true, 1e9); }, setYaw(y) { camYaw = y; cam.yaw = y; },
    stats() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, chunks: chunks.size, mons: mons.length, particles: particles.n, fps: fpsShown }; },
  };
  start();
})();
