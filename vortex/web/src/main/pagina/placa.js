/**
 * Uso economico da placa de video. Nada aqui muda a imagem: so evita recriar, reenviar, esperar e chamar demais.
 * Recebe o contexto e o buffer de indices comum a todos os quadrados, que precisa cobrir PAGE quadrados.
 */
function placa(gl, quads, PAGE = 65536) {
  const SIZE = 96, MANY = 160, ext = gl.getExtension('WEBGL_multi_draw');
  const pages = [], made = { on: 0, pages: 0, reused: 0, quads: 0 };

  /** Pedaco de memoria da placa que varias secoes dividem. free: trechos livres [inicio, tamanho], em ordem. */
  function page(cap) {
    const p = { vao: gl.createVertexArray(), b: gl.createBuffer(), cap, used: 0, free: [[0, cap]], n: 0, from: new Int32Array(MANY), size: new Int32Array(MANY), at: new Float32Array(MANY * 3), open: false };
    gl.bindVertexArray(p.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.b);
    gl.bufferData(gl.ARRAY_BUFFER, cap * SIZE, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 24, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
    gl.bindVertexArray(null);
    pages.push(p);
    made.pages++;
    return p;
  }
  function take(p, n) {
    for (let i = 0; i < p.free.length; i++) {
      const f = p.free[i];
      if (f[1] < n) continue;
      const at = f[0];
      f[0] += n;
      f[1] -= n;
      if (!f[1]) p.free.splice(i, 1);
      p.used += n;
      return at;
    }
    return -1;
  }

  /** Malha de uma secao: um trecho de uma pagina. Sem buffer nem VAO proprios. */
  function geometry(a) {
    const q = a.length / 24;
    let p, at = -1;
    for (let i = 0; i < pages.length && at < 0; i++) if (pages[i].cap - pages[i].used >= q) at = take(p = pages[i], q);
    if (at < 0) at = take(p = page(Math.max(PAGE, q)), q);
    else made.reused++;
    gl.bindBuffer(gl.ARRAY_BUFFER, p.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, at * SIZE, a);
    made.on++;
    made.quads += q;
    return { p, at, q };
  }
  function release(g) {
    if (!g || !g.q) return;
    const p = g.p, l = p.free;
    let lo = 0, hi = l.length;
    while (lo < hi) { const m = lo + hi >> 1; if (l[m][0] < g.at) lo = m + 1; else hi = m; }
    const a = l[lo - 1], b = l[lo], left = a && a[0] + a[1] === g.at, right = b && g.at + g.q === b[0];
    if (left && right) { a[1] += g.q + b[1]; l.splice(lo, 1); }
    else if (left) a[1] += g.q;
    else if (right) { b[0] = g.at; b[1] += g.q; }
    else l.splice(lo, 0, [g.at, g.q]);
    p.used -= g.q;
    made.on--;
    made.quads -= g.q;
    g.q = 0;
    // uma pagina vazia fica de reserva; as demais voltam para a placa
    if (!p.used && (p.cap > PAGE || pages.some(o => o !== p && !o.used))) {
      gl.deleteVertexArray(p.vao);
      gl.deleteBuffer(p.b);
      pages.splice(pages.indexOf(p), 1);
      made.pages--;
    }
  }

  /**
   * Desenha trechos de muitas secoes com poucas chamadas: add() junta por pagina, end() manda o que sobrou.
   * inOrder mantem a ordem exata em que chegaram (agua, que e transparente). Sem WEBGL_multi_draw, uma chamada por secao.
   */
  const line = [];
  let sh = null, ordered = false, last = null, tell = null;
  function flush(p) {
    const n = p.n;
    if (!n) return;
    p.n = 0;
    gl.bindVertexArray(p.vao);
    if (ext && sh.u.places) {
      gl.uniform3fv(sh.u.places[0], p.at, 0, n * 3);
      ext.multiDrawElementsWEBGL(gl.TRIANGLES, p.size, 0, gl.UNSIGNED_INT, p.from, 0, n);
      if (tell) { let q = 0; for (let i = 0; i < n; i++) q += p.size[i]; tell(q / 3); }
    } else for (let i = 0; i < n; i++) {
      gl.uniform3f(sh.u.origin[0], p.at[i * 3], p.at[i * 3 + 1], p.at[i * 3 + 2]);
      gl.drawElements(gl.TRIANGLES, p.size[i], gl.UNSIGNED_INT, p.from[i]);
      if (tell) tell(p.size[i] / 3);
    }
  }
  const lot = {
    /** Para comparar imagens: uma secao por chamada, na ordem da lista. */
    single: false,
    /** Tambem so para comparar: a lista ao contrario mostra onde a ordem decide um empate de profundidade. */
    back: false,
    begin(shader, inOrder, count) { sh = shader; ordered = inOrder || lot.single; tell = count; last = null; line.length = 0; },
    add(g, from, n, x, y, z) {
      if (n <= 0) return;
      const p = g.p;
      if (ordered && last && (last !== p || lot.single)) flush(last);
      if (p.n === MANY) flush(p);
      if (!ordered && !p.open) { p.open = true; line.push(p); }
      const k = p.n++;
      p.from[k] = (g.at + from) * 24;
      p.size[k] = n * 6;
      p.at[k * 3] = x; p.at[k * 3 + 1] = y; p.at[k * 3 + 2] = z;
      last = p;
    },
    end() {
      if (ordered) { if (last) flush(last); } else for (const p of line) { p.open = false; flush(p); }
      line.length = 0;
    }
  };

  /** Diz se o valor difere do ultimo enviado e o guarda. Cada shader tem o seu mapa: uniforme pertence ao programa. */
  function changed(old, name, v) {
    const p = old[name];
    if (typeof v === 'number') return p === v ? false : (old[name] = v, true);
    if (p && p.length === v.length) {
      let i = 0;
      while (i < v.length && p[i] === v[i]) i++;
      if (i === v.length) return false;
      for (; i < v.length; i++) p[i] = v[i];
    } else old[name] = v.slice();
    return true;
  }

  /**
   * Imagem pequena desenhada fora da tela e copiada para um canvas comum sem parar o processador:
   * o pedido sai em um quadro e o resultado e lido quando a placa avisa que terminou.
   */
  function portrait() {
    let w = 0, h = 0, fb = null, color = null, depth = null, pack = null, fence = null, img = null, raw = null, to = null;
    const drop = () => { for (const [x, f] of [[fb, 'deleteFramebuffer'], [color, 'deleteRenderbuffer'], [depth, 'deleteRenderbuffer'], [pack, 'deleteBuffer'], [fence, 'deleteSync']]) if (x) gl[f](x); fb = color = depth = pack = fence = null; w = h = 0; };
    return {
      get busy() { return !!fence; },
      get size() { return [w, h]; },
      get target() { return fb; },
      /** Prepara o alvo; quem chama desenha em seguida. */
      begin(W, H) {
        if (W !== w || H !== h) {
          drop();
          w = W; h = H;
          fb = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          const rb = (f, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
          color = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0);
          depth = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
          img = new ImageData(w, h);
          raw = new Uint8Array(w * h * 4);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.viewport(0, 0, w, h);
      },
      /** Pede a copia para o canvas; chame logo depois de desenhar. */
      end(canvas) {
        to = canvas;
        // buffer novo a cada pedido: reescrever um ja lido faz o Chromium jogar fora a copia que acelera a leitura
        gl.deleteBuffer(pack);
        pack = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        if (fence) gl.deleteSync(fence);
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
      },
      /** Uma vez por quadro. Devolve true quando pintou o canvas. */
      poll() {
        if (!fence) return false;
        const s = gl.clientWaitSync(fence, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED) return false;
        gl.deleteSync(fence);
        fence = null;
        if (s === gl.WAIT_FAILED) return false;
        const row = w * 4;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, raw);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        // a placa conta as linhas de baixo para cima
        for (let y = 0; y < h; y++) img.data.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
        if (to.width !== w) to.width = w;
        if (to.height !== h) to.height = h;
        to.getContext('2d').putImageData(img, 0, 0);
        return true;
      },
      drop
    };
  }
  return { geometry, release, changed, portrait, made, pages, lot, many: ext ? MANY : 0 };
}
