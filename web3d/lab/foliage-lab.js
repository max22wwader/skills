/* Laboratorio de vegetacao viva (Aetherion). Usa THREE (vendor/three-lab) e AethFoliage (web3d/lib/foliage-*.js). */
(function () {
  'use strict';
  var errors = [];
  window.addEventListener('error', function (e) { errors.push(String(e.message)); });
  var qs = new URLSearchParams(location.search);
  var quality = qs.get('q') || 'low';
  var F = window.AethFoliage, U = F.util;
  var canvas = document.getElementById('c');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 1.5));
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd0e6);
  scene.fog = new THREE.Fog(0xb4d8e4, 38, 105);
  var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x8a9a62, 1.1));
  var sun = new THREE.DirectionalLight(0xfff0cc, 1.55); sun.position.set(-30, 50, 20); scene.add(sun);

  // ---- terreno
  function heightAt(x, z) { return Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.45 + Math.sin(x * 0.27 + z * 0.19) * 0.12; }
  (function () {
    var N = 70, S = 140, g = new THREE.PlaneGeometry(S, S, N, N), p = g.attributes.position, c = new Float32Array(p.count * 3), k;
    g.rotateX(-Math.PI / 2);
    var a = U.hex(0x3e6a2a), b = U.hex(0x6a5a34), d = U.hex(0x2a4a22);
    for (k = 0; k < p.count; k++) {
      var x = p.getX(k), z = p.getZ(k); p.setY(k, heightAt(x, z));
      var n = 0.5 + 0.5 * Math.sin(x * 0.4) * Math.sin(z * 0.37), col = U.mix(U.mix(a, d, n), b, U.smoothstep(26, 60, Math.hypot(x, z)) * 0.8);
      c[k * 3] = col[0]; c[k * 3 + 1] = col[1]; c[k * 3 + 2] = col[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
  })();

  var wind = new F.Wind(THREE, { angle: 0.6, strength: 0.5, gust: 0.5, turbulence: 0.25 });
  var TREE_SPOTS = [['oak', -8, -7, 11], ['birch', 7, -10, 12], ['willow', 11, 6, 13], ['pine', -11, 8, 14], ['oak', 1, 12, 15]];
  function nearTree(x, z) { for (var i = 0; i < TREE_SPOTS.length; i++) { var t = TREE_SPOTS[i]; if (Math.hypot(x - t[1], z - t[2]) < 0.7) return true; } return false; }

  // ---- grama
  var density = +(qs.get('density') || (quality === 'low' ? 9 : 16));
  var half = +(qs.get('half') || 24);
  var grass = new F.Grass(THREE, wind, { quality: quality, density: density, chunkSize: 8, maxDist: 60, heightAt: heightAt, maskAt: function (x, z) { return nearTree(x, z) ? 0 : 1; },
    biomeAt: function (x, z) { return x > 12 && z < -4 ? 'arcane' : x < -14 ? 'forest' : 'meadow'; } });
  grass.populate(-half, -half, half, half);
  scene.add(grass.group);

  // ---- flores
  var flowers = new F.Flowers(THREE, wind, { quality: quality });
  flowers.scatter('daisy', 220, { x0: -12, z0: -4, x1: 8, z1: 14, clusters: 14, spread: 2.2, heightAt: heightAt, seed: 1 });
  flowers.scatter('lily', 70, { x0: 2, z0: -14, x1: 16, z1: 0, clusters: 6, spread: 1.8, heightAt: heightAt, seed: 2 });
  flowers.scatter('bluebell', 120, { x0: -18, z0: -16, x1: 0, z1: 4, clusters: 8, spread: 2.0, heightAt: heightAt, seed: 3 });
  flowers.scatter('arcane', 70, { x0: 12, z0: -16, x1: 22, z1: -4, clusters: 6, spread: 1.7, heightAt: heightAt, seed: 4 });
  scene.add(flowers.group);

  // ---- particulas
  var particles = new F.Particles(THREE, wind, { radius: 26, leaves: 220, pollen: 280, groundAt: heightAt });
  scene.add(particles.group);

  // ---- arvores
  var trees = [], tmpV = new THREE.Vector3();
  function spawnTrees() {
    trees.forEach(function (t) { scene.remove(t.group); t.dispose(); }); trees.length = 0;
    TREE_SPOTS.forEach(function (s, i) {
      var model = F.Tree.generate(s[3], { species: s[0] });
      var obj = F.Tree.createTreeObject(THREE, wind, model, { spread: 1.3, onRemove: function (part, o) {
        o.partWorld(part, tmpV);
        if (part.kind === 'leaves') particles.emitLeaves(tmpV.x, tmpV.y, tmpV.z, 5, null, 0.8);
        else if (part.level >= 1 && part.kind !== 'root' && part.level < 3) particles.emitLeaves(tmpV.x, tmpV.y, tmpV.z, 3, null, 1.5);
      } });
      obj.group.position.set(s[1], heightAt(s[1], s[2]) - 0.02, s[2]); obj.name = s[0] + i;
      scene.add(obj.group); trees.push(obj);
    });
    var sel = document.getElementById('s-tree'); sel.innerHTML = '';
    trees.forEach(function (t, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + ' ' + t.model.species; sel.appendChild(o); });
  }
  spawnTrees();

  // ---- heroi e monstros
  var hero = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.9, 4, 10), new THREE.MeshLambertMaterial({ color: 0xe0b040 }));
  hero.position.set(0, 1, 0); scene.add(hero);
  var mons = [];
  [0xc04040, 0x8040c0, 0x40a0c0].forEach(function (c, i) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), new THREE.MeshLambertMaterial({ color: c })); m.userData.i = i; scene.add(m); mons.push(m);
  });

  // ---- controles
  var keys = {}, cam = { yaw: 0.9, pitch: 0.42, dist: 9 };
  window.addEventListener('keydown', function (e) { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  var drag = null;
  canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', function () { drag = null; });
  canvas.addEventListener('pointermove', function (e) { if (!drag) return; cam.yaw -= (e.clientX - drag.x) * 0.006; cam.pitch = U.clamp(cam.pitch + (e.clientY - drag.y) * 0.005, 0.05, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
  canvas.addEventListener('wheel', function (e) { cam.dist = U.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), 2.5, 40); e.preventDefault(); }, { passive: false });
  function bind(id, fn, fmt) { var el = document.getElementById(id), lab = document.getElementById('v-' + (id === 'turb' ? 'turb' : id)); el.addEventListener('input', function () { fn(+el.value); if (lab) lab.textContent = fmt ? fmt(+el.value) : (+el.value).toFixed(2); }); }
  bind('strength', function (v) { wind.params.strength = v; });
  bind('angle', function (v) { wind.params.angle = v * Math.PI / 180; }, function (v) { return v + '\u00b0'; });
  bind('gust', function (v) { wind.params.gust = v; });
  bind('turb', function (v) { wind.params.turbulence = v; });
  var gustBoost = 0;
  document.getElementById('b-gust').onclick = function () { gustBoost = 1; };
  function selTree() { return trees[+document.getElementById('s-tree').value] || trees[0]; }
  var actions = {
    burn: function (t) { t = t || selTree(); return F.Tree.burnLeaves(t.model, 0.35, 0); },
    branch: function (t) {
      t = t || selTree(); var cand = F.Tree.findParts(t.model, { kind: 'branch', level: 1, alive: true });
      if (!cand.length) return null; var p = cand[Math.floor(t.model.rnd() * cand.length)]; t.removePart(p.id); return p.id;
    },
    reset: spawnTrees
  };
  document.getElementById('b-burn').onclick = function () { actions.burn(); };
  document.getElementById('b-branch').onclick = function () { actions.branch(); };
  document.getElementById('b-reset').onclick = spawnTrees;

  function resize() { var w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize();

  // ---- loop
  var last = performance.now(), fpsAcc = 0, fpsN = 0, fpsEl = document.getElementById('fps'), fps = 0, T = 0, autoOrbit = false, fixedDt = 0;
  var fwd = new THREE.Vector3(), rgt = new THREE.Vector3();
  function frame(now) {
    var dt = fixedDt || Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; fpsEl.textContent = 'FPS ' + fps.toFixed(0) + '\nlaminas ' + grass.visibleBlades + ' / ' + grass.bladeCount + '\ntris ' + renderer.info.render.triangles + '\ncalls ' + renderer.info.render.calls; }
    if (autoOrbit) cam.yaw += dt * 0.3;
    // heroi
    var mx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), mz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0), sp = (keys.shift ? 7 : 4) * dt;
    if (mx || mz) {
      var l = Math.hypot(mx, mz), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
      hero.position.x += (mx * c + mz * s) / l * sp; hero.position.z += (-mx * s + mz * c) / l * sp;
    }
    hero.position.y = heightAt(hero.position.x, hero.position.z) + 0.75;
    wind.setPusher(0, hero.position.x, hero.position.y, hero.position.z, 1.5, true);
    for (var i = 0; i < mons.length; i++) {
      var m = mons[i], a = T * (0.35 + i * 0.12) + i * 2.1, R = 6 + i * 2.5;
      m.position.set(Math.cos(a) * R, 0, Math.sin(a) * R * 0.8); m.position.y = heightAt(m.position.x, m.position.z) + 0.45;
      wind.setPusher(i + 1, m.position.x, m.position.y, m.position.z, 1.2, true);
    }
    if (gustBoost > 0) { gustBoost = Math.max(0, gustBoost - dt * 0.4); }
    var g0 = wind.params.gust; wind.params.gust = g0 + gustBoost * 1.2;
    wind.update(dt, hero.position);
    wind.params.gust = g0;
    camera.position.set(hero.position.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, hero.position.y + 0.8 + Math.sin(cam.pitch) * cam.dist, hero.position.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
    if (cam.free) camera.position.set(cam.free[0], cam.free[1], cam.free[2]);
    camera.lookAt(cam.look ? cam.look[0] : hero.position.x, cam.look ? cam.look[1] : hero.position.y + 0.6, cam.look ? cam.look[2] : hero.position.z);
    camera.updateMatrixWorld();
    grass.update(camera, dt); flowers.update(camera);
    for (i = 0; i < trees.length; i++) trees[i].update(dt, camera);
    particles.update(dt, hero.position, camera, renderer.domElement.height);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__lab = {
    errors: errors, THREE: THREE, scene: scene, camera: camera, hero: hero, trees: trees, wind: wind, grass: grass, flowers: flowers, particles: particles, actions: actions, keys: keys, cam: cam,
    get fps() { return fps; }, renderer: renderer,
    setFixedDt: function (d) { fixedDt = d; }, setAutoOrbit: function (v) { autoOrbit = v; },
    stats: function () { return { fps: fps, blades: grass.visibleBlades, total: grass.bladeCount, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, flowers: flowers.total }; }
  };
})();
