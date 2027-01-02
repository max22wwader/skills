// Joga a pagina pronta num Firefox de verdade, pelo WebDriver. Uso, com tela ou xvfb-run:
//   FIREFOX=caminho/firefox GECKODRIVER=caminho/geckodriver node firefox.js pagina.html pasta-das-fotos
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), [, , page, shots] = process.argv, down = path.resolve(shots, 'baixados');
const wait = ms => new Promise(r => setTimeout(r, ms));
const open = async ({ port = 4600 + Math.random() * 900 | 0, w = 960, h = 600, cfg = { q: 0, r: 3, vol: 0 }, prefs = {} } = {}) => {
  const g = spawn(process.env.GECKODRIVER || 'geckodriver', ['--port', port, '--websocket-port', port + 1000, '-b', process.env.FIREFOX || 'firefox', '--log', 'fatal'], { stdio: 'ignore' });
  const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method: m, headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) }), j = await r.json(); if (j.value && j.value.error) throw Error(j.value.error + ': ' + j.value.message.slice(0, 500)); return j.value; };
  for (let i = 0; i < 50; i++) try { await call('GET', '/status'); break; } catch { await wait(200); }
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: { 'moz:firefoxOptions': { args: [...(process.env.DISPLAY ? [] : ['-headless']), `--width=${w}`, `--height=${h}`], prefs: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'webgl.disable-fail-if-major-performance-caveat': true, 'gfx.x11-egl.force-disabled': process.env.GLX === '1', 'services.settings.server': 'data:,#remote-settings-dummy/v1', 'network.captive-portal-service.enabled': false, 'network.connectivity-service.enabled': false, 'app.normandy.enabled': false, 'toolkit.telemetry.enabled': false, 'datareporting.policy.dataSubmissionEnabled': false, 'browser.download.folderList': 2, 'browser.download.dir': down, 'browser.shell.checkDefaultBrowser': false, ...prefs } } } } });
  const b = '/session/' + s.sessionId, o = {
    v: s.capabilities.browserVersion, bad: async () => o.ev(() => window.RUIM || []),
    ev: (f, ...a) => call('POST', b + '/execute/async', { script: 'const k=arguments[arguments.length-1],a=[...arguments].slice(0,-1);Promise.resolve().then(()=>(' + f + ')(...a)).then(v=>k({v}),e=>k({e:String(e)+(e&&e.stack||"")}))', args: a }).then(r => { if (r && r.e) throw Error(r.e); return r && r.v; }),
    until: async (f, a, t = 30000) => { for (const e = Date.now() + t; Date.now() < e; await wait(100)) if (await o.ev(f, a)) return true; return false; },
    el: async q => Object.values(await call('POST', b + '/element', { using: 'css selector', value: q }))[0],
    click: async q => call('POST', `${b}/element/${await o.el(q)}/click`, {}),
    fill: async (q, t) => call('POST', `${b}/element/${await o.el(q)}/value`, { text: t }),
    act: l => call('POST', b + '/actions', { actions: l }),
    key: async (k, ms = 80) => o.act([{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: k }, { type: 'pause', duration: ms }, { type: 'keyUp', value: k }] }]),
    mouse: async (x, y, button = 0, ms = 80) => o.act([{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y }, { type: 'pointerDown', button }, { type: 'pause', duration: ms }, { type: 'pointerUp', button }] }]),
    move: async (x, y) => o.act([{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y, duration: 100 }] }]),
    shot: async f => fs.writeFileSync(f, Buffer.from(await call('GET', b + '/screenshot'), 'base64')),
    go: u => call('POST', b + '/url', { url: u }), reload: () => call('POST', b + '/refresh', {}),
    tab: () => call('GET', b + '/window'),
    newTab: async () => { const h = (await call('POST', b + '/window/new', { type: 'tab' })).handle; await call('POST', b + '/window', { handle: h }); return h; },
    /** Fecha a aba atual e volta para a outra. */
    to: async h => { await call('DELETE', b + '/window'); await call('POST', b + '/window', { handle: h }); },
    close: async () => { await call('DELETE', b).catch(() => { }); g.kill(); } };
  await call('POST', b + '/timeouts', { script: 120000, pageLoad: 60000 });
  await o.go('file://' + path.resolve(page));
  await o.ev(c => localStorage.setItem('vortex.cfg', JSON.stringify({ sens: 11, nit: 0, ...c })), cfg);
  await o.reload();
  await o.ev(() => { window.RUIM = []; addEventListener('error', e => RUIM.push(e.message)); addEventListener('unhandledrejection', e => RUIM.push(String(e.reason))); const w = console.error; console.error = (...a) => { RUIM.push(a.join(' ')); w(...a); }; });
  return o;
};
let f = 0;
const ok = (n, c, d) => { if (!c) f++; console.log((c ? 'ok    ' : 'FALHA ') + n + (c ? '' : ' ' + JSON.stringify(d)?.slice(0, 500))); };
(async () => { fs.mkdirSync(down, { recursive: true }); const p = await open({ cfg: { q: 1, r: 4, vol: 40 } }), say = async (...l) => { for (const t of l) { await p.ev(t => VORTEX.say(t), t); await wait(1350); } };
  const info = () => p.ev(() => { const i = VORTEX.info(); return { pos: i.pos, screen: i.screen, bag: i.bag.vagas.map(s => s && VORTEX.items[s[0]].k + ' ' + s[1]), life: i.life, err: i.err, open: i.open, lock: !!document.pointerLockElement }; });
  const step = async (n, g) => { try { await g(); } catch (e) { ok(n, false, e.message); } };
  try {
    await p.until(() => !!window.VORTEX); await p.click('#abreNovo'); await p.fill('#semente', '4242'); await p.click('#novo'); ok('abre mundo', await p.until(() => VORTEX.info().open, null, 60000)); await wait(3000);
    await say('/dificuldade 0', '/hora 3000', '/dar tijolo 40', '/dar moeda 9', '/dar banana 5');
    await step('ponteiro', async () => { await p.mouse(480, 270); ok('prende o ponteiro', await p.until(() => !!document.pointerLockElement, null, 5000)); });
    await step('olhar', async () => { const a = (await info()).pos[3]; await p.move(600, 270); await wait(300); ok('mouse gira a camera', (await info()).pos[3] !== a, [a, (await info()).pos]); });
    await step('andar', async () => { const a = (await info()).pos; await p.key('w', 1500); const b = (await info()).pos; ok('anda com W', Math.hypot(a[0] - b[0], a[2] - b[2]) > 1, [a, b]); });
    await step('pular', async () => {
      // parte do chao, parado, e acompanha a altura dentro da pagina: o pulo acaba antes de a resposta da tecla voltar
      let y = NaN; await p.until(async () => { const a = VORTEX.info().pos[1]; await new Promise(r => setTimeout(r, 400)); return VORTEX.info().pos[1] === a; });
      y = await p.ev(() => { const y = VORTEX.info().pos[1]; window.ALTO = y; const f = () => { window.ALTO = Math.max(window.ALTO, VORTEX.info().pos[1]); requestAnimationFrame(f); }; f(); return y; });
      await p.key(' ', 300); await wait(500); const top = await p.ev(() => window.ALTO); ok('pula', top - y > 1 && top - y < 1.6, [y, top]);
    });
    await step('por', async () => {
      await p.ev(() => VORTEX.V.select(VORTEX.info().bag.vagas.findIndex(s => s && VORTEX.items[s[0]].k === 'tijolo')));
      // depois de andar, um lado pode dar em cima do proprio personagem ou no vazio
      let done = false; for (let a = 0; a < 360 && !done; a += 45) { await p.ev(a => VORTEX.look(a, 45), a); await wait(300); await p.mouse(480, 270, 2); done = await p.until(() => VORTEX.info().bag.vagas.some(s => s && VORTEX.items[s[0]].k === 'tijolo' && s[1] < 40), null, 1200); }
      ok('poe bloco com o botao direito', done, (await info()).bag);
    });
    await step('bolsa', async () => { await p.key('e'); await wait(900); ok('abre a mochila', (await info()).screen !== null, await info()); await p.shot(shots + '/firefox-bolsa.png'); await p.key('e'); await wait(900); const i = await info(); ok('fecha e volta ao jogo', i.screen === null && i.lock, i); });
    await step('diario', async () => { await p.key('k'); await wait(900); ok('abre o diario', (await info()).screen === 'diario', await info()); await p.key('k'); await wait(900); ok('fecha o diario', (await info()).lock); });
    if (await p.ev(() => !document.getElementById('pausado').classList.contains('oculto'))) await p.click('#volta');
    await wait(500); await p.shot(shots + '/firefox-jogo.png');
    await step('noite', async () => { await say('/hora noite', '/clima chuva', '/dar tocha 5'); await wait(3000); await p.shot(shots + '/firefox-noite.png'); });
    await step('seres', async () => { await say('/invocar capivara', '/invocar vulto'); await wait(1500); await p.shot(shots + '/firefox-seres.png'); });
    ok('sem erro de WebGL', (await info()).err === 0, (await info()).err);
    const was = await info();
    await step('sair', async () => { await p.ev(() => document.getElementById('pausa').click()); await wait(400); await p.ev(() => document.getElementById('sai').click()); ok('grava e volta ao menu', await p.until(() => document.querySelector('.mundo .abre') && !document.getElementById('menu').classList.contains('oculto'), null, 15000)); });
    await step('copia', async () => { await p.click('#abreMundos'); await wait(300); for (const n of fs.readdirSync(down)) fs.unlinkSync(down + '/' + n); await p.click('.mundo .lado button'); let l = []; for (let i = 0; i < 50 && !(l = fs.readdirSync(down).filter(n => n.endsWith('.zip'))).length; i++) await wait(200); ok('guarda copia', l.length === 1 && fs.statSync(down + '/' + l[0]).size > 20000, l); await p.shot(shots + '/firefox-mundos.png');
      await p.ev(() => document.getElementById('arquivoCopia').hidden = false); await p.fill('#arquivoCopia', down + '/' + l[0]); ok('abre copia', await p.until(() => /trazido/.test(document.getElementById('copiaDiz').textContent), null, 15000), await p.ev(() => document.getElementById('copiaDiz').textContent)); });
    await step('recarregar', async () => { await p.reload(); await p.until(() => window.VORTEX && document.querySelector('.mundo .abre')); await p.click('#abreMundos'); await p.click('.mundo:last-child .abre'); await p.until(() => VORTEX.info().open, null, 60000); await wait(2500); const i = await info(); ok('mundo volta depois de recarregar', JSON.stringify(i.bag) === JSON.stringify(was.bag) && Math.hypot(i.pos[0] - was.pos[0], i.pos[2] - was.pos[2]) < 1, [i.bag, was.bag, i.pos, was.pos]); });
    await step('duas abas', async () => {
      const first = await p.tab(); await p.newTab(); await p.go('file://' + path.resolve(page)); await p.until(() => window.VORTEX && document.querySelector('.mundo .abre'));
      // a primeira aba esta com o ultimo mundo da lista aberto
      const n = await p.ev(() => document.querySelectorAll('.mundo').length);
      const names = await p.ev(() => navigator.locks.query().then(l => l.held.map(h => h.name))).catch(e => String(e)); ok('a trava aparece nas duas abas', names.length === 1, names);
      let refused = 0; for (let i = 0; i < n; i++) { await p.reload(); await p.until(() => window.VORTEX && document.querySelector('.mundo .abre')); await p.ev(i => { document.getElementById('abreMundos').click(); document.querySelectorAll('.mundo .abre')[i].click(); }, i); if (await p.until(() => /outra aba/.test(document.getElementById('copiaDiz').textContent), null, 6000)) refused++; }
      ok('o mundo aberto numa aba e recusado na outra, e so ele', refused === 1, [refused, n]); await p.to(first);
    });
    ok('sem erros', !(await p.bad()).length, await p.bad());
  } catch (e) { ok('parou', false, e.message); } await p.close(); console.log(f, 'falhas'); process.exitCode = f ? 1 : 0; })();
