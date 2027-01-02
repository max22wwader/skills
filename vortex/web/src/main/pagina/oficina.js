// Oficina: roda em outra linha de execucao. E o servidor do jogo: criaturas, regras, geracao, luz e malhas.
(function (V, post, listen) {
  const STEP = 50, key = (x, z) => x + ',' + z;
  let r = 6, dim = 0, cx = 0, cz = 0, open = false, ring = [], ringR = -1, next = 0, turn = false, jobs = 0;
  const built = new Map();

  function spiral(n) {
    if (ringR === n) return;
    ringR = n;
    ring = [];
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      const d = Math.hypot(x, z);
      if (d <= n + .5) ring.push([x, z, d]);
    }
    ring.sort((a, b) => a[2] - b[2]);
  }

  const gap = (x, z) => Math.max(Math.abs(x - cx), Math.abs(z - cz));
  /** A fruta fina so aparece a menos de 24 blocos: so as colunas em volta a guardam. As que se afastam mais um chunk a devolvem. */
  function refine() {
    for (const c of built.values()) {
      if (c.fine ? gap(c.x, c.z) < 3 : gap(c.x, c.z) > 1) continue;
      c.fine = !c.fine;
      c.want = c.fine ? c.hung : 0;
      if (!c.fine && c.hung) post({ t: 'longe', x: c.x, z: c.z });
    }
  }
  /** Separa a fruta fina, que fica logo antes dos recortados: a malha da secao nao muda quando ela entra ou sai. */
  function split(a, k, near) {
    const from = (k - near) * 24, to = k * 24, rest = new Int32Array(a.length - (to - from));
    rest.set(a.subarray(0, from));
    rest.set(a.subarray(to), from);
    return [rest, a.slice(from, to)];
  }
  /** Quem chegou perto recebe so as frutas finas das secoes que tem alguma. */
  function fruit(c, move) {
    const parts = [];
    for (let s = 0; s < 16; s++) {
      if (!(c.want >> s & 1)) continue;
      const g = V.mesh(c.x, s, c.z, true), [k, , near] = V.splits();
      if (!near) continue;
      const n = g.slice((k - near) * 24, k * 24);
      parts.push({ s, n });
      move.push(n.buffer);
    }
    c.want = 0;
    return { x: c.x, z: c.z, parts };
  }

  /** Malhas sujas da coluna e a luz que as acompanha. slice: o vetor vem ligado ao do Java, e transferi-lo o esvaziaria. */
  function column(x, z, move) {
    const bits = V.takeDirty(x, z), parts = [], l = V.lights(x, z).slice(), c = built.get(key(x, z)) || { x, z, fine: gap(x, z) < 2, hung: 0, want: 0 };
    for (let s = 0; s < 16; s++) {
      if (!(bits >> s & 1)) continue;
      let g = V.mesh(x, s, z, c.fine), n = null;
      const [k, far, near] = V.splits(), w = V.meshWater();
      if (near) { [g, n] = split(g, k, near); move.push(n.buffer); }
      c.want &= ~(1 << s);
      c.hung = far ? c.hung | 1 << s : c.hung & ~(1 << s);
      parts.push({ s, g, n, k: k - near, far, w, v: V.hollow(x, s, z) });
      move.push(g.buffer, w.buffer);
    }
    move.push(l.buffer);
    built.set(key(x, z), c);
    return { x, z, parts, l };
  }

  /** Leva a pagina o que o servidor mandou e o que ha para gravar, na ordem. */
  function deliver(asked) {
    for (let k; (k = V.nextOut());) {
      if (k === 1) { const b = V.outBytes(); post({ t: 'p', b }, [b.buffer]); }
      else { const [d, x, z] = V.outPlace(), b = V.outBlocks().slice(), m = V.outBiomes().slice(); post({ t: 'chunk', d, x, z, b, m }, [b.buffer, m.buffer]); }
    }
    const l = [], move = [];
    for (let n; (n = V.nextFile());) { const b = V.file(n).slice(); l.push([n, b]); move.push(b.buffer); }
    if (l.length || asked) post({ t: 'salva', l, asked, dif: V.difficulty() }, move);
  }

  function tick() {
    V.serverTick();
    const [d, x, z] = V.serverPlace();
    if (d !== dim) { dim = d; built.clear(); V.redoAll(); post({ t: 'limpa' }); }
    if (x !== cx || z !== cz) { cx = x; cz = z; refine(); }
    deliver(false);
    // o que mudou perto do jogador vai de uma vez, para nao piscar
    const cols = [], move = [];
    for (let i = 0; i < 9 && i < ring.length && cols.length < 4; i++) {
      const a = cx + ring[i][0], b = cz + ring[i][1];
      if (built.has(key(a, b)) && V.isDirty(a, b) && V.ready(a, b)) cols.push(column(a, b, move));
    }
    if (cols.length) post({ t: 'malha', cols }, move);
    // duas colunas de fruta por ciclo bastam: elas sao pedidas um chunk antes de aparecer
    const l = [], give = [];
    for (let i = 0; i < 9 && i < ring.length && l.length < 2; i++) {
      const c = built.get(key(cx + ring[i][0], cz + ring[i][1]));
      if (c && c.want && V.ready(c.x, c.z)) l.push(fruit(c, give));
    }
    if (l.length) post({ t: 'fruta', cols: l }, give);
  }

  function mesh() {
    for (const [dx, dz] of ring) {
      const x = cx + dx, z = cz + dz;
      if (!V.isDirty(x, z) || !V.ready(x, z)) continue;
      const move = [];
      post({ t: 'malha', cols: [column(x, z, move)] }, move);
      return true;
    }
    return false;
  }

  /** Um pedaco de trabalho; falso quando nao ha nada a fazer. */
  function work() {
    turn = !turn;
    // a gravacao de rotina avanca um arquivo a cada quatro trabalhos
    if (++jobs % 4 === 0 && V.squeeze()) return true;
    if (turn ? V.job() || mesh() : mesh() || V.job()) return true;
    if (V.squeeze()) return true;
    for (const [k, { x, z }] of built) if (Math.hypot(x - cx, z - cz) > r + 3) {
      built.delete(k);
      V.forget(x, z);
      post({ t: 'solta', x, z });
      return true;
    }
    return false;
  }

  const fail = e => post({ t: 'erro', m: String(e && e.message || e) });
  const chan = new MessageChannel();
  let run = 0;
  /** Sons de fundo: cada um custa uns 100 ms, entao esperam o terreno, ate 4 s. */
  const beds = [];
  function sound(m) {
    let a = null;
    try { a = V.sound(m.k, m.v); } catch { }
    post({ t: 'som', k: m.k, v: m.v, a }, a ? [a.buffer] : []);
  }
  function loop(id) {
    if (!open || id !== run) return;
    let more = false;
    try {
      let now = performance.now();
      if (now >= next) { next = Math.max(next + STEP, now - STEP * 2); tick(); }
      const end = Math.min(performance.now() + 12, Math.max(next, performance.now() + 3));
      more = true;
      while (more && performance.now() < end) more = work();
      if (beds.length && (!more && built.size > 60 || performance.now() > beds[0][1])) { sound(beds.shift()[0]); more = true; }
    } catch (e) { fail(e); }
    if (more) chan.port2.postMessage(id);
    else setTimeout(loop, Math.max(0, next - performance.now()), id);
  }
  chan.port1.onmessage = e => loop(e.data);

  listen(m => {
    try {
      if (m.t === 'abre') {
        open = false;
        built.clear();
        V.openWorkshop();
        if (m.old) {
          for (const [k, b] of m.files) { const [x, z] = k.split(',').map(Number); V.oldChunk(x, z, b); }
          V.oldPlayer(m.seed, m.mode, m.old.time, m.old.at, m.old.home, m.old.life, m.old.items);
        } else for (const [k, b] of m.files) V.putFile(k, b);
        r = m.r;
        spiral(r);
        V.openWorld(m.seed, m.mode, m.dif, r + 2, m.regras || '');
        [dim, cx, cz] = V.serverPlace();
        open = true;
        next = performance.now();
        post({ t: 'aberta' });
        loop(++run);
      } else if (m.t === 'prepara') V.warm();
      else if (m.t === 'som') {
        if (m.late) { beds.push([m, performance.now() + 4000]); setTimeout(() => { while (!open && beds.length) sound(beds.shift()[0]); }, 1500); }
        else sound(m);
      } else if (m.t === 'musica') {
        const a = V.compose(m.m, m.n);
        post({ t: 'musica', k: m.m + m.n, a }, [a.buffer]);
      } else if (!open) return;
      else if (m.t === 'p') V.serverReceive(m.b);
      else if (m.t === 'vista') { r = m.r; spiral(r); }
      else if (m.t === 'pausa') V.serverPause(m.on);
      else if (m.t === 'grava') { V.serverSave(!!m.calm); if (!m.calm) deliver(true); }
      else if (m.t === 'fecha') { V.serverSave(false); deliver(true); open = false; }
    } catch (e) { fail(e); }
  });
})
