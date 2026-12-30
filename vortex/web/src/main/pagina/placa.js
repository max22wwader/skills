/**
 * Uso economico da placa de video. Nada aqui muda a imagem: so evita recriar, reenviar e esperar.
 * Recebe o contexto e o buffer de indices comum a todos os quadrados.
 */
function placa(gl, quads, spare = 512) {
  const free = [], made = { on: 0, reused: 0 };

  /** Secoes do mundo: buffer e VAO voltam para a fila em vez de serem apagados. A memoria de vertices e devolvida na hora. */
  function geometry(a) {
    let g = free.pop();
    if (g) made.reused++;
    else {
      g = { vao: gl.createVertexArray(), b: gl.createBuffer(), q: 0 };
      made.on++;
      gl.bindVertexArray(g.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
      for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 24, 12);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    g.q = a.length / 24;
    return g;
  }
  function release(g) {
    if (!g || !g.q) return;
    g.q = 0;
    if (free.length < spare) {
      gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
      gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
      free.push(g);
    } else {
      gl.deleteVertexArray(g.vao);
      gl.deleteBuffer(g.b);
      made.on--;
    }
  }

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
  return { geometry, release, changed, portrait, made, spare: free };
}
