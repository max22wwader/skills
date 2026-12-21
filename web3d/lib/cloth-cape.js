'use strict';
// createCape({anchors,width,length,quality}) -> {mesh, update(dt,{heroVelocity,wind,bodyColliders,ground}), dispose}
// Capa do herói (cinza-carvão com runas brasa). quality: 'high' (grade 7x12 verlet) | 'medium' (5x8 verlet) | 'low' (3 ossos-molas, SkinnedMesh).
// anchors: Object3D (ombros/nuca) ou [Object3D esquerdo, Object3D direito] (pontos superiores ancorados; opcional {offset:[x,y,z]} local do Object3D).
// O mesh está em coordenadas de MUNDO: adicione-o à cena (não ao herói). wind(x,y,z,t) -> [wx,wy,wz] (m/s²); bodyColliders: [{a:[x,y,z],b:[x,y,z],r}] (mundo).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cloth-math.js'));
  else (root.AethLib = root.AethLib || {}).clothCape = factory(root.AethLib.clothMath);
})(typeof self !== 'undefined' ? self : this, function (CM) {
  const GRIDS = { high: [7, 12], medium: [5, 8] };
  function runeTexture() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 256);
    g.strokeStyle = '#ff7a2a'; g.fillStyle = '#ff7a2a'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    // runas empilhadas ao longo da espinha da capa
    const rune = (cx, cy, k) => {
      g.beginPath();
      if (k === 0) { g.moveTo(cx, cy - 14); g.lineTo(cx, cy + 14); g.moveTo(cx, cy - 6); g.lineTo(cx + 10, cy - 14); g.moveTo(cx, cy + 4); g.lineTo(cx - 10, cy + 12); }
      else if (k === 1) { g.moveTo(cx - 10, cy - 12); g.lineTo(cx + 10, cy + 12); g.moveTo(cx + 10, cy - 12); g.lineTo(cx - 10, cy + 12); g.moveTo(cx, cy - 14); g.lineTo(cx, cy + 14); }
      else if (k === 2) { g.moveTo(cx, cy - 15); g.lineTo(cx + 11, cy); g.lineTo(cx, cy + 15); g.lineTo(cx - 11, cy); g.closePath(); g.moveTo(cx, cy - 5); g.lineTo(cx, cy + 5); }
      else { g.moveTo(cx - 9, cy - 14); g.lineTo(cx - 9, cy + 14); g.moveTo(cx - 9, cy - 14); g.lineTo(cx + 9, cy); g.lineTo(cx - 9, cy + 6); }
      g.stroke();
    };
    for (let i = 0; i < 6; i++) rune(64, 32 + i * 30, (i * 7 + 1) % 4);
    // fio de brasa ao longo da barra e das laterais
    g.lineWidth = 4; g.beginPath(); g.moveTo(4, 244); g.lineTo(124, 244); g.stroke();
    g.globalAlpha = 0.55; g.lineWidth = 3; g.beginPath(); g.moveTo(5, 10); g.lineTo(5, 244); g.moveTo(123, 10); g.lineTo(123, 244); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => Math.pow(v, 2.2)); };

  function buildMaterials() {
    const fabric = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false, side: THREE.DoubleSide });
    const tex = runeTexture();
    const rune = tex ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : new THREE.MeshBasicMaterial({ color: '#ff7a2a', wireframe: true });
    return { fabric, rune, tex };
  }

  function createCape(o) {
    o = o || {};
    const quality = o.quality || 'high', width = o.width || 0.62, length = o.length || 1.05;
    const anchors = Array.isArray(o.anchors) ? o.anchors : [o.anchors];
    const aL = anchors[0], aR = anchors[1] || anchors[0];
    const offL = o.offsetL || o.offset || [0, 0, 0], offR = o.offsetR || o.offset || [0, 0, 0];
    const vL = new THREE.Vector3(), vR = new THREE.Vector3();
    const anchorPoint = (u) => { // u em [-0.5,0.5]
      const t = u + 0.5;
      return [vL.x + (vR.x - vL.x) * t, vL.y + (vR.y - vL.y) * t, vL.z + (vR.z - vL.z) * t];
    };
    const readAnchors = () => {
      aL.updateWorldMatrix(true, false); aR.updateWorldMatrix(true, false);
      vL.set(offL[0], offL[1], offL[2]).applyMatrix4(aL.matrixWorld); vR.set(offR[0], offR[1], offR[2]).applyMatrix4(aR.matrixWorld);
      if (aL === aR) { // âncora única: largura centrada no eixo X do objeto
        const w = new THREE.Vector3(1, 0, 0).transformDirection(aL.matrixWorld).multiplyScalar(width * 0.5);
        const c = vL.clone(); vL.copy(c).add(w); vR.copy(c).sub(w);
      }
    };
    const mats = buildMaterials();
    const t0 = '#55535e', t1 = '#3a3942';
    if (quality === 'low') return createSpringCape({ aL, aR, readAnchors, width, length, mats, o });

    const [cols, rows] = GRIDS[quality] || GRIDS.high;
    readAnchors();
    // pose inicial: pendurada para trás/baixo do ombro, ao longo da direção "para baixo"
    const g = CM.createGrid(cols, rows, width, length, (u, r) => { const a = anchorPoint(u); return [a[0], a[1] - (r / (rows - 1)) * length, a[2]]; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3));
    const nrm = new Float32Array(3 * g.n); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const uv = new Float32Array(2 * g.n), col = new Float32Array(3 * g.n);
    const c0 = rgb(t0), c1 = rgb(t1), rr = Math.sin;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, tr = r / (rows - 1), tc = c / (cols - 1), k = 0.88 + 0.12 * rr(i * 12.9898) + 0.1 * (1 - tr);
      uv[2 * i] = tc; uv[2 * i + 1] = 1 - tr;
      col[3 * i] = (c0[0] + (c1[0] - c0[0]) * tr) * k; col[3 * i + 1] = (c0[1] + (c1[1] - c0[1]) * tr) * k; col[3 * i + 2] = (c0[2] + (c1[2] - c0[2]) * tr) * k;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const idx = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, d, b, b, d, e); }
    geo.setIndex(idx);
    geo.addGroup(0, idx.length, 0); geo.addGroup(0, idx.length, 1);
    const mesh = new THREE.Mesh(geo, [mats.fabric, mats.rune]);
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.name = 'cape';
    let t = 0, acc = 0, lastA = null;
    const STEP = 1 / 60;
    function update(dt, p) {
      p = p || {};
      acc += Math.min(dt, 0.1);
      const bv = p.heroVelocity ? [p.heroVelocity.x || 0, p.heroVelocity.y || 0, p.heroVelocity.z || 0] : [0, 0, 0];
      let n = 0;
      while (acc >= STEP && n < 5) {
        acc -= STEP; n++; t += STEP;
        readAnchors();
        const cl = (p.bodyColliders || []).map((c) => ({ a: c.a.toArray ? c.a.toArray() : c.a, b: c.b.toArray ? c.b.toArray() : c.b, r: c.r }));
        CM.step(g, { dt: STEP, wind: p.wind, t, colliders: cl, bodyVel: bv, anchorFn: anchorPoint, iterations: quality === 'high' ? 7 : 5, damping: 0.982, gravity: -9.8, drag: p.drag != null ? p.drag : 0.9, maxStretch: 1.1 });
        if (p.ground != null) for (let i = cols; i < g.n; i++) { const gy = (typeof p.ground === 'function' ? p.ground(g.pos[3 * i], g.pos[3 * i + 2]) : p.ground) + 0.02; if (g.pos[3 * i + 1] < gy) g.pos[3 * i + 1] = gy; }
      }
      if (acc > STEP) acc = 0;
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    }
    function dispose() { geo.dispose(); mats.fabric.dispose(); mats.rune.dispose(); if (mats.tex) mats.tex.dispose(); }
    return { mesh, update, dispose, grid: g, quality, geometry: geo };
  }

  // Qualidade baixa: faixa skinned com 3 ossos em cadeia; cada osso é uma mola amortecida (pêndulo) guiada pela aceleração do herói e pelo vento.
  function createSpringCape({ aL, aR, readAnchors, width, length, mats, o }) {
    const NB = 3, seg = length / NB, cols = 3, rowsPer = 3, rows = NB * rowsPer + 1;
    const bones = [];
    for (let i = 0; i < NB; i++) { const b = new THREE.Bone(); b.position.set(0, i === 0 ? 0 : -seg, 0); if (i) bones[i - 1].add(b); bones.push(b); }
    const P = [], Cc = [], Ix = [], Si = [], Sw = [], U = [];
    const c0 = rgb('#55535e'), c1 = rgb('#3a3942');
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const y = -(r / (rows - 1)) * length, x = (c / (cols - 1) - 0.5) * width * (1 + 0.12 * r / rows), tr = r / (rows - 1);
      P.push(x, y, 0); const k = 0.9 + 0.1 * Math.sin((r * 7 + c) * 3.1);
      Cc.push((c0[0] + (c1[0] - c0[0]) * tr) * k, (c0[1] + (c1[1] - c0[1]) * tr) * k, (c0[2] + (c1[2] - c0[2]) * tr) * k);
      U.push(c / (cols - 1), 1 - tr);
      const f = y / -seg, bi = Math.min(Math.floor(f), NB - 1), fr = f - bi;
      if (bi >= NB - 1 || fr < 1e-6) { Si.push(Math.min(bi, NB - 1), 0, 0, 0); Sw.push(1, 0, 0, 0); } else { Si.push(bi, bi + 1, 0, 0); Sw.push(1 - fr, fr, 0, 0); }
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; Ix.push(a, d, b, b, d, e); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Sw, 4));
    geo.setIndex(Ix); geo.computeVertexNormals(); geo.addGroup(0, Ix.length, 0); geo.addGroup(0, Ix.length, 1);
    const mesh = new THREE.SkinnedMesh(geo, [mats.fabric, mats.rune]);
    const rootB = bones[0]; mesh.add(rootB); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.name = 'cape-low';
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    const st = bones.map(() => ({ a: 0, av: 0, s: 0, sv: 0 })); // a: oscilação para trás (pitch), s: lateral (roll)
    const lastV = new THREE.Vector3(); let t = 0;
    const qy = new THREE.Quaternion(), tmp = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3();
    function update(dt, p) {
      p = p || {}; dt = Math.min(dt, 0.05); t += dt;
      readAnchors();
      const base = new THREE.Vector3(); readMid(base);
      const hv = p.heroVelocity || lastV;
      const acc = new THREE.Vector3().copy(hv).sub(lastV).divideScalar(Math.max(dt, 1e-3)); lastV.copy(hv);
      // rumo do herói (anchor): eixo frontal -> yaw
      aL.getWorldQuaternion(qy); fw.set(0, 0, 1).applyQuaternion(qy); fw.y = 0; fw.normalize(); rt.set(-fw.z, 0, fw.x);
      // atualiza ossos-molas
      const windV = p.wind ? p.wind(base.x, base.y, base.z, t) : [0, 0, 0];
      for (let i = 0; i < NB; i++) {
        const s = st[i], k = 38 - i * 6, c = 5.5;
        const fwdV = hv.x * fw.x + hv.z * fw.z, side = hv.x * rt.x + hv.z * rt.z;
        const aF = (acc.x * fw.x + acc.z * fw.z), aS = (acc.x * rt.x + acc.z * rt.z);
        const wF = windV[0] * fw.x + windV[2] * fw.z, wS = windV[0] * rt.x + windV[2] * rt.z;
        const drive = -(fwdV * 0.07 + aF * 0.02 + wF * 0.04) * (1 + i * 0.5), driveS = -(side * 0.05 + aS * 0.015 + wS * 0.03) * (1 + i * 0.4);
        const target = 0.05 + Math.max(Math.min(drive, 1.0 - 0.1 * i), -0.5);
        s.av += (-k * (s.a - target) - c * s.av) * dt; s.a += s.av * dt;
        s.sv += (-k * (s.s - driveS) - c * s.sv) * dt; s.s += s.sv * dt;
        // pitch positivo inclina o osso para trás (-Z do herói): rotação em torno do eixo lateral
        bones[i].quaternion.setFromEuler(new THREE.Euler(-Math.max(Math.min(s.a, 1.3), -0.7), 0, Math.max(Math.min(s.s, 0.5), -0.5)));
      }
      // base do osso raiz no centro dos ombros, orientada pelo rumo (yaw) do herói
      mesh.matrix.compose(base, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fw.x, fw.z)), new THREE.Vector3(1, 1, 1));
      mesh.matrixWorld.copy(mesh.matrix); mesh.updateMatrixWorld(true);
    }
    function readMid(out) { const a = new THREE.Vector3(), b = new THREE.Vector3(); aL.getWorldPosition(a); aR.getWorldPosition(b); out.copy(a).add(b).multiplyScalar(aL === aR ? 1 : 0.5); out.y += 0; return out; }
    function dispose() { geo.dispose(); mats.fabric.dispose(); mats.rune.dispose(); if (mats.tex) mats.tex.dispose(); }
    return { mesh, update, dispose, quality: 'low', geometry: geo };
  }

  return { createCape };
});
