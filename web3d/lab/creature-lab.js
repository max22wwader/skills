'use strict';
// Laboratório: palco com terreno ondulado, herói com capa (WASD) e vários animais com esqueleto (IA de passeio) + controles do animal em foco.
(function () {
  const L = window.AethLib, T = window.THREE;
  L.creatureSpecies.applyData(window.LAB_DATA);
  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene();
  scene.background = new T.Color('#9fb0b8');
  scene.fog = new T.Fog('#9fb0b8', 40, 110);
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 200);
  scene.add(new T.HemisphereLight('#dfe8f0', '#4a4438', 0.95));
  const sun = new T.DirectionalLight('#fff1d6', 1.35); sun.position.set(-18, 30, 12); scene.add(sun);

  // ---- terreno ----
  const H = (x, z) => 0.38 * Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.16 * Math.sin(x * 0.31 + z * 0.23) + 0.08 * Math.sin(z * 0.7);
  (function terrain() {
    const N = 90, S = 120, g = new T.PlaneGeometry(S, S, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = H(x, z); p.setY(i, h);
      c.set('#6f7d4f').lerp(new T.Color('#8a8a63'), Math.min(1, Math.max(0, (h + 0.3) / 0.9))).multiplyScalar(0.88 + 0.12 * Math.sin(x * 1.7) * Math.sin(z * 1.3));
      col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); scene.add(m);
    // marcos de pedra para dar referência de movimento
    for (let i = 0; i < 34; i++) {
      const a = i * 2.399, r = 8 + (i * 7 % 30), x = Math.cos(a) * r, z = Math.sin(a) * r;
      const s = 0.3 + (i % 5) * 0.12, rock = new T.Mesh(new T.ConeGeometry(s, s * 2.2, 5), new T.MeshLambertMaterial({ color: i % 3 ? '#5b5a58' : '#4a4642', flatShading: true }));
      rock.position.set(x, H(x, z) + s, z); rock.rotation.y = i; scene.add(rock);
    }
  })();

  // ---- herói ----
  const hero = new T.Group(); scene.add(hero);
  const heroMat = new T.MeshLambertMaterial({ color: '#5a5664', flatShading: true }), trim = new T.MeshLambertMaterial({ color: '#e8663a', flatShading: true }), skin = new T.MeshLambertMaterial({ color: '#c9a58a', flatShading: true });
  const box = (w, h, d, m, x, y, z, par) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (par || hero).add(o); return o; };
  const torso = new T.Group(); torso.position.y = 0.95; hero.add(torso);
  box(0.42, 0.55, 0.25, heroMat, 0, 0.27, 0, torso); box(0.44, 0.1, 0.27, trim, 0, 0.02, 0, torso);
  box(0.3, 0.3, 0.28, skin, 0, 0.72, 0, torso); box(0.34, 0.1, 0.32, heroMat, 0, 0.9, 0, torso);
  box(0.16, 0.12, 0.3, heroMat, 0.26, 0.5, 0, torso); box(0.16, 0.12, 0.3, heroMat, -0.26, 0.5, 0, torso);
  const arms = [-1, 1].map((s) => { const a = new T.Group(); a.position.set(s * 0.28, 0.5, 0); box(0.11, 0.5, 0.12, heroMat, 0, -0.24, 0, a); torso.add(a); return a; });
  const legsH = [-1, 1].map((s) => { const l = new T.Group(); l.position.set(s * 0.11, 0.95, 0); box(0.15, 0.95, 0.17, heroMat, 0, -0.47, 0, l); box(0.16, 0.08, 0.26, trim, 0, -0.93, 0.04, l); hero.add(l); return l; });
  const shL = new T.Object3D(), shR = new T.Object3D();
  shL.position.set(0.19, 0.5, -0.15); shR.position.set(-0.19, 0.5, -0.15); torso.add(shL, shR);
  const heroS = { pos: new T.Vector3(0, 0, 4), vel: new T.Vector3(), yaw: Math.PI, phase: 0 };
  let cape = null, capeQ = 'high';
  function makeCape(q) {
    if (cape) { scene.remove(cape.mesh); cape.dispose(); }
    capeQ = q; cape = L.clothCape.createCape({ anchors: [shL, shR], width: 0.44, length: 1.15, quality: q });
    scene.add(cape.mesh);
  }

  // ---- animais ----
  const ROSTER = ['lobo', 'lobo', 'raposa', 'cervo', 'cervo', 'javali', 'javali', 'coelho', 'coelho', 'ave'];
  const animals = [];
  function spawn(id, seed, i) {
    const c = L.creature.createCreature(id, seed);
    const a = (i / ROSTER.length) * Math.PI * 2 + 0.3, r = 6 + (i % 4) * 3.2;
    c.object3d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); c.setHeading(Math.random() * 6.28);
    scene.add(c.object3d);
    animals.push({ c, id, tmr: Math.random() * 3, mode: 'idle', targetH: 0, runLeft: 0 });
  }
  const sel = $('species'), stateSel = $('state');
  for (const id of L.creatureSpecies.ids()) { const o = document.createElement('option'); o.value = id; o.textContent = id + ' — ' + L.creatureSpecies.SPECIES[id].name; sel.appendChild(o); }
  for (const s of ['auto', 'idle', 'walk', 'run', 'look', 'rest', 'sleep', 'jump', 'fly']) { const o = document.createElement('option'); o.value = s; o.textContent = s; stateSel.appendChild(o); }
  function build() {
    for (const a of animals) a.c.dispose(); animals.length = 0;
    ROSTER.forEach((id, i) => spawn(id, 100 + i * 13, i));
    focusIdx = 0; pickFocus();
  }
  let focusIdx = 0;
  function pickFocus() { const i = animals.findIndex((a) => a.id === sel.value); focusIdx = i < 0 ? 0 : i; }
  sel.addEventListener('change', pickFocus);

  // ---- IA de passeio dos animais fora de foco ----
  function wander(a, dt, isFocus) {
    const p = a.c.object3d.position;
    a.tmr -= dt;
    if (a.tmr <= 0) {
      const r = Math.random(), flying = a.id === 'ave';
      if (r < 0.28) { a.mode = 'idle'; a.tmr = 1.5 + Math.random() * 2.5; }
      else if (r < 0.58) { a.mode = 'walk'; a.tmr = 3 + Math.random() * 5; a.targetH = Math.random() * 6.28; }
      else if (r < 0.78) { a.mode = 'run'; a.tmr = 2 + Math.random() * 3; a.targetH = Math.random() * 6.28; }
      else if (r < 0.88) { a.mode = 'look'; a.tmr = 2 + Math.random() * 3; }
      else if (r < 0.93) { a.mode = 'rest'; a.tmr = 4 + Math.random() * 4; }
      else if (r < 0.96) { a.mode = 'sleep'; a.tmr = 4 + Math.random() * 3; }
      else if (flying && r < 0.99) { a.mode = 'fly'; a.tmr = 5 + Math.random() * 3; a.targetH = Math.random() * 6.28; }
      else { a.mode = 'jump'; a.tmr = 1.2; }
    }
    // mantém no palco
    const d = Math.hypot(p.x, p.z);
    if (d > 32) a.targetH = Math.atan2(-p.x, -p.z);
    const hd = Math.atan2(Math.sin(a.targetH - a.c.heading), Math.cos(a.targetH - a.c.heading));
    return { state: a.mode, turn: (a.mode === 'walk' || a.mode === 'run' || a.mode === 'fly') ? Math.max(-1, Math.min(1, hd * 1.6)) : 0, lookAt: a.mode === 'look' ? hero.position : null };
  }

  // ---- entrada ----
  const keys = {};
  addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Space') { e.preventDefault(); } });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  let camYaw = 0, camPitch = 0.38, camDist = 7.5, drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; camYaw -= (e.clientX - drag.x) * 0.006; camPitch = Math.max(0.05, Math.min(1.3, camPitch + (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', (e) => { camDist = Math.max(1.5, Math.min(25, camDist * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); }, { passive: false });
  const bind = (id, out) => { const el = $(id); el.addEventListener('input', () => { $(out).textContent = el.value; }); };
  bind('speed', 'speedV'); bind('turn', 'turnV'); bind('wind', 'windV'); bind('windDir', 'windDirV');
  $('capeq').addEventListener('change', (e) => makeCape(e.target.value));
  $('jump').addEventListener('click', () => { stateSel.value = 'jump'; animals[focusIdx].c.setState('jump'); });
  $('reset').addEventListener('click', () => { build(); heroS.pos.set(0, 0, 4); heroS.yaw = Math.PI; makeCape(capeQ); });

  function windFn() {
    const A = +$('wind').value, ang = (+$('windDir').value) * Math.PI / 180, dx = Math.sin(ang), dz = Math.cos(ang);
    return (x, y, z, t) => { const g = 0.65 + 0.35 * Math.sin(t * 1.3 + x * 0.25 + z * 0.2) + 0.2 * Math.sin(t * 3.7 + y * 2); return [dx * A * g, 0.12 * A * Math.sin(t * 2.1 + z), dz * A * g]; };
  }

  // ---- simulação ----
  let simT = 0;
  const fp = {};
  function stepHero(dt) {
    const run = keys.ShiftLeft || keys.ShiftRight, sp = run ? 5.6 : 2.6;
    let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), iz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    if (keys.KeyQ) camYaw += dt * 1.6; if (keys.KeyE) camYaw -= dt * 1.6;
    if (window.__lab.autoHero) { iz = 1; ix = Math.sin(simT * 0.5) * 0.9; }
    const vTarget = new T.Vector3();
    if (ix || iz) {
      const l = Math.hypot(ix, iz); ix /= l; iz /= l;
      // relativo à câmera (a câmera olha para -Z local rotacionado por camYaw)
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = -fz, rz = fx;
      vTarget.set(fx * iz + rx * -ix, 0, fz * iz + rz * -ix).normalize().multiplyScalar(sp);
      const want = Math.atan2(vTarget.x, vTarget.z);
      heroS.yaw += Math.atan2(Math.sin(want - heroS.yaw), Math.cos(want - heroS.yaw)) * Math.min(1, dt * 10);
    }
    heroS.vel.lerp(vTarget, Math.min(1, dt * 8));
    heroS.pos.addScaledVector(heroS.vel, dt);
    heroS.pos.y = H(heroS.pos.x, heroS.pos.z);
    hero.position.copy(heroS.pos); hero.rotation.y = heroS.yaw;
    const spd = heroS.vel.length(); heroS.phase += spd * dt * 2.4;
    const sw = Math.sin(heroS.phase) * Math.min(1, spd / 2.6) * 0.8;
    legsH[0].rotation.x = sw; legsH[1].rotation.x = -sw; arms[0].rotation.x = -sw * 0.8; arms[1].rotation.x = sw * 0.8;
    torso.position.y = 0.95 + Math.abs(Math.cos(heroS.phase)) * 0.03 * Math.min(1, spd / 2.6);
    torso.rotation.x = Math.min(0.25, spd * 0.045);
    hero.updateMatrixWorld(true);
  }
  const caps = [];
  function heroColliders() {
    caps.length = 0;
    const w = (o, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(o.matrixWorld);
    caps.push({ a: w(torso, 0, 0.0, 0), b: w(torso, 0, 0.6, 0), r: 0.21 });
    for (const l of legsH) caps.push({ a: w(l, 0, -0.05, 0), b: w(l, 0, -0.85, 0), r: 0.11 });
    for (const a of arms) caps.push({ a: w(a, 0, -0.05, 0), b: w(a, 0, -0.45, 0), r: 0.08 });
    return caps;
  }
  function step(dt) {
    simT += dt;
    stepHero(dt);
    const f = animals[focusIdx], manual = stateSel.value !== 'auto';
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      if (i === focusIdx && manual) {
        const st = stateSel.value, spd = +$('speed').value;
        a.c.update(dt, { state: st, speed: (st === 'walk' || st === 'run' || st === 'fly') ? spd : undefined, turn: +$('turn').value, groundHeightFn: H, lookAt: st === 'look' ? hero.position : null });
        if (st === 'jump' && a.c.state !== 'jump') stateSel.value = 'auto';
      } else {
        const c = wander(a, dt, i === focusIdx);
        a.c.update(dt, { state: c.state, turn: c.turn, groundHeightFn: H, lookAt: c.lookAt });
        if (a.mode === 'jump' && a.c.state !== 'jump') a.mode = 'idle';
      }
    }
    cape.update(dt, { heroVelocity: heroS.vel, wind: windFn(), bodyColliders: heroColliders(), ground: H });
  }
  function placeCamera() {
    const tgt = $('cam').value === 'animal' ? animals[focusIdx].c.object3d.position : heroS.pos;
    const cx = tgt.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist, cz = tgt.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist, cy = tgt.y + (tgt === heroS.pos ? 1.2 : 0.5) + Math.sin(camPitch) * camDist;
    camera.position.set(cx, Math.max(cy, H(cx, cz) + 0.3), cz);
    camera.lookAt(tgt.x, tgt.y + (tgt === heroS.pos ? 1.1 : 0.4), tgt.z);
  }
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  function render() { placeCamera(); renderer.render(scene, camera); }
  let last = performance.now(), fpsN = 0, fpsT = 0, fps = 0, raf = true;
  function frame(now) {
    if (!window.__lab.manual) {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      step(dt); render();
      fpsN++; fpsT += dt; if (fpsT >= 0.5) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
      const tri = animals.reduce((s, a) => s + a.c.triCount, 0);
      $('hud').textContent = 'FPS ' + fps.toFixed(0) + '\nanimais ' + animals.length + ' · tris ' + tri + '\ncapa ' + capeQ;
    }
    requestAnimationFrame(frame);
  }
  build(); makeCape('high');
  window.__lab = {
    manual: false, autoHero: false, scene, camera, renderer, animals, hero, heroS, H,
    get cape() { return cape; }, get fps() { return fps; },
    setCam(o) { if (o.yaw != null) camYaw = o.yaw; if (o.pitch != null) camPitch = o.pitch; if (o.dist != null) camDist = o.dist; if (o.mode) $('cam').value = o.mode; },
    focus(id, state, speed, turn) { sel.value = id; pickFocus(); stateSel.value = state || 'auto'; if (speed != null) { $('speed').value = speed; $('speedV').textContent = speed; } if (turn != null) { $('turn').value = turn; } },
    advance(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) step(1 / 60); render(); },
    render, step, keys,
  };
  requestAnimationFrame(frame);
})();
