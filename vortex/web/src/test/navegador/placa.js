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
    const X = new Function('gl', 'quads', 'spare', code + ';return placa(gl,quads,spare)')(gl, quads, 3);
    const size = g => { gl.bindBuffer(gl.ARRAY_BUFFER, g.b); return gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE); };
    const a = new Int32Array(24), g = X.geometry(a);
    ok('malha nova tem um quadrado', g.q === 1 && size(g) === 96);
    ok('indices presos ao VAO', (gl.bindVertexArray(g.vao), gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING) === quads));
    ok('atributos ligados', [0, 1, 2, 3].every(i => gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_ENABLED)) && gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_INTEGER));
    gl.bindVertexArray(null);
    X.release(g);
    ok('devolvida libera a memoria', size(g) === 0 && X.spare.length === 1);
    X.release(g); X.release(null);
    ok('devolver duas vezes nao duplica', X.spare.length === 1);
    const h = X.geometry(new Int32Array(48));
    ok('a proxima reaproveita com outro tamanho', h === g && h.q === 2 && size(h) === 192 && X.made.on === 1);
    const many = [...Array(8)].map(() => X.geometry(a));
    ok('nunca a mesma para duas secoes', new Set([h, ...many].map(m => m.b)).size === 9);
    many.forEach(X.release);
    ok('reserva tem limite e o resto e apagado', X.spare.length === 3 && many.filter(m => !gl.isBuffer(m.b)).length === 5 && X.made.on === 4, [X.spare.length, X.made.on]);
    for (let i = 0; i < 500; i++) { const m = [X.geometry(a), X.geometry(a), X.geometry(a)]; m.forEach(X.release); }
    ok('ir e voltar 500 vezes nao cria nada', X.made.on === 4, X.made);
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
