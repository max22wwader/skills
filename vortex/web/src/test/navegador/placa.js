// Testa placa.js sozinho em um WebGL 2 de verdade. Uso: node placa.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../../main/pagina/placa.js'), 'utf8');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<canvas id="g" width="1280" height="720"></canvas><canvas id="r"></canvas>');
  const l = await p.evaluate(async code => {
    const out = [], ok = (n, c, d) => out.push([n, !!c, d]);
    const gl = document.getElementById('g').getContext('webgl2'), quads = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([0, 1, 2, 2, 3, 0]), gl.STATIC_DRAW);
    // cada pagina guarda 8 quadrados; o indice cobre isso
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([...Array(16)].flatMap((_, i) => [0, 1, 2, 2, 3, 0].map(k => k + i * 4))), gl.STATIC_DRAW);
    const X = new Function('gl', 'quads', 'PAGE', code + ';return placa(gl,quads,PAGE)')(gl, quads, 8);
    const mesh = (n, v = 0) => new Int32Array(24 * n).fill(v), read = g => { const a = new Int32Array(24 * g.q); gl.bindBuffer(gl.ARRAY_BUFFER, g.p.b); gl.getBufferSubData(gl.ARRAY_BUFFER, g.at * 96, a); return a; };
    const holds = (g, n, v) => g.q === n && read(g).every(x => x === v), clean = p => p.free.every(([a, n], i) => n > 0 && (!i || p.free[i - 1][0] + p.free[i - 1][1] < a)) && p.free.reduce((t, f) => t + f[1], 0) === p.cap - p.used;
    const g = X.geometry(mesh(1, 7));
    ok('malha nova tem um quadrado', holds(g, 1, 7) && X.made.on === 1 && X.made.pages === 1);
    ok('indices presos ao VAO', (gl.bindVertexArray(g.p.vao), gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING) === quads));
    ok('atributos ligados', [0, 1, 2, 3].every(i => gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_ENABLED)) && gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_INTEGER));
    gl.bindVertexArray(null);
    const h = X.geometry(mesh(3, 8)), m = X.geometry(mesh(4, 9));
    ok('varias secoes na mesma pagina, sem se tocar', X.pages.length === 1 && holds(g, 1, 7) && holds(h, 3, 8) && holds(m, 4, 9) && !X.pages[0].free.length);
    X.release(h);
    ok('devolvida abre um vao', X.pages[0].free.length === 1 && X.made.on === 2 && clean(X.pages[0]));
    X.release(h); X.release(null);
    ok('devolver duas vezes nao duplica', X.pages[0].used === 5 && X.made.on === 2);
    const k = X.geometry(mesh(2, 5));
    ok('o vao e reaproveitado', k.at === 1 && X.pages.length === 1 && holds(g, 1, 7) && holds(m, 4, 9) && holds(k, 2, 5));
    const w = X.geometry(mesh(2, 6));
    ok('sem lugar, abre outra pagina', X.pages.length === 2 && w.p !== g.p && holds(w, 2, 6));
    const big = X.geometry(mesh(12, 4));
    ok('malha maior que a pagina ganha uma propria', big.p.cap === 12 && holds(big, 12, 4));
    X.release(big);
    ok('a pagina grande e apagada ao esvaziar', !gl.isBuffer(big.p.b) && X.pages.length === 2);
    for (const q of [m, g, k]) X.release(q);
    ok('vizinhos livres se juntam em qualquer ordem', X.pages[0].free.length === 1 && X.pages[0].free[0].join() === '0,8');
    X.release(w);
    ok('so uma pagina vazia fica de reserva', X.pages.length === 1 && X.made.pages === 1 && X.made.quads === 0);
    let r = 5, live = [], good = true;
    const next = n => (r = (r * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 4000; i++) {
      if (live.length && next(5) < 2 + (live.length > 25 ? 2 : 0)) X.release(live.splice(next(live.length), 1)[0].g);
      else { const n = 1 + next(6), v = i + 1; live.push({ g: X.geometry(mesh(n, v)), n, v }); }
      if (i % 50 === 0) good &&= live.every(l => holds(l.g, l.n, l.v)) && X.pages.every(clean);
    }
    ok('4000 idas e vindas ao acaso: nada se sobrepoe', good && X.pages.length < 25, X.pages.length);
    live.forEach(l => X.release(l.g));
    ok('no fim nao sobra nada', X.made.on === 0 && X.made.quads === 0 && X.pages.length === 1);
    const o = {}, v = [.1, .2, .3], f = new Float32Array(v);
    ok('valor novo e enviado', X.changed(o, 'n', .1) && X.changed(o, 'v', v) && X.changed(o, 'f', f));
    ok('valor igual nao', !X.changed(o, 'n', .1) && !X.changed(o, 'v', [.1, .2, .3]) && !X.changed(o, 'f', new Float32Array(v)));
    f[1] = 9;
    ok('mudar a lista de quem chamou nao engana', X.changed(o, 'f', f) && o.f[1] === 9);
    ok('so o ultimo elemento muda', X.changed(o, 'v', [.1, .2, .4]) && !X.changed(o, 'v', [.1, .2, .4]));
    ok('tamanho diferente e enviado', X.changed(o, 'v', [.1]) && o.v.length === 1);
    ok('zero e falso tambem contam', X.changed(o, 'z', 0) && !X.changed(o, 'z', 0) && X.changed(o, 'z', 1));
    const R = X.portrait(), c = document.getElementById('r'), wait = () => new Promise(r => requestAnimationFrame(r));
    const shot = async (w, h) => {
      R.begin(w, h);
      gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h / 2); gl.clearColor(0, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
      R.end(c);
      for (let i = 0; i < 90; i++) { if (R.poll()) return true; await wait(); }
    };
    ok('retrato chega ao canvas', await shot(220, 300) && c.width === 220 && c.height === 300);
    const px = (x, y) => [...c.getContext('2d').getImageData(x, y, 1, 1).data].join();
    ok('em pe: vermelho em cima, azul embaixo', px(100, 20) === '255,0,0,255' && px(100, 280) === '0,0,255,255', [px(100, 20), px(100, 280)]);
    ok('parado nao pinta de novo', !R.poll() && !R.busy);
    ok('muda de tamanho', await shot(64, 96) && c.width === 64 && px(10, 5) === '255,0,0,255');
    R.drop();
    ok('limpa e volta a funcionar', R.size[0] === 0 && await shot(220, 300));
    ok('nenhum erro do WebGL', gl.getError() === 0);
    return out;
  }, code);
  await b.close();
  let bad = 0;
  for (const [n, c, d] of l) { if (!c) bad++; console.log((c ? 'ok    ' : 'FALHA ') + n + (c || d === undefined ? '' : ' ' + JSON.stringify(d))); }
  console.log(`${l.length - bad} passaram, ${bad} falharam`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
