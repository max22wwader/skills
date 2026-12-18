'use strict';
// Matemática pura (sem Three) da capa: simulação verlet de grade com restrições de distância, gravidade, vento, arrasto e colisão com cápsulas.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.AethLib = root.AethLib || {}).clothMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Grade cols x rows. Linha 0 = ancorada (presa aos ombros). pos/prev: Float32Array(3*n).
  function createGrid(cols, rows, width, length, anchorFn) {
    const n = cols * rows;
    const g = { cols, rows, n, width, length, pos: new Float32Array(3 * n), prev: new Float32Array(3 * n), pinned: new Uint8Array(n), cons: [], restDx: width / (cols - 1), restDy: length / (rows - 1) };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, u = c / (cols - 1) - 0.5;
      const a = anchorFn(u, r);
      g.pos[3 * i] = g.prev[3 * i] = a[0]; g.pos[3 * i + 1] = g.prev[3 * i + 1] = a[1]; g.pos[3 * i + 2] = g.prev[3 * i + 2] = a[2];
      if (r === 0) g.pinned[i] = 1;
    }
    const link = (a, b, rest, stiff) => g.cons.push({ a, b, rest, stiff });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols) link(i, i + 1, g.restDx, 1);
      if (r + 1 < rows) link(i, i + cols, g.restDy, 1);
      // cisalhamento (diagonais) e flexão (pula uma) dão corpo ao tecido
      if (c + 1 < cols && r + 1 < rows) { const d = Math.hypot(g.restDx, g.restDy); link(i, i + cols + 1, d, 0.4); link(i + 1, i + cols, d, 0.4); }
      if (r + 2 < rows) link(i, i + 2 * cols, 2 * g.restDy, 0.15);
    }
    return g;
  }

  // Empurra o ponto p para fora da cápsula (a,b,raio). Retorna true se corrigiu.
  function pushOutCapsule(g, i, a, b, radius, margin) {
    const p = g.pos, o = 3 * i;
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const L2 = abx * abx + aby * aby + abz * abz;
    let t = L2 > 1e-12 ? ((p[o] - a[0]) * abx + (p[o + 1] - a[1]) * aby + (p[o + 2] - a[2]) * abz) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a[0] + abx * t, qy = a[1] + aby * t, qz = a[2] + abz * t;
    let dx = p[o] - qx, dy = p[o + 1] - qy, dz = p[o + 2] - qz;
    const d = Math.hypot(dx, dy, dz), R = radius + margin;
    if (d >= R) return false;
    if (d < 1e-6) { dx = 0; dy = 0; dz = -1; } else { dx /= d; dy /= d; dz /= d; }
    p[o] = qx + dx * R; p[o + 1] = qy + dy * R; p[o + 2] = qz + dz * R;
    return true;
  }

  // Um passo: opts {dt, gravity, drag, damping, wind(x,y,z,t)->[wx,wy,wz], t, iterations, colliders:[{a,b,r}], maxStretch, anchorFn(u)->[x,y,z], bodyVel:[x,y,z]}
  function step(g, o) {
    const dt = o.dt, iters = o.iterations || 6, damp = o.damping != null ? o.damping : 0.985, grav = o.gravity != null ? o.gravity : -9.8;
    const { pos, prev, cols, rows } = g;
    // ancora a linha 0
    for (let c = 0; c < cols; c++) { const a = o.anchorFn(c / (cols - 1) - 0.5), k = 3 * c; pos[k] = prev[k] = a[0]; pos[k + 1] = prev[k + 1] = a[1]; pos[k + 2] = prev[k + 2] = a[2]; }
    const bv = o.bodyVel || [0, 0, 0], drag = o.drag != null ? o.drag : 0.9;
    for (let i = cols; i < g.n; i++) {
      const k = 3 * i;
      const vx = (pos[k] - prev[k]) * damp, vy = (pos[k + 1] - prev[k + 1]) * damp, vz = (pos[k + 2] - prev[k + 2]) * damp;
      prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
      let ax = 0, ay = grav, az = 0;
      if (o.wind) { const w = o.wind(pos[k], pos[k + 1], pos[k + 2], o.t || 0); ax += w[0]; ay += w[1]; az += w[2]; }
      // arrasto: o ar relativo ao herói empurra o tecido contra o movimento (velocidade do herói reduz-se do relativo)
      ax += -bv[0] * drag * 0.6; ay += -bv[1] * drag * 0.3; az += -bv[2] * drag * 0.6;
      pos[k] += vx + ax * dt * dt; pos[k + 1] += vy + ay * dt * dt; pos[k + 2] += vz + az * dt * dt;
    }
    const maxS = o.maxStretch || 1.08;
    for (let it = 0; it < iters; it++) {
      for (let ci = 0; ci < g.cons.length; ci++) {
        const c = g.cons[ci], a3 = 3 * c.a, b3 = 3 * c.b;
        const dx = pos[b3] - pos[a3], dy = pos[b3 + 1] - pos[a3 + 1], dz = pos[b3 + 2] - pos[a3 + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-9;
        const diff = (d - c.rest) / d * c.stiff;
        const pa = g.pinned[c.a] || c.a < cols, pb = g.pinned[c.b] || c.b < cols;
        const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
        if (wa + wb === 0) continue;
        const k = diff * (wa + wb > 1 ? 1 : 1 / (wa + wb));
        pos[a3] += dx * k * wa; pos[a3 + 1] += dy * k * wa; pos[a3 + 2] += dz * k * wa;
        pos[b3] -= dx * k * wb; pos[b3 + 1] -= dy * k * wb; pos[b3 + 2] -= dz * k * wb;
      }
      if (o.colliders) for (let i = cols; i < g.n; i++) for (const cl of o.colliders) pushOutCapsule(g, i, cl.a, cl.b, cl.r, 0.012);
    }
    // limite de estiramento duro nas ligações estruturais (de cima para baixo)
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, j = i - cols, a = 3 * j, b = 3 * i;
      const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.hypot(dx, dy, dz), lim = g.restDy * maxS;
      if (d > lim) { const s = lim / d; pos[b] = pos[a] + dx * s; pos[b + 1] = pos[a + 1] + dy * s; pos[b + 2] = pos[a + 2] + dz * s; }
    }
    if (o.colliders) for (let i = cols; i < g.n; i++) for (const cl of o.colliders) pushOutCapsule(g, i, cl.a, cl.b, cl.r, 0.012);
  }

  // maior razão (comprimento atual / repouso) entre ligações estruturais
  function maxStretchRatio(g) {
    let m = 0;
    for (const c of g.cons) {
      if (c.stiff !== 1) continue;
      const a = 3 * c.a, b = 3 * c.b;
      m = Math.max(m, Math.hypot(g.pos[b] - g.pos[a], g.pos[b + 1] - g.pos[a + 1], g.pos[b + 2] - g.pos[a + 2]) / c.rest);
    }
    return m;
  }
  function kineticEnergy(g) {
    let e = 0;
    for (let i = 0; i < g.pos.length; i++) { const v = g.pos[i] - g.prev[i]; e += v * v; }
    return e;
  }
  return { createGrid, step, pushOutCapsule, maxStretchRatio, kineticEnergy };
});
