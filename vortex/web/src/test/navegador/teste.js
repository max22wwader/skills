// Joga a pagina pronta num Chromium de verdade. Uso: node teste.js pagina.html pasta-das-fotos [parte]
const { chromium, devices } = require('playwright');
const [page, shots, only] = process.argv.slice(2);
let failed = 0, passed = 0;
const ok = (n, c, d = '') => { c ? passed++ : failed++; console.log((c ? 'ok    ' : 'FALHA ') + n + (c ? '' : ' ' + JSON.stringify(d))); };
const info = p => p.evaluate(() => VORTEX.info()), wait = ms => new Promise(r => setTimeout(r, ms));
async function open(b, cfg, opt = {}, query = '') {
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, ...opt }), p = await c.newPage();
  p.bad = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text())) p.bad.push(m.text().slice(0, 300)); });
  p.on('pageerror', e => p.bad.push(e.message + (e.stack || '').slice(0, 200)));
  if (cfg) await p.addInitScript(`if(!localStorage.getItem('vortex.cfg'))localStorage.setItem('vortex.cfg','${JSON.stringify({ sens: 11, vol: 70, ...cfg })}')`);
  await p.goto('file://' + page + query);
  await p.waitForFunction(() => window.VORTEX, null, { timeout: 30000 });
  return p;
}
async function create(p, seed, mode) {
  await p.fill('#semente', seed);
  await p.selectOption('#modo', mode);
  await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 40000 });
}
const until = (p, f, a, t = 8000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false);

