// Oficina: roda em outra linha de execucao. Gera, ilumina e monta malhas sem parar o desenho.
(function (V, post, listen) {
  let cx = 0, cz = 0, r = 6, open = false, ring = [], ringR = -1;
  const saved = new Map(), have = new Map(), touched = new Set();
  const key = (x, z) => x + ',' + z;

  function spiral(n) {
    if (ringR === n) return;
    ringR = n;
    ring = [];
    for (let x = -n - 1; x <= n + 1; x++) for (let z = -n - 1; z <= n + 1; z++) {
      const d = Math.hypot(x, z);
      if (d <= n + 1.5) ring.push([x, z, d]);
    }
    ring.sort((a, b) => a[2] - b[2]);
  }

  function column(x, z, bits) {
    const parts = [], move = [];
    for (let s = 0; s < 16; s++) {
      if (!(bits >> s & 1)) continue;
      const g = V.mesh(x, s, z), k = V.solidQuads(), w = V.meshWater();
      parts.push({ s, g, k, w });
      move.push(g.buffer, w.buffer);
    }
    return [{ x, z, parts }, move];
  }

  function flushSaves() {
    for (const k of touched) {
      const [x, z] = k.split(',').map(Number);
      if (!V.has(x, z)) continue;
      const b = V.encode(x, z);
      saved.set(k, b);
      post({ t: 'salva', k, b });
    }
    touched.clear();
  }

  /** Um pedaco de trabalho; falso quando nao ha nada a fazer. */
  function work() {
    for (const [dx, dz, d] of ring) {
      const x = cx + dx, z = cz + dz;
      if (!V.has(x, z)) {
        const k = key(x, z);
        V.produce(x, z, saved.get(k) || null);
        have.set(k, [x, z]);
        // slice: o vetor vem ligado ao do Java, e transferi-lo esvaziaria o chunk daqui
        const b = V.blocks(x, z).slice(), m = V.biomes(x, z).slice();
        post({ t: 'chunk', x, z, b, m }, [b.buffer, m.buffer]);
        return true;
      }
      if (d <= r + .5 && V.ready(x, z)) {
        const bits = V.takeDirty(x, z);
        if (bits) {
          const [c, move] = column(x, z, bits);
          post({ t: 'malha', cols: [c] }, move);
          return true;
        }
      }
    }
    for (const [k, [x, z]] of have) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) > r + 4) {
      if (touched.has(k)) flushSaves();
      V.drop(x, z);
      have.delete(k);
      post({ t: 'solta', x, z });
      return true;
    }
    return false;
  }

  let busy = false, saveAt = 0;
  const chan = new MessageChannel();
  const wake = () => { if (!busy && open) { busy = true; chan.port2.postMessage(0); } };
  chan.port1.onmessage = () => {
    const end = performance.now() + 12;
    let more = true;
    try {
      while (more && performance.now() < end) more = work();
    } catch (e) {
      post({ t: 'erro', m: String(e && e.message || e) });
      more = false;
    }
    busy = false;
    if (saveAt && performance.now() > saveAt) { saveAt = 0; flushSaves(); }
    if (more) wake();
  };

  listen(m => {
    if (m.t === 'abre') {
      for (const k of have.values()) V.drop(k[0], k[1]);
      have.clear(); saved.clear(); touched.clear();
      for (const [k, b] of m.saved) saved.set(k, b);
      V.openWorkshop(m.seed);
      cx = m.cx; cz = m.cz; r = m.r;
      spiral(r);
      open = true;
      post({ t: 'aberta' });
      wake();
    } else if (m.t === 'vista') {
      cx = m.cx; cz = m.cz; r = m.r;
      spiral(r);
      wake();
    } else if (m.t === 'troca') {
      for (const [x, y, z, s] of m.l) {
        V.set(x, y, z, s);
        touched.add(key(x >> 4, z >> 4));
      }
      // refaz tudo o que a troca atingiu numa mensagem so, para nao piscar
      const d = V.dirtyColumns(), cols = [], move = [];
      for (let i = 0; i < d.length; i += 2) if (Math.max(Math.abs(d[i] - (m.l[0][0] >> 4)), Math.abs(d[i + 1] - (m.l[0][2] >> 4))) <= 1 && V.ready(d[i], d[i + 1])) {
        const [c, b] = column(d[i], d[i + 1], V.takeDirty(d[i], d[i + 1]));
        cols.push(c);
        move.push(...b);
      }
      post({ t: 'malha', cols }, move);
      saveAt = performance.now() + 700;
      setTimeout(wake, 750);
    } else if (m.t === 'grava') {
      flushSaves();
      post({ t: 'gravado' });
    } else if (m.t === 'luz') {
      const l = V.lightAt(m.x, m.y, m.z);
      let near = l >> 12;
      for (let y = -1; y < 3 && !near; y++) for (let a = -2; a < 3 && !near; a++) for (let b = -2; b < 3 && !near; b++) near = V.lightAt(m.x + a * 7, m.y + y * 7, m.z + b * 7) >> 12;
      post({ t: 'luz', l, near });
    } else if (m.t === 'som') {
      try {
        const a = V.sound(m.k, m.v);
        post({ t: 'som', k: m.k, v: m.v, a }, [a.buffer]);
      } catch (e) { post({ t: 'som', k: m.k, v: m.v, a: null }); }
    }
  });
})
