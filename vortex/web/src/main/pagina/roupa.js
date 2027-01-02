/**
 * Editor de personagem e quadro de conquistas. A regra (o que esta livre, o que se guarda) mora no nucleo, em Wardrobe;
 * aqui ficam os botoes. draw(canvas, w, h, vertices) desenha o boneco e done() diz quando a imagem chegou.
 */
function vestiario({ $, el, V, C, cfg, store, play, paint, simple, state, look, small }) {
  const HOME = C.abas.length;
  let G = null, tab = 0, kit = 0, sure = false, how = '', dirty = true, seen = -1;
  const pose = { turn: -18, to: -18, zoom: .82, near: .82, focus: 1.03 };
  const load = () => { G = JSON.parse(V.wardrobe()); dirty = true; };

  // ---- o que fica guardado neste navegador
  {
    const t = store.get('aparencias', '');
    try { V.wardrobeLoad(typeof t === 'string' ? t : ''); } catch (e) { console.warn('aparencias', e.message); V.wardrobeLoad(''); }
    seen = V.wardrobeVersion();
    load();
  }
  /** Uma vez por quadro: grava o que mudou, venha do editor ou de uma conquista nova. */
  function keep() {
    const v = V.wardrobeVersion();
    if (v === seen) return;
    seen = v;
    store.set('aparencias', V.wardrobeText());
    const cur = G.cur, n = G.l.length;
    load();
    thumbs.old = true;
    if (isOpen() && (n !== G.l.length || cur !== G.cur || tab !== HOME)) fill();
  }

  // ---- miniaturas: uma por vez, para nao travar a tela
  const thumbs = { made: new Map(), wait: [], now: null, old: false };
  function thumb(c, key, make) {
    c.width = 104; c.height = 122;
    const o = thumbs.made.get(key);
    if (o) { c.getContext('2d').drawImage(o, 0, 0); return; }
    thumbs.wait.push({ c, key, make });
  }
  function paintThumbs(free) {
    if (thumbs.now) {
      if (!small.poll()) return;
      const { c, key } = thumbs.now, k = el('canvas');
      k.width = 104; k.height = 122;
      const g = k.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(thumbs.pad, 0, 0, 104, 122);
      thumbs.made.set(key, k);
      if (thumbs.made.size > 260) thumbs.made.delete(thumbs.made.keys().next().value);
      if (c.isConnected) c.getContext('2d').drawImage(k, 0, 0);
      thumbs.now = null;
    }
    if (!free) return;
    let q;
    while ((q = thumbs.wait.shift()) && !q.c.isConnected);
    if (!q) return;
    thumbs.now = q;
    look(small, thumbs.pad ??= el('canvas'), 208, 244, q.make());
  }

  // ---- editor
  const isOpen = () => !$('roupa').classList.contains('oculto');
  function show(on) {
    if (on === isOpen()) return;
    $('roupa').classList.toggle('oculto', !on);
    V.wardrobeTry(-1, 0);
    sure = false; how = '';
    if (on) { kit = state().playing ? 1 : 0; tab = Math.min(tab, HOME); load(); fill(); if (state().keys) $('roupaPronto').focus({ preventScroll: true }); }
    else { thumbs.wait.length = 0; keep(); }
  }
  const kitName = () => C.trajes[kit];
  function turnKit(d) { const n = C.trajes.length; do kit = (kit + d + n) % n; while (kit === 1 && !state().playing); $('trajeNome').textContent = kitName(); dirty = true; }
  const text = (t, s, c) => { const e = el(t, c); e.textContent = s; return e; };
  const lockIcon = '<svg viewBox="0 0 16 18" aria-hidden="true"><path d="M4 8V5a4 4 0 0 1 8 0v3" fill="none" stroke="#d8dccc" stroke-width="2"/><rect x="2" y="7.500" width="12" height="9" rx="2" fill="#ffc93a"/><path d="M8 10.500v3" stroke="#1b1405" stroke-width="2"/></svg>';
  function fill() {
    $('roupaAbas').querySelectorAll('button').forEach((b, i) => { b.classList.toggle('ativo', i === tab); b.setAttribute('aria-pressed', i === tab); });
    $('trajeNome').textContent = kitName();
    $('roupaNome').textContent = G.l[G.cur].n;
    const g = $('roupaPartes');
    thumbs.wait.length = 0;
    g.textContent = '';
    if (tab === HOME) gallery(g); else for (const s of C.abas[tab].s) part(g, s);
    $('roupaComo').textContent = how;
    $('roupaComo').classList.toggle('oculto', !how);
  }
  /** Muda so as marcas: trocar o botao tocado por outro faria o foco se perder. */
  function mark() {
    const v = G.prova || G.l[G.cur].v;
    for (const b of $('roupaPartes').querySelectorAll('[data-parte]')) { const on = v[b.dataset.parte] === +b.dataset.op; b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', on); }
    for (const e of $('roupaPartes').querySelectorAll('[data-qual]')) e.textContent = C.partes[e.dataset.qual].o[v[e.dataset.qual]].n;
    $('roupaComo').textContent = how;
    $('roupaComo').classList.toggle('oculto', !how);
  }
  function part(g, s) {
    const p = C.partes[s], v = (G.prova || G.l[G.cur].v)[s], h = el('h3'), box = el('div', p.p ? 'cores' : p.t ? 'titulos' : 'formas');
    h.textContent = p.n + ' ';
    const w = text('span', p.o[v].n); w.dataset.qual = s; h.append(w);
    p.o.forEach((o, i) => {
      const b = el('button'), free = o.de < 0 || G.tem.includes(o.de);
      b.dataset.parte = s; b.dataset.op = i;
      b.classList.toggle('ativo', i === v); b.setAttribute('aria-pressed', i === v);
      b.setAttribute('aria-label', p.n + ': ' + o.n + (free ? '' : ', trancado. ' + o.como));
      b.title = o.n + (free ? '' : '\nTrancado. ' + o.como);
      if (p.p) b.style.background = '#' + o.c.toString(16).padStart(6, '0');
      else {
        if (!p.t) { const c = el('canvas'); b.append(c); b.canvas = c; }
        b.append(text('span', o.n));
        if (!free) { b.classList.add('trancado'); b.insertAdjacentHTML('beforeend', lockIcon); }
      }
      b.onclick = () => pick(s, i, o, free);
      box.append(b);
      if (b.canvas) box.later = [...(box.later || []), [b.canvas, `${G.l[G.cur].c}/${s}/${i}`, () => V.dollPart(s, i)]];
    });
    g.append(h, box);
    for (const a of box.later || []) thumb(...a);
  }
  function pick(s, i, o, free) {
    if (free) { V.wardrobeTry(-1, 0); V.wardrobeSet(s, i); how = ''; play('vestir', .7); }
    else { V.wardrobeTry(s, i); how = 'Só experimentando. ' + o.como; play('falha', .5); }
    // capa e mochila so se veem por tras
    const a = V.dollAim(s, i)[0];
    if (Math.abs(a) > 100 && Math.cos(pose.turn * Math.PI / 180) > .2) face(a);
    const colored = C.partes[s].p;
    seen = V.wardrobeVersion();
    store.set('aparencias', V.wardrobeText());
    load();
    mark();
    if (free && colored && C.abas[tab].s.some(q => !C.partes[q].p && !C.partes[q].t)) { clearTimeout(pick.t); pick.t = setTimeout(redo, 120); }
  }
  /** Cor nova: as miniaturas da aba acompanham. */
  function redo() {
    if (!isOpen() || tab === HOME) return;
    thumbs.wait.length = 0;
    for (const b of $('roupaPartes').querySelectorAll('[data-parte]')) if (b.canvas) thumb(b.canvas, `${G.l[G.cur].c}/${b.dataset.parte}/${b.dataset.op}`, () => V.dollPart(+b.dataset.parte, +b.dataset.op));
  }
  function gallery(g) {
    const full = G.l.length >= C.maxRoupas, later = [];
    const card = (n, c, on, f) => { const b = el('button'), k = el('canvas'); b.append(k, text('span', n)); b.classList.toggle('ativo', on); b.setAttribute('aria-label', n); b.onclick = f; later.push([k, 'g/' + c, () => V.dollCode(c)]); return b; };
    const mine = el('div', 'formas'), made = el('div', 'formas'), bar = el('div', 'linha'), name = el('input');
    G.l.forEach((o, i) => { const b = card(o.n, o.c, i === G.cur, () => { V.wardrobeUse(i); sure = false; play('vestir', .7); }); b.dataset.veste = i; mine.append(b); });
    C.prontas.forEach((o, i) => { const b = card(o.n, o.c, false, () => { V.wardrobeNew(i); play('vestir', .7); }); b.dataset.pronta = i; b.disabled = full; made.append(b); });
    name.type = 'text'; name.maxLength = C.nomeRoupa; name.value = G.l[G.cur].n; name.id = 'roupaApelido'; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Nome da aparência');
    name.oninput = () => { V.wardrobeName(name.value); $('roupaNome').textContent = name.value.trim() || 'Sem nome'; const s = mine.children[G.cur]?.querySelector('span'); if (s) s.textContent = $('roupaNome').textContent; };
    const act = (id, t, f, off) => { const b = text('button', t); b.id = id; b.onclick = f; b.disabled = !!off; bar.append(b); return b; };
    act('roupaNova', 'Nova', () => V.wardrobeNew(-1), full);
    act('roupaDobra', 'Duplicar', () => V.wardrobeNew(-2), full);
    act('roupaApaga', sure ? 'Confirmar?' : 'Apagar', () => { if (sure) V.wardrobeRemove(); sure = !sure; const b = $('roupaApaga'); if (b) b.textContent = sure ? 'Confirmar?' : 'Apagar'; }, G.l.length < 2).className = 'perigo';
    g.append(text('h3', `Suas aparências ${G.l.length}/${C.maxRoupas}`), mine, name, bar, text('h3', 'Prontas: escolha uma para copiar'), made);
    for (const a of later) thumb(...a);
  }
  const face = a => { pose.to = pose.turn + ((a - pose.turn) % 360 + 540) % 360 - 180; dirty = true; };
  const near = k => { pose.near = Math.min(2.8, Math.max(.82, pose.near * k)); dirty = true; };
  let shot = 0, turnNow = false;
  /** O boneco grande acompanha o dedo; parado, so respira. */
  function frame(now, big) {
    if (!isOpen()) return;
    big.poll();
    const mid = tab === HOME ? 1.2 : V.dollAim(C.abas[tab].s[0], 0)[2], aim = 1.03 + (mid - 1.03) * Math.min(1, (pose.near - .82) / 1.1);
    const move = Math.abs(pose.to - pose.turn) + Math.abs(pose.near - pose.zoom) * 40 + Math.abs(aim - pose.focus) * 40 > .05;
    // um retrato no ar de cada vez: o boneco que se mexe passa na frente, e as miniaturas pegam a vez seguinte
    const turn = big.busy ? false : !(turnNow = !turnNow) || !thumbs.wait.length;
    paintThumbs(!big.busy && !turn);
    if (thumbs.now) return;
    if (big.busy || !move && !dirty && (cfg.calmo || now < shot + 50)) return;
    const k = cfg.calmo ? 1 : .3;
    shot = now; dirty = false;
    pose.turn += (pose.to - pose.turn) * k; pose.zoom += (pose.near - pose.zoom) * k; pose.focus += (aim - pose.focus) * k;
    const c = $('boneco'), w = Math.min(900, Math.max(32, c.clientWidth * 2)), h = Math.min(1200, Math.max(32, c.clientHeight * 2));
    look(big, c, w, h, V.doll(kit, pose.turn, pose.zoom, pose.focus, cfg.calmo ? 0 : now / 1000));
  }
  {
    [...C.abas.map(a => a.n), 'Galeria'].forEach((n, i) => { const b = text('button', n); b.onclick = () => { tab = i; sure = false; how = ''; V.wardrobeTry(-1, 0); load(); fill(); $('roupaPartes').scrollTop = 0; }; $('roupaAbas').append(b); });
    const c = $('boneco'), touches = new Map();
    c.onpointerdown = e => { touches.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => {
      const o = touches.get(e.pointerId);
      if (!o) return;
      const other = [...touches].find(([i]) => i !== e.pointerId)?.[1];
      if (other) near(Math.hypot(e.clientX - other[0], e.clientY - other[1]) / Math.max(20, Math.hypot(o[0] - other[0], o[1] - other[1])));
      else { pose.turn += (e.clientX - o[0]) * .7; pose.to = pose.turn; dirty = true; }
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    };
    c.onpointerup = c.onpointercancel = e => touches.delete(e.pointerId);
    c.addEventListener('wheel', e => { e.preventDefault(); near(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
    ['frente', 'ladoB', 'costas'].forEach((i, n) => $(i).onclick = () => face(n * 90));
    $('perto').onclick = () => near(1.3); $('longe').onclick = () => near(1 / 1.3);
    $('trajeAntes').onclick = () => turnKit(-1); $('trajeNome').onclick = $('trajeDepois').onclick = () => turnKit(1);
    $('roupaPadrao').onclick = () => { V.wardrobeTry(-1, 0); how = ''; V.wardrobeReset(); keep(); fill(); };
    $('roupaPronto').onclick = () => show(false);
  }

  // ---- conquistas
  const num = n => n.toLocaleString('pt-BR');
  /** Quadro com busca, categoria e filtro. feats = null soma os mundos deste navegador. */
  function board() {
    const root = el('div', 'quadro'), top = el('div', 'topo'), sum = el('strong'), bar = el('u'), fillBar = el('i'), find = el('input'), cat = el('select'), only = el('select'), list = el('div', 'feitos');
    let feats = null, key = '';
    bar.append(fillBar);
    find.type = 'text'; find.placeholder = 'Procurar'; find.maxLength = 24; find.autocomplete = 'off'; find.setAttribute('aria-label', 'Procurar conquista'); find.className = 'procuraFeito';
    const opts = (s, l, name) => { l.forEach((n, i) => { const o = el('option'); o.value = i; o.textContent = n; s.append(o); }); s.setAttribute('aria-label', name); };
    opts(cat, ['Todas as categorias', ...C.grupos], 'Categoria'); opts(only, ['Todas', 'Feitas', 'Faltando'], 'Mostrar');
    top.append(sum, bar, find, cat, only); root.append(top, list);
    find.oninput = cat.oninput = only.oninput = () => draw(feats);
    function draw(f) {
      feats = f;
      const got = i => f ? f.q[i] : G.tem.includes(i) ? 1 : 0, all = C.conquistas, n = all.filter((_, i) => got(i)).length, q = simple(find.value.trim()), k = JSON.stringify([f, f ? 0 : G.tem, q, cat.value, only.value]);
      if (k === key) return;
      key = k;
      sum.textContent = `${n} de ${all.length}`; fillBar.style.width = n / all.length * 100 + '%';
      list.textContent = '';
      all.forEach((a, i) => {
        const on = got(i), hidden = a.s && !on;
        if (+cat.value && a.g !== cat.value - 1 || +only.value === 1 && !on || +only.value === 2 && on || q && (hidden || !simple(a.n + ' ' + a.d).includes(q))) return;
        const d = el('div', 'item' + (on ? ' vale' : '')), m = el('div'), r = el('div', 'fim');
        d.style.setProperty('--r', hidden ? '#50605a' : a.cor); d.dataset.feito = i;
        d.append(hidden || a.i < 0 ? text('span', '?', 'vaga') : paint(el('span', 'vaga'), [a.i, 1, 0, 0, 0]));
        m.append(text('strong', hidden ? 'Conquista secreta' : a.n), text('small', hidden ? 'Continue jogando para descobrir.' : a.d));
        if (a.p && !hidden) m.append(text('small', 'Libera: ' + a.p, 'libera'));
        r.append(text('b', hidden ? '?' : a.r));
        if (on) r.append(text('small', on > 1 ? new Date(on * 1000).toLocaleDateString('pt-BR') : 'Feita'));
        else if (f && !hidden) { const v = Math.min(a.m, f.h[i] || 0), u = el('u'), b = el('i'); b.style.width = v / a.m * 100 + '%'; u.append(b); r.append(text('small', num(v) + '/' + num(a.m)), u); }
        d.append(m, r); list.append(d);
      });
      if (!list.childElementCount) list.append(text('p', 'Nenhuma conquista com esse filtro.'));
    }
    return { root, draw };
  }
  return { show, isOpen, keep, frame, board, turnBy: d => { pose.to = pose.turn = pose.turn + d; dirty = true; }, near, load, state: () => ({ tab, kit, how, ...pose, left: thumbs.wait.length + (thumbs.now ? 1 : 0), G }) };
}