const parts = {
  async criar(b) {
    const p = await open(b, { q: 1, r: 4 });
    await create(p, '42', 'criar');
    ok('abre sem erro de WebGL', (await info(p)).err === 0);
    ok('usa oficina em paralelo e gravacao', (await info(p)).apart && (await info(p)).db);
    await wait(1200);
    ok('cai e fica no chao', (await info(p)).pos[4] === 1, await info(p));
    await p.mouse.click(480, 270);
    ok('prende o ponteiro', await until(p, () => document.pointerLockElement));
    await p.evaluate(() => VORTEX.look(45, 78));
    ok('mira um bloco', await until(p, () => VORTEX.info().aim));
    // canto limpo: quebra o que estiver na mira ate achar chao firme
    const a = (await info(p)).aim, was = await p.evaluate(a => VORTEX.at(a[0], a[1], a[2]), a);
    await p.mouse.down(); await wait(90); await p.mouse.up();
    ok('quebra o bloco mirado', await until(p, ([a, w]) => VORTEX.at(a[0], a[1], a[2]) !== w, [a, was]), was);
    await p.keyboard.press('3');
    // do alto, voando, para o bloco nao cair dentro do proprio jogador
    await p.keyboard.press('KeyF');
    await p.evaluate(() => { const q = VORTEX.info().pos; VORTEX.go(q[0], q[1] + 4, q[2]); });
    for (let a = 0; a < 360; a += 30) {
      await p.evaluate(a => VORTEX.look(a, 65), a);
      await wait(250);
      if (await p.evaluate(() => { const a = VORTEX.info().aim; return a && a[4] === 1 && VORTEX.info().pos[1] - a[1] > 2; })) break;
    }
    const t = (await info(p)).aim;
    await p.mouse.click(480, 270, { button: 'right', delay: 90 });
    ok('poe o tijolo escolhido', await until(p, t => [[0, 0, 0], [t[3], t[4], t[5]]].some(d => VORTEX.at(t[0] + d[0], t[1] + d[1], t[2] + d[2]) === 'tijolo'), t), t);
    const put = await p.evaluate(t => [[0, 0, 0], [t[3], t[4], t[5]]].map(d => [t[0] + d[0], t[1] + d[1], t[2] + d[2]]).find(d => VORTEX.at(...d) === 'tijolo'), t);
    const x0 = (await info(p)).pos;
    await p.evaluate(() => { const q = VORTEX.info().pos; VORTEX.go(q[0], q[1] + 3, q[2]); VORTEX.look(200, 0); });
    await p.keyboard.down('KeyW'); await p.keyboard.down('Space'); await wait(1500); await p.keyboard.up('KeyW'); await p.keyboard.up('Space');
    const x1 = (await info(p)).pos;
    ok('anda', Math.hypot(x1[0] - x0[0], x1[2] - x0[2]) > 1.5, [x0, x1]);
    await p.keyboard.down('Space'); await wait(1200); await p.keyboard.up('Space');
    ok('voa', (await info(p)).pos[5] === 1 && (await info(p)).pos[1] > x1[1] + 2, (await info(p)).pos);
    await p.keyboard.press('KeyE');
    ok('abre a bolsa', await p.isVisible('#bolsa'));
    const n = await p.locator('#bolsa .vaga').count();
    ok('bolsa tem muitos blocos', n > 80, n);
    await p.screenshot({ path: shots + '/bolsa.png' });
    await p.locator('#bolsa .vaga').nth(20).click();
    ok('escolher fecha a bolsa', !await p.isVisible('#bolsa'));
    await p.evaluate(() => VORTEX.go(VORTEX.info().pos[0] + 300, 120, VORTEX.info().pos[2]));
    ok('carrega terreno distante', await until(p, () => VORTEX.info().sections > 40 && VORTEX.info().total > 100, null, 15000), await info(p));
    await p.evaluate(p => VORTEX.go(p[0], p[1] + 12, p[2]), x0);
    await wait(1500);
    const before = (await info(p)).pos;
    await p.evaluate(() => document.exitPointerLock());
    ok('soltar o ponteiro pausa', await until(p, () => !document.getElementById('pausado').classList.contains('oculto')));
    await p.click('#sai');
    ok('volta ao menu com o mundo na lista', await until(p, () => document.querySelectorAll('.mundo').length === 1));
    await p.reload();
    await p.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre'));
    await p.click('.mundo .abre');
    await until(p, () => VORTEX.info().open, null, 20000);
    const after = (await info(p)).pos;
    ok('reabre no mesmo lugar', Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]) < 2, [before, after]);
    ok('o tijolo continua la depois de recarregar', await until(p, t => VORTEX.at(...t) === 'tijolo', put), put);
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async explorar(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '7', 'explorar');
    await wait(1000);
    await p.mouse.click(480, 270);
    await until(p, () => document.pointerLockElement);
    await p.evaluate(() => VORTEX.look(30, 82));
    await p.mouse.down();
    ok('junta blocos ao segurar', await until(p, () => VORTEX.info().bar.some(s => s && s.n >= 1), null, 12000), (await info(p)).bar);
    await wait(1500);
    await p.mouse.up();
    const s = await p.evaluate(() => { const b = VORTEX.info().bar.find(s => s); return b.n; });
    ok('conta o que juntou', s >= 1, s);
    await p.keyboard.press('KeyF');
    ok('nao voa neste modo', (await info(p)).pos[5] === 0);
    await p.evaluate(() => { const q = VORTEX.info().pos; VORTEX.go(q[0], q[1] + 24, q[2]); });
    ok('queda alta machuca', await until(p, () => VORTEX.info().life < 20 || /caiu/.test(document.getElementById('aviso').textContent)), await info(p));
    await p.screenshot({ path: shots + '/explorar.png' });
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async toque(b) {
    const p = await open(b, null, { ...devices['Pixel 7 landscape'] });
    await create(p, '42', 'criar');
    await wait(900);
    ok('mostra os botoes de toque', await p.isVisible('#pula'));
    const cdp = await p.context().newCDPSession(p), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const a = (await info(p)).pos;
    await p.evaluate(() => VORTEX.look(200, 10));
    await send('touchStart', [{ x: 150, y: 250, id: 1 }]);
    await send('touchMove', [{ x: 150, y: 190, id: 1 }]);
    await p.evaluate(() => document.getElementById('pula').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })));
    await wait(1600);
    await p.screenshot({ path: shots + '/toque.png' });
    await send('touchEnd', []);
    await p.evaluate(() => document.getElementById('pula').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
    const c = (await info(p)).pos;
    ok('manche anda', Math.hypot(c[0] - a[0], c[2] - a[2]) > 1, [a, c]);
    await p.evaluate(() => VORTEX.look(45, 80));
    await until(p, () => VORTEX.info().aim && VORTEX.info().pos[4]);
    await wait(300);
    const t = (await info(p)).aim, k = await p.evaluate(t => VORTEX.at(t[0], t[1], t[2]), t);
    await send('touchStart', [{ x: 560, y: 150, id: 2 }]); await wait(60); await send('touchEnd', []);
    ok('toque quebra', await until(p, ([t, k]) => VORTEX.at(t[0], t[1], t[2]) !== k, [t, k]), [t, k]);
    await p.locator('#pausa').tap();
    ok('pausa pelo botao', await p.isVisible('#pausado'));
    await p.screenshot({ path: shots + '/toque-pausa.png' });
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async restrito(b) {
    // previa dentro de moldura isolada: sem banco, sem ponteiro preso, sem eval
    const p = await (await b.newContext({ viewport: { width: 412, height: 800 } })).newPage(), bad = [];
    p.on('pageerror', e => bad.push(e.message));
    const html = require('fs').readFileSync(page, 'utf8').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data:">`);
    await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:412px;height:800px"></iframe>');
    await p.evaluate(h => document.querySelector('iframe').srcdoc = h, html);
    let f;
    for (let i = 0; i < 100 && !f; i++) { await wait(200); for (const x of p.frames()) if (x !== p.mainFrame() && await x.evaluate(() => !!window.VORTEX).catch(() => false)) f = x; }
    ok('abre em moldura isolada', !!f, bad);
    await f.selectOption('#modo', 'criar');
    await f.click('#novo');
    ok('gera o mundo sem worker', await f.waitForFunction(() => VORTEX.info().open, null, { timeout: 30000 }).then(() => true, () => false), await f.evaluate(() => VORTEX.info()));
    ok('modo reserva em uso', await f.evaluate(() => !VORTEX.info().apart && !VORTEX.info().db));
    await p.mouse.click(200, 300); await wait(500);
    const a = await f.evaluate(() => VORTEX.V.aim(0, 0, 0, 0, 0, 1, 1) && getComputedStyle(document.getElementById('hud')).display);
    ok('interface visivel', a === 'block', a);
    await p.mouse.move(200, 300); await p.mouse.down(); await p.mouse.move(260, 420, { steps: 5 }); await p.mouse.up();
    await wait(1500);
    await p.screenshot({ path: shots + '/restrito.png' });
    ok('sem erros', !bad.length, bad);
  },
  async fotos(b) {
    const p = await open(b, { q: 2, r: 5 });
    await create(p, '42', 'criar');
    await p.keyboard.press('KeyF');
    for (const [n, x, y, z, a, i, t] of [['praia', -60, 92, 60, 140, 22, 3000], ['noite', -30, 82, -40, 60, 8, 18000], ['caverna', 3, 23, 1059, 0, 5, 6000]]) {
      await p.evaluate(([x, y, z, a, i, t]) => { VORTEX.go(x + .5, y, z + .5); VORTEX.look(a, i); VORTEX.time(t); }, [x, y, z, a, i, t]);
      await until(p, () => VORTEX.info().sections > 50, null, 15000);
      await wait(4500);
      await p.screenshot({ path: `${shots}/${n}.png` });
    }
    ok('qualidade alta sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  }
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, f] of Object.entries(parts)) if (!only || only === n) { try { await f(b); } catch (e) { ok(n, false, String(e.message).slice(0, 400)); } }
  await b.close();
  console.log(passed + ' aprovados, ' + failed + ' falhas');
  process.exit(failed ? 1 : 0);
})();
