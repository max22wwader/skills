'use strict';
// Matemática pura (sem Three) do sistema de criaturas: vetores [x,y,z], IK de 2 ossos, marchas, trajetória de pé, pesos de pele.
// Convenção do corpo: +Y para cima, +Z para frente, +X para a esquerda do animal.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.AethLib = root.AethLib || {}).creatureMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap01 = (x) => x - Math.floor(x);
  // fator de suavização independente de fps: aproxima exponencialmente (taxa em 1/s)
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  const dampAngle = (cur, target, rate, dt) => { let d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur)); return cur + d * (1 - Math.exp(-rate * dt)); };

  // ---- IK de 2 ossos com limite de ângulo da articulação ----
  // root: origem; target: alvo; l1,l2: comprimentos; pole: direção para onde a articulação (joelho/cotovelo) aponta.
  // opts.minInterior/maxInterior: ângulo interno (rad) entre os ossos na articulação (PI = esticado).
  // Retorna {mid,end,reached,interior}. 'end' pode diferir de target se fora de alcance ou limitado pela articulação.
  function ik2(rootP, target, l1, l2, pole, opts) {
    opts = opts || {};
    const minI = opts.minInterior != null ? opts.minInterior : 0.25;
    const maxI = opts.maxInterior != null ? opts.maxInterior : Math.PI - 0.02;
    const to = sub(target, rootP);
    let d = len(to);
    const dir = d > 1e-9 ? mul(to, 1 / d) : [0, -1, 0];
    // distância permitida pelos limites de articulação (lei dos cossenos)
    const dOf = (ang) => Math.sqrt(Math.max(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(ang), 1e-12));
    const dMin = dOf(minI), dMax = dOf(maxI);
    const dClamped = clamp(d, dMin, dMax);
    const reached = Math.abs(dClamped - d) < 1e-6;
    d = dClamped;
    const cosI = clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
    let p = sub(pole, mul(dir, dot(pole, dir)));
    if (len(p) < 1e-6) p = sub([1, 0, 0], mul(dir, dir[0])), len(p) < 1e-6 && (p = [0, 0, 1]);
    p = norm(p);
    const mid = add(add(rootP, mul(dir, a)), mul(p, h));
    const end = add(rootP, mul(dir, d));
    return { mid, end, reached, interior: Math.acos(cosI) };
  }

  // Perna de 3 segmentos (zig-zag): ik2 sobre os 2 primeiros ossos até o "pulso/jarrete"; o 3º osso (metatarso/pata) aponta para o pé.
  // pastern: direção unitária do pulso para o pé (no referencial do corpo). Retorna posições {hip,knee,wrist,foot,...}.
  function solveLeg(hip, foot, lens, pastern, pole, limits) {
    const wristTarget = sub(foot, mul(pastern, lens[2]));
    const r = ik2(hip, wristTarget, lens[0], lens[1], pole, limits);
    const wrist = r.end;
    // se o pulso não alcançou o alvo, o pé fica a lens[2] do pulso na direção do pastern
    const footEff = add(wrist, mul(pastern, lens[2]));
    return { hip, knee: r.mid, wrist, foot: footEff, reached: r.reached, interior: r.interior };
  }

  // ---- Marchas: offsets de fase por perna e fator de apoio (duty) ----
  // Pernas quadrúpedes: FL FR HL HR; bípedes: L R.
  const GAITS = {
    walk: { offsets: { FL: 0.25, FR: 0.75, HL: 0.0, HR: 0.5 }, duty: 0.68 },      // lateral (apoio em sequência HL,FL,HR,FR)
    trot: { offsets: { FL: 0.0, FR: 0.5, HL: 0.5, HR: 0.0 }, duty: 0.5 },          // diagonal
    gallop: { offsets: { HL: 0.0, HR: 0.1, FL: 0.52, FR: 0.62 }, duty: 0.34 },     // galope rotatório
    bound: { offsets: { HL: 0.0, HR: 0.03, FL: 0.4, FR: 0.43 }, duty: 0.34 },      // saltitar (coelho)
    bipedWalk: { offsets: { L: 0.0, R: 0.5 }, duty: 0.62 },
    bipedRun: { offsets: { L: 0.0, R: 0.5 }, duty: 0.42 },
    bipedHop: { offsets: { L: 0.0, R: 0.04 }, duty: 0.3 },
  };
  const phaseOf = (master, offset) => wrap01(master + offset);
  // comprimento de passada (m) proporcional à perna e crescente com a velocidade; freq = velocidade / passada
  function strideLength(speed, legLen, k, maxSpeed) {
    const t = clamp(speed / Math.max(maxSpeed, 1e-6), 0, 1);
    return k * legLen * (0.75 + 0.9 * t);
  }
  function cycleFrequency(speed, stride) { return stride > 1e-6 ? speed / stride : 0; }
  // Trajetória de balanço (swing) do pé, u em [0,1]: avanço suave + arco de altura.
  function swingPos(from, to, u, lift) {
    const s = smooth(u);
    const p = lerp3(from, to, s);
    p[1] += Math.sin(Math.PI * clamp(u, 0, 1)) * lift;
    return p;
  }
  // Pouso previsto: ponto "home" mais deslocamento ao longo da velocidade durante (swing + metade do apoio).
  function predictLanding(homeWorld, velWorld, swingTime, stanceTime) {
    return add(homeWorld, mul(velWorld, swingTime + 0.5 * stanceTime));
  }

  // ---- Pesos de pele por proximidade a segmentos de osso ----
  function distPointSeg(p, a, b) {
    const ab = sub(b, a), ap = sub(p, a), L2 = dot(ab, ab);
    const t = L2 > 1e-12 ? clamp(dot(ap, ab) / L2, 0, 1) : 0;
    const q = add(a, mul(ab, t));
    return len(sub(p, q));
  }
  // segs: [{a:[..], b:[..]}]; allowed: array de índices permitidos (ou null = todos).
  // Retorna {idx:[i0..i3], w:[w0..w3]} normalizados (até 4 influências).
  function skinWeightsFor(p, segs, allowed, opts) {
    opts = opts || {};
    const power = opts.power || 3, eps = opts.eps || 0.02, maxInf = opts.maxInfluence || 4;
    const cand = [];
    const list = allowed || segs.map((_, i) => i);
    for (const i of list) {
      const d = distPointSeg(p, segs[i].a, segs[i].b);
      cand.push([i, d]);
    }
    cand.sort((x, y) => x[1] - y[1]);
    const dMin = cand[0][1];
    const use = [];
    for (const c of cand) { if (use.length >= maxInf) break; if (use.length === 0 || c[1] < dMin * 2.2 + 0.05) use.push(c); }
    let sum = 0;
    const ws = use.map((c) => { const w = 1 / Math.pow(c[1] + eps, power); sum += w; return w; });
    const idx = [0, 0, 0, 0], w = [0, 0, 0, 0];
    use.forEach((c, k) => { idx[k] = c[0]; w[k] = ws[k] / sum; });
    return { idx, w };
  }

  // ---- limites de ângulo ----
  const clampAngle = (v, lim) => (lim ? clamp(v, lim[0], lim[1]) : v);

  return { add, sub, mul, dot, cross, len, norm, lerp3, clamp, lerp, smooth, wrap01, damp, dampAngle, ik2, solveLeg, GAITS, phaseOf, strideLength, cycleFrequency, swingPos, predictLanding, distPointSeg, skinWeightsFor, clampAngle };
});
