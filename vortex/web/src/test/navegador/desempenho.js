// Mede uma pagina do Vortex por fora, sem depender da versao: serve para comparar duas.
// Uso: node desempenho.js pagina.html [cena,cena] [segundos por cena]
// Uma linha JSON por cena. Os tempos dependem da maquina: compare paginas na mesma maquina, uma por vez, sem mais nada rodando.
const { chromium } = require('playwright');
const [page, only, secs = 8] = process.argv.slice(2);
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Conta chamadas, bytes enviados e objetos vivos da placa, e o tempo de cada quadro no processador. */
function probe() {
  const c = window.MEDIDA = { on: false, calls: 0, draws: 0, tris: 0, bytes: 0, made: 0, buffers: 0, vaos: 0, textures: 0, cpu: [], gaps: [], long: 0, dom: 0 };
  const P = WebGL2RenderingContext.prototype;
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (typeof d.value !== 'function') continue;
    const f = d.value, live = { createBuffer: ['buffers', 1], deleteBuffer: ['buffers', -1], createVertexArray: ['vaos', 1], deleteVertexArray: ['vaos', -1], createTexture: ['textures', 1], deleteTexture: ['textures', -1] }[k];
    P[k] = function (...a) {
      if (live && (live[1] > 0 || a[0])) { c[live[0]] += live[1]; if (c.on && live[1] > 0) c.made++; }
      if (c.on) {
        c.calls++;
        if (k === 'drawElements' || k === 'drawArrays') { c.draws++; c.tris += a[k === 'drawElements' ? 1 : 2] / 3; }
        if (k === 'bufferData' || k === 'bufferSubData') { const s = a[k === 'bufferData' ? 1 : 2]; c.bytes += s?.byteLength ?? 0; }
      }
      return f.apply(this, a);
    };
  }
  // desenho em lote: uma chamada, muitas secoes
  const get = P.getExtension;
  P.getExtension = function (n) {
    const e = get.call(this, n);
    if (n === 'WEBGL_multi_draw' && e && !e.medido) {
      const f = e.multiDrawElementsWEBGL;
      e.medido = true;
      e.multiDrawElementsWEBGL = function (m, size, at, t, from, o, n) {
        if (c.on) { c.calls++; c.draws++; for (let i = 0; i < n; i++) c.tris += size[at + i] / 3; }
        return f.apply(this, arguments);
      };
    }
    return e;
  };
  const raf = window.requestAnimationFrame.bind(window);
  let last = 0;
  window.requestAnimationFrame = f => raf(t => {
    const a = performance.now();
    f(t);
    if (c.on) { c.cpu.push(performance.now() - a); if (last) c.gaps.push(a - last); }
    last = a;
  });
  new PerformanceObserver(l => { if (c.on) c.long += l.getEntries().length; }).observe({ entryTypes: ['longtask'] });
  addEventListener('DOMContentLoaded', () => new MutationObserver(l => { if (c.on) c.dom += l.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }));
}
const pct = (l, k) => l.length ? +[...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))].toFixed(2) : null;
async function sample(p, name, during) {
  await p.evaluate(() => { const c = MEDIDA; Object.assign(c, { calls: 0, draws: 0, tris: 0, bytes: 0, made: 0, long: 0, dom: 0, cpu: [], gaps: [], on: true }); });
  const end = Date.now() + secs * 1000;
  while (Date.now() < end) during ? await during() : await wait(200);
  const m = await p.evaluate(() => { MEDIDA.on = false; return { ...MEDIDA, heap: performance.memory?.usedJSHeapSize, info: (i => ({ secoes: i.total, desenhadas: i.drawn, colunas: i.sections, seres: i.beings.length, erro: i.err }))(VORTEX.info()) }; });
  const n = m.cpu.length || 1, per = v => +(v / n).toFixed(1);
  console.log(JSON.stringify({ cena: name, quadros: m.cpu.length, cpuMediana: pct(m.cpu, .5), cpu95: pct(m.cpu, .95), intervalo95: pct(m.gaps, .95), tarefasLongas: m.long, chamadas: per(m.calls), desenhos: per(m.draws), triangulos: Math.round(m.tris / n), kbPorQuadro: per(m.bytes / 1024), objetosCriados: m.made, buffers: m.buffers, vaos: m.vaos, texturas: m.textures, domPorQuadro: per(m.dom), heapMB: Math.round(m.heap / 1048576), ...m.info }));
}
const settle = async p => { let a = -1; for (let i = 0; i < 40; i++) { const b = await p.evaluate(() => VORTEX.info().total); if (b && b === a) return; a = b; await wait(700); } };
const say = async (p, ...l) => { for (const t of l) { await p.evaluate(t => VORTEX.say(t), t); await wait(1300); } };

(async () => {
  const b = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  p.on('pageerror', e => { console.error('ERRO ' + e.message); process.exitCode = 1; });
  await p.addInitScript(probe);
  await p.addInitScript(() => localStorage.setItem('vortex.cfg', JSON.stringify({ sens: 11, vol: 0, nit: 0, q: 1, r: 6 })));
  const t0 = Date.now();
  await p.goto('file://' + require('path').resolve(page));
  await p.waitForFunction(() => window.VORTEX, null, { timeout: 60000 });
  const menu = Date.now() - t0;
  await p.click('#abreNovo');
  await p.fill('#semente', '4242');
  await p.selectOption('#modo', 'criar');
  const t1 = Date.now();
  await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 90000 });
  const mundo = Date.now() - t1;
  // "aberto" nao e imagem: a 0.17.0 abria e so entao compilava os shaders, no primeiro quadro
  await p.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const imagem = Date.now() - t1;
  await settle(p);
  console.log(JSON.stringify({ cena: 'abertura', menuMs: menu, mundoMs: mundo, imagemMs: imagem, completoMs: Date.now() - t1 }));
  await p.evaluate(() => VORTEX.look(35, 12));
  await say(p, '/hora dia', '/clima 0', '/dificuldade 0');
  const at = (await p.evaluate(() => VORTEX.info().pos)).map(Math.floor);
  const scenes = {
    vegetacao: () => sample(p, 'vegetacao'),
    seres: async () => { for (let i = 0; i < 12; i++) await say(p, '/invocar ' + ['capivara', 'vaca', 'porco'][i % 3]); await sample(p, 'seres'); },
    inventario: async () => { await p.keyboard.press('KeyE'); await wait(400); await sample(p, 'inventario'); await p.keyboard.press('KeyE'); },
    giro: async () => { let a = 0; await sample(p, 'giro', async () => { await p.evaluate(a => VORTEX.look(a, 5), a += 9); await wait(60); }); },
    novas: async () => { await p.evaluate(() => VORTEX.V.fly(true)); let i = 0; await sample(p, 'novas', async () => { i++; await say(p, `/tp ${at[0] + i * 48} 110 ${at[2]}`); }); await settle(p); },
    volta: async () => { for (let i = 0; i < 6; i++) await say(p, `/tp ${at[0] + (i % 2 ? 0 : 600)} 110 ${at[2]}`); await settle(p); await p.evaluate(() => window.gc && gc()); await sample(p, 'volta'); },
    aldeia: async () => { await say(p, '/localizar aldeia'); await sample(p, 'aldeia'); }
  };
  for (const k of (only || 'vegetacao,seres,inventario,giro,novas,volta').split(',')) await scenes[k]();
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
