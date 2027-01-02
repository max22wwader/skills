/**
 * O que a linha de visao pode alcancar, secao por secao. Uma reta que sai da camera nunca volta atras em nenhum eixo,
 * entao cada secao so depende das tres mais proximas da camera: basta percorre-las de dentro para fora, uma vez.
 * hollow(x, z) devolve os pares de lados abertos das 16 secoes da coluna, ou nada se ela nao foi montada (conta como aberta).
 */
function visao() {
  const ALL = 32767, EXIT = new Uint8Array(6 * 32768);
  // lados: leste 0, oeste 1, cima 2, baixo 3, sul 4, norte 5. EXIT[lado de entrada << 15 | pares] = saidas
  for (let v = 0; v < 32768; v++) for (let p = 1; p < 6; p++) for (let q = 0; q < p; q++) if (v >> (p * (p - 1) / 2 + q) & 1) { EXIT[p << 15 | v] |= 1 << q; EXIT[q << 15 | v] |= 1 << p; }
  let out = new Uint8Array(0), cols = [];
  const exits = (v, i) => { let o = 0; for (let f = 0; f < 6; f++) if (i >> f & 1) o |= EXIT[f << 15 | v]; return o; };

  /** Da camera, na secao (cx, cs, cz). mark(x, s, z) recebe cada secao ao alcance. */
  function eye(cx, cs, cz, r, hollow, mark) {
    const w = 2 * r + 1, n = w * w * 16;
    if (out.length < n) out = new Uint8Array(n);
    out.fill(0, 0, n);
    for (let ax = 0; ax <= r; ax++) for (const sx of ax ? [1, -1] : [1]) for (let az = 0; az <= r; az++) for (const sz of az ? [1, -1] : [1]) {
      const dx = ax * sx, dz = az * sz, at = ((dx + r) * w + dz + r) * 16, h = hollow(cx + dx, cz + dz);
      const px = ax ? at - sx * w * 16 : -1, pz = az ? at - sz * 16 : -1, fx = sx > 0 ? 0 : 1, fz = sz > 0 ? 4 : 5;
      for (let ay = 0; ay < 16; ay++) for (const sy of ay ? [1, -1] : [1]) {
        const s = cs + ay * sy;
        if (s < 0 || s > 15) continue;
        let e = 0;
        // entra pelo lado oposto ao que a vizinha usou para sair
        if (ax && out[px + s] >> fx & 1) e |= 1 << (fx ^ 1);
        if (az && out[pz + s] >> fz & 1) e |= 1 << (fz ^ 1);
        if (ay) { const f = sy > 0 ? 2 : 3; if (out[at + s - sy] >> f & 1) e |= 1 << (f ^ 1); }
        const start = !ax && !ay && !az;
        if (!start && !e) continue;
        out[at + s] = start ? 63 : exits(h ? h[s] : ALL, e);
        mark(cx + dx, s, cz + dz);
      }
    }
  }

  /** Da luz, que vem de longe na direcao (lx, ly, lz) em que viaja: quem ela nunca atinge nao faz sombra em nada visivel. */
  function light(cx, cz, r, lx, ly, lz, hollow, mark) {
    const w = 2 * r + 1, n = w * w * 16, sx = lx < 0 ? -1 : 1, sy = ly < 0 ? -1 : 1, sz = lz < 0 ? -1 : 1, fx = sx > 0 ? 0 : 1, fy = sy > 0 ? 2 : 3, fz = sz > 0 ? 4 : 5;
    if (out.length < n) out = new Uint8Array(n);
    for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) {
      const x = sx > 0 ? i : w - 1 - i, z = sz > 0 ? j : w - 1 - j, at = (x * w + z) * 16, h = hollow(cx + x - r, cz + z - r);
      const px = i ? at - sx * w * 16 : -1, pz = j ? at - sz * 16 : -1;
      for (let k = 0; k < 16; k++) {
        const s = sy > 0 ? k : 15 - k;
        let e = 0;
        if (!i || out[px + s] >> fx & 1) e |= 1 << (fx ^ 1);
        if (!j || out[pz + s] >> fz & 1) e |= 1 << (fz ^ 1);
        if (!k || out[at + s - sy] >> fy & 1) e |= 1 << (fy ^ 1);
        out[at + s] = e ? h ? exits(h[s], e) : 63 : 0;
        if (e) mark(cx + x - r, s, cz + z - r);
      }
    }
  }
  return { eye, light };
}
