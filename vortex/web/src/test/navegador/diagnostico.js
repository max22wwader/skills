// Testa diagnostico.js sozinho. Uso: node diagnostico.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../../main/pagina/diagnostico.js'), 'utf8');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<canvas id="g"></canvas><div id="d" class="oculto"></div>');
  const l = await p.evaluate(async code => {
    const out = [], ok = (n, c, d) => out.push([n, !!c, d]), gl = document.getElementById('g').getContext('webgl2'), box = document.getElementById('d');
    let reads = 0, made = 0, muts = 0;
    const cq = gl.createQuery.bind(gl);
    gl.createQuery = () => { made++; return cq(); };
    new MutationObserver(m => muts += m.length).observe(box, { childList: true, subtree: true, characterData: true, attributes: true });
    const D = new Function('gl', 'box', 'read', code + ';return diagnostico(gl,box,read)')(gl, box, () => { reads++; return { 'Chunks carregados': 137, 'Seres': 25 }; });
    const wait = () => new Promise(r => requestAnimationFrame(r)), run = async (n, busy = 0) => { for (let i = 0; i < n; i++) { const t = await wait(); D.begin(t); const e = performance.now() + busy; while (performance.now() < e); D.draw(1000); D.draw(500); gl.clear(gl.COLOR_BUFFER_BIT); D.end(t); } };
    const text = () => box.innerText.replace(/\s+/g, ' ');
    await run(20);
    ok('desligado nao le, nao cria e nao toca na pagina', !D.on && !reads && !made && !muts && !box.children.length, [reads, made, muts]);
    D.set(true);
    await run(50, 4);
    const t = text();
    ok('ligado aparece', !box.classList.contains('oculto') && box.children.length >= 8, t);
    for (const k of ['Quadros por segundo', 'Processamento por quadro', 'Desenho na placa', 'Chamadas de desenho', 'Memória do jogo', 'Chunks carregados', 'Seres', 'WebGL']) ok('mostra ' + k, t.includes(k), t);
    const fps = +/segundo\D*(\d+)/.exec(t)[1], ms = +/quadro\s?(\d+,\d)/.exec(t.slice(t.indexOf('Processamento')))[1].replace(',', '.');
    ok('quadros por segundo plausivel', fps > 5 && fps < 250, fps);
    ok('processamento mede o trabalho feito', ms >= 4 && ms < 20, ms);
    ok('conta desenhos e triangulos do quadro', /desenho\s?2 \(2 mil/.test(t), t);
    ok('le no maximo umas 2 vezes por segundo', reads <= 6, reads);
    ok('consultas de tempo sao reaproveitadas', made <= 6, made);
    D.set(false);
    ok('desligar limpa tudo', box.classList.contains('oculto') && !box.children.length);
    const r = reads;
    await run(10);
    ok('e para de ler', reads === r);
    D.set(true); D.set(true);
    await run(40);
    ok('liga de novo sem repetir linhas', new Set([...box.children].map(c => c.firstChild.textContent)).size === box.children.length && box.children.length >= 8);
    ok('sem erro do WebGL', gl.getError() === 0);
    return out;
  }, code);
  await b.close();
  let bad = 0;
  for (const [n, c, d] of l) { if (!c) bad++; console.log((c ? 'ok    ' : 'FALHA ') + n + (c || d === undefined ? '' : ' ' + JSON.stringify(d))); }
  console.log(`${l.length - bad} passaram, ${bad} falharam`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
