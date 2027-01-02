/**
 * Painel de diagnostico. Desligado, begin/end/draw voltam na primeira linha e nenhum elemento da pagina e tocado.
 * read() e chamado so com o painel aberto, duas vezes por segundo, e devolve o que o jogo sabe: chunks, seres, etc.
 */
function diagnostico(gl, box, read) {
  const N = 120, cpu = new Float32Array(N), gap = new Float32Array(N), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), waiting = [], rows = new Map();
  let on = false, n = 0, at = 0, last = 0, start = 0, draws = 0, tris = 0, frames = 0, shown = 0, gpu = -1, query = null, pool = [];
  const info = gl.getExtension('WEBGL_debug_renderer_info'), card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \(/, '').slice(0, 34);
  const stat = (a, k) => { const m = Math.min(n, N); if (!m) return 0; const l = a.slice(0, m).sort(); return l[Math.min(m - 1, Math.floor(m * k))]; };
  const mean = a => { const m = Math.min(n, N); let s = 0; for (let i = 0; i < m; i++) s += a[i]; return m ? s / m : 0; };
  const f = (v, d = 1) => v.toFixed(d).replace('.', ',');
  function row(name, value) {
    let r = rows.get(name);
    if (!r) {
      const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b');
      a.textContent = name;
      d.append(a, b);
      box.append(d);
      rows.set(name, r = { b, v: null });
    }
    if (r.v !== value) r.b.textContent = r.v = value;
  }
  function collect() {
    while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = waiting.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpu = gpu < 0 ? ms : gpu + (ms - gpu) * .1; }
      pool.push(q);
    }
  }
  function paint(now) {
    shown = now;
    const g = mean(gap), x = read(), m = performance.memory;
    row('Quadros por segundo', g ? `${Math.round(1000 / g)}  (piores: ${Math.round(1000 / Math.max(stat(gap, .95), .1))})` : '…');
    row('Processamento por quadro', `${f(mean(cpu))} ms  (95%: ${f(stat(cpu, .95))})`);
    row('Desenho na placa', gpu < 0 ? 'não informado pelo navegador' : f(gpu) + ' ms');
    // media: as sombras sao refeitas em quadros alternados
    row('Chamadas de desenho', `${Math.round(draws / frames)}  (${Math.round(tris / frames / 1000)} mil triângulos)`);
    draws = tris = frames = 0;
    row('Memória do jogo', m ? `${Math.round(m.usedJSHeapSize / 1048576)} MB de ${Math.round(m.jsHeapSizeLimit / 1048576)}` : 'não informada pelo navegador');
    for (const [k, v] of Object.entries(x)) row(k, String(v));
    row('WebGL', gl.isContextLost() ? 'contexto perdido' : 'em ordem, ' + card);
  }
  return {
    get on() { return on; },
    set(v) {
      if (v === on) return;
      on = v;
      box.classList.toggle('oculto', !on);
      n = at = last = shown = draws = tris = frames = 0;
      gpu = -1;
      if (on) return;
      for (const q of [...waiting, ...pool]) gl.deleteQuery(q);
      waiting.length = 0;
      pool = [];
      rows.clear();
      box.replaceChildren();
    },
    /** Comeco do quadro. */
    begin(now) {
      if (!on) return;
      if (last) gap[at] = now - last;
      last = now;
      start = performance.now();
      if (timer) {
        collect();
        if (waiting.length < 4) { query = pool.pop() || gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); }
      }
    },
    /** Cada desenho, com quantos triangulos. */
    draw(t) { if (on) { draws++; tris += t; } },
    /** Fim do quadro. */
    end(now) {
      if (!on || !start) return;
      if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); waiting.push(query); query = null; }
      cpu[at] = performance.now() - start;
      frames++;
      if (gap[at] || n) { at = (at + 1) % N; n++; }
      if (now - shown > 500) paint(now);
    }
  };
}
