'use strict';
// Teste de ponta a ponta no aplicativo real. Uso: node tests/e2e.js [caminho do executavel]
const { chromium } = require('playwright-core'), { spawn } = require('child_process'), A = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const exe = process.argv[2] || require('electron'), extra = process.argv[2] ? [] : [path.resolve(__dirname, '..')];
if (process.platform === 'linux') extra.push('--no-sandbox'); // so no container de teste
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-e2e-')), fotos = path.resolve(__dirname, '../release/fotos'); fs.mkdirSync(fotos, { recursive: true });
const dorme = ms => new Promise(r => setTimeout(r, ms)); let porta = 9400;
const arq = (...p) => path.join(dir, ...p), json = f => JSON.parse(fs.readFileSync(f, 'utf8'));

async function abre() {
  const p = ++porta, t0 = Date.now(), proc = spawn(exe, [...extra, '--user-data-dir=' + dir, '--remote-debugging-port=' + p], { stdio: 'ignore' });
  const fim = new Promise(r => proc.on('exit', r)); let nav, pag;
  for (let i = 0; i < 120 && !pag; i++) { try { nav = nav || await chromium.connectOverCDP('http://127.0.0.1:' + p); pag = nav.contexts()[0].pages().find(x => x.url().startsWith('jogo://')); } catch {} if (!pag) await dorme(500); }
  A.ok(pag, 'a janela do jogo nao abriu');
  const erros = [], rede = []; pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); }); pag.on('pageerror', e => erros.push(e.message)); pag.on('request', r => { if (!/^(jogo|data|blob):/.test(r.url())) rede.push(r.url()); });
  await pag.waitForFunction(() => window.__painel && SAVE_READY && G.t > .5, null, { timeout: 60000 });
  return { proc, fim, nav, pag, erros, rede, ms: Date.now() - t0 };
}
async function fecha(j) {
  await j.pag.evaluate(() => { setTimeout(() => window.close(), 50); }); const r = await Promise.race([j.fim, dorme(12000).then(() => 'travou')]); A.notEqual(r, 'travou', 'o app nao encerrou');
}
const web = path.resolve(__dirname, '../../web2d'), lerWeb = a => fs.readFileSync(path.join(web, a)), artes = [...lerWeb('aetherion_soulknight.html').toString().matchAll(/<script src="([^"]+)">/g)].map(m => m[1]);
const digital = () => { const h = require('crypto').createHash('sha256'); for (const a of ['aetherion_soulknight.html', ...artes]) h.update(lerWeb(a)); return h.digest('hex'); };
const passos = []; const ok = n => { passos.push(n); console.log('ok -', n); };
const vigia = setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 300000);

(async () => {
  let j = await abre(), p = j.pag; const ev = (f, a) => p.evaluate(f, a), foto = n => p.screenshot({ path: path.join(fotos, n + '.png') }).catch(() => {});
  const tecla = async k => { await p.keyboard.down(k); await dorme(70); await p.keyboard.up(k); await dorme(130); };
  await ev(() => desktop.definir({ pausarSemFoco: false }).then(c => { DK.cfg = c; })); // o foco e instavel em maquina de CI
  ok('inicia e carrega o jogo (' + j.ms + ' ms)');
  A.equal(await ev(() => BUILD), digital(), 'o aplicativo carrega um jogo diferente de web2d');
  if (process.argv[2]) { const asar = require('@electron/asar'), pac = path.join(path.dirname(exe), 'resources', 'app.asar'); for (const a of artes) A.ok(asar.extractFile(pac, path.join('jogo', a)).equals(lerWeb(a)), 'arquivo antigo no pacote: ' + a); }
  A.deepEqual(await ev(() => ['gelo', 'espada_obscura', 'cetro_aurora', 'adaga_vazio'].filter(k => !GOLPE_TAB[k])), []);
  A.equal(await ev(() => [DANO_ARMA, DANO_FOGO, LOOT.monstro, LOOT.bau].join()), '0.7,0.75,0.01,0.25'); ok('versao atual do jogo no aplicativo (' + artes.length + ' arquivos de arte, build ' + digital().slice(0, 7) + ')');
  A.deepEqual(await ev(() => [typeof require, typeof process, isSecureContext]), ['undefined', 'undefined', true]); ok('pagina isolada do Node');
  await p.waitForFunction(() => Object.values(CASA).every(c => c.ok) && Object.values(cenArt).every(c => c.ok), null, { timeout: 60000 }); ok('arte carregada');
  await dorme(500); await foto('menu');

  await tecla('F10'); A.ok(await ev(() => __painel.on)); await dorme(200); await foto('opcoes');
  await tecla('q'); await dorme(200); await foto('teclas'); await tecla('Escape'); A.ok(!await ev(() => __painel.on)); ok('painel de opcoes abre e fecha');

  await tecla('Enter'); await p.waitForFunction(() => G.scene === 'play' && !G.fade);
  A.ok(await ev(() => !!G.hist && SAVE.hist.intro === 1)); await foto('prologo'); await tecla('Escape'); A.ok(await ev(() => !G.hist && !G.paused)); ok('prologo abre na primeira partida e Esc pula'); let x0 = await ev(() => P.x);
  await p.keyboard.down('d'); await dorme(600); await p.keyboard.up('d'); A.ok(await ev(x => Math.abs(P.x - x) > 5, x0)); ok('iniciar partida e mover pelo teclado'); await foto('vila');
  // som de verdade saindo do misturador do jogo (a maquina de teste pode nao ter alto-falante)
  const som = await ev(async () => { const n = AC.createAnalyser(), d = new Float32Array(n.fftSize); AB.master.connect(n); let pico = 0;
    for (let i = 0; i < 60 && pico < .001; i++) { sfx('hit'); await new Promise(r => setTimeout(r, 50)); n.getFloatTimeDomainData(d); for (const v of d) pico = Math.max(pico, Math.abs(v)); } AB.master.disconnect(n); return { estado: AC.state, pico }; });
  A.ok(som.estado === 'running' && som.pico >= .001, JSON.stringify(som)); ok('audio toca (pico ' + som.pico.toFixed(3) + ')');
  await tecla('Escape'); A.ok(await ev(() => G.paused)); await dorme(200); await foto('pausa');
  const cl = await ev(() => { const r = cv.getBoundingClientRect(); return { x: r.left + (W / 2 + 119) / W * r.width, y: r.top + 71 / H * r.height }; });
  await p.mouse.click(cl.x, cl.y); await dorme(250); A.ok(await ev(() => __painel.on)); ok('pausa e clique do mouse nos botoes');
  await tecla('Escape'); await tecla('Escape'); A.ok(!await ev(() => G.paused));

  await ev(() => { window.marca = 42; });
  const modo = async m => { await ev(m => desktop.definir({ modo: m }).then(c => { DK.cfg = c; }), m); await dorme(1500); return ev(() => ({ w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, marca: window.marca, cena: G.scene, cv: cv.getBoundingClientRect().toJSON(), prop: CW / CH })); };
  const dentro = r => A.ok(r.cv.left >= -1 && r.cv.top >= -1 && r.cv.right <= r.w + 1 && r.cv.bottom <= r.h + 1 && Math.abs(r.cv.width / r.cv.height - r.prop) < .02, 'jogo cortado ou deformado: ' + JSON.stringify(r));
  for (const m of ['semBordas', 'telaCheia', 'janela']) {
    const r = await modo(m); console.log('  ', m, r.w + 'x' + r.h, 'tela', r.sw + 'x' + r.sh); A.equal(r.marca, 42, 'a partida foi perdida'); A.equal(r.cena, 'play'); dentro(r);
    if (m !== 'janela') { A.ok(Math.abs(r.w - r.sw) <= 2 && Math.abs(r.h - r.sh) <= 2, m + ' nao cobre a tela'); await foto(m); }
  } ok('sem bordas, tela cheia e janela sem perder a partida');
  for (const e of ['proporcional', 'preencher']) { await ev(e => desktop.definir({ escala: e }).then(c => { DK.cfg = c; fit(); }), e); dentro(await modo('janela')); } ok('escalas 16:9 e preencher');
  await tecla('F11'); await dorme(1200); A.equal(await ev(() => DK.cfg.modo), 'telaCheia'); await tecla('F11'); await dorme(1200); A.equal(await ev(() => DK.cfg.modo), 'janela'); ok('F11 alterna tela cheia');

  await ev(() => desktop.definir({ teclas: { KeyG: 'KeyU' } }).then(c => { DK.cfg = c; }));
  await tecla('g'); A.equal(await ev(() => G.modal), null); await tecla('u'); A.equal(await ev(() => G.modal), 'grim'); await tecla('Escape'); ok('remapeamento de teclas');
  const dicas = await ev(async () => { const antes = DK.cfg.teclas, usa = async t => { DK.cfg = await desktop.definir({ teclas: t }); };
    await usa({}); const a = DK.dica('E: MINERAR'); await usa({ KeyE: 'KeyH', KeyH: 'KeyE', ShiftLeft: 'KeyO', KeyO: 'ShiftLeft', KeyZ: 'KeyK', KeyK: 'KeyZ' });
    const r = [a, ...['E: MINERAR', 'SHIFT', 'Z:3', '20 EN (V)', 'NIVEL 3'].map(DK.dica)]; await usa(antes); return r; });
  A.deepEqual(dicas, ['E: MINERAR', 'H: MINERAR', 'O', 'K:3', '20 EN (V)', 'NIVEL 3']); ok('dicas mostram as teclas escolhidas');

  await ev(() => { window.pg = { index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [pg]; document.hasFocus = () => true; const e = new Event('gamepadconnected'); e.gamepad = pg; dispatchEvent(e); P.x = 368; P.y = 238; });
  await ev(() => { pg.axes[0] = -1; }); x0 = await ev(() => P.x); await dorme(600); await ev(() => { pg.axes[0] = 0; }); A.ok(await ev(x => P.x < x - 5, x0)); await dorme(150);
  await ev(() => { pg.buttons[9].pressed = true; }); await dorme(150); await ev(() => { pg.buttons[9].pressed = false; }); A.ok(await ev(() => G.paused)); await dorme(100);
  await ev(() => { pg.buttons[1].pressed = true; }); await dorme(150); await ev(() => { pg.buttons[1].pressed = false; }); A.ok(!await ev(() => G.paused)); ok('controle (simulado): analogico, Start e B');

  // cada classe entra na masmorra e golpeia com as armas dela
  const golpes = await ev(async () => { const espera = ms => new Promise(r => setTimeout(r, ms)), r = []; for (let c = 0; c < 6; c++) { SAVE.unl[c] = 1; SAVE.skin = c; startRun(0); for (let i = 0; i < 100 && !(G.world === 'dungeon' && !G.fade); i++) await espera(50); P.inv = 1e9; G.paused = false; const n = Math.min(owned().length, 3); for (let a = 0; a < n; a++) { P.cur = a; K.KeyJ = true; await espera(350); K.KeyJ = false; } r.push(c + ':' + owned().slice(0, n).join('+')); } return r; });
  console.log('  ', golpes.join(' ')); A.equal(golpes.length, 6); await foto('masmorra'); ok('seis classes golpeiam na masmorra');
  // a arma aparece na mao durante o golpe, e so a lanca usa o corpo do Vigia que ja a segura
  const mao = await ev(() => { const r = {}, pausa = G.paused; G.paused = true;
    for (const [s, id] of [[3, 'espada_obscura'], [4, 'cetro_aurora'], [5, 'adaga_vazio']]) { SAVE.skin = s; SAVE.weapons = { [id]: 0 }; P.cur = 0; P.swing = .1; P.dashT = P.jumpT = 0; const d = ctx.drawImage; let q = null;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage = function (im, ...a) { if (im === GVIS[id].im) { const m = ctx.getTransform(); q = Math.hypot(m.e - P.x, m.f - P.y); } return d.call(ctx, im, ...a); }; drawPlayer(); delete ctx.drawImage; ctx.restore(); r[id] = q !== null && q < 40; }
    SAVE.skin = 2; P.swing = 0; P.moving = false; P._at = -9; const outra = WORDER.find(k => WD_[k].cls === 2 && k !== 'gelo'); SAVE.weapons = { [outra]: 0 }; r.semLanca = jogArte(P) === persImg('d2b', 0); SAVE.weapons = { gelo: 0 }; r.comLanca = jogArte(P) === persImg('d2', 0) && persImg('d2', 0) !== persImg('d2b', 0);
    G.paused = pausa; return r; });
  A.deepEqual(Object.values(mao), [true, true, true, true, true], JSON.stringify(mao)); ok('arma visivel no golpe e corpo certo do Vigia');
  const media = lim => ev(l => new Promise(r => { DK.cfg.fps = l; let n = 0; const t0 = performance.now(), f = DK.antesDoQuadro; DK.antesDoQuadro = t => { n++; f(t); if (performance.now() - t0 > 2000) { DK.antesDoQuadro = f; r(n / 2); } }; }), lim);
  const f30 = await media(30), f0 = await media(0); console.log('   FPS: limite 30 =', f30, '| vsync =', f0); A.ok(f30 <= 33 && f30 > 8); ok('limite de FPS');
  if (process.platform === 'win32' || !process.argv[2]) {
    const s = spawn(exe, [...extra, '--user-data-dir=' + dir], { stdio: 'ignore' }); const r = await Promise.race([new Promise(q => s.on('exit', () => q('saiu'))), dorme(10000).then(() => 'ficou')]); if (r === 'ficou') s.kill(); A.equal(r, 'saiu'); ok('segunda instancia nao abre');
  }
  A.deepEqual(j.rede, []); ok('nenhum acesso a rede'); A.deepEqual(j.erros, []); ok('nenhum erro de pagina');

  // ataques a partir da propria pagina: nada disso pode funcionar
  const at = await ev(async () => {
    const r = {}, t = f => Promise.race([(async () => { try { return await f(); } catch { return 'bloqueado'; } })(), new Promise(q => setTimeout(() => q('sem resposta'), 4000))]);
    const poe = (tag, o) => new Promise(q => { const e = Object.assign(document.createElement(tag), o); e.onload = () => q('carregou'); e.onerror = () => q('bloqueado'); document.body.append(e); setTimeout(() => q('bloqueado'), 1500); });
    await new Promise(q => setTimeout(q, 50)); // dentro do comando do depurador a CSP nao vale para eval
    r.eval = await t(() => (0, eval)('1+1')); r.Function = await t(() => new Function('return 1')());
    await poe('script', { textContent: 'window.injetado = 1' }); r.embutido = window.injetado || 'bloqueado';
    r.remoto = await poe('script', { src: 'https://example.com/x.js' }); r.fetch = await t(async () => { await fetch('https://example.com/'); return 'saiu'; });
    r.ws = await t(() => new Promise((ok, no) => { const w = new WebSocket('wss://example.com'); w.onopen = () => ok('saiu'); w.onerror = no; }));
    r.fora = await t(async () => (await fetch('jogo://app/..%5c..%5cpackage.json')).ok ? 'leu' : 'bloqueado'); r.arquivo = await t(async () => { await fetch('file:///C:/Windows/win.ini'); return 'leu'; });
    r.janela = window.open('https://example.com') ? 'abriu' : 'bloqueado';
    r.camera = await t(async () => { await navigator.mediaDevices.getUserMedia({ audio: true }); return 'liberou'; });
    r.node = typeof require + typeof process === 'undefinedundefined' ? 'bloqueado' : 'exposto';
    const c = await desktop.definir({ modo: '<x>', fps: 1e9, teclas: { a: '../..' }, janela: { x: 'a' }, __proto__: { y: 1 } }); r.config = c.modo === 'janela' && [0, 30, 60, 120].includes(c.fps) && !JSON.stringify(c.teclas).includes('..') ? 'bloqueado' : JSON.stringify(c);
    await desktop.definir({ teclas: { KeyG: 'KeyU' } });
    for (const x of ['lixo', null, 5, {}, '[]', '{"coins":"1"}']) desktop.gravarSave(x);
    r.api = Object.keys(desktop).sort().join(); return r;
  });
  // o Playwright espera navegacoes terminarem; por isso esta vai direto pelo protocolo
  const cdp = await p.context().newCDPSession(p), cru = async x => (await cdp.send('Runtime.evaluate', { expression: x, returnByValue: true })).result.value;
  await cru("setTimeout(() => { location.href = 'https://example.com/'; }, 0); 1"); await dorme(1500);
  at.navegar = await cru("typeof G + ' ' + location.href") === 'object jogo://app/index.html' ? 'bloqueado' : 'saiu do jogo'; console.log('  ', JSON.stringify(at));
  A.equal(at.api, 'aoEncerrar,aoFoco,definir,encerrado,estado,gravarSave,importarSave,lerSave,pasta,recarregar,sair'); delete at.api;
  for (const k in at) A.equal(at[k], 'bloqueado', 'ataque passou: ' + k); 
  ok('ataques bloqueados: ' + Object.keys(at).join(', '));

  await cru('SAVE.coins = 777; setTimeout(() => window.close(), 50); 1'); A.notEqual(await Promise.race([j.fim, dorme(12000).then(() => 'travou')]), 'travou', 'o app nao encerrou'); A.equal(json(arq('saves', 'save.json')).coins, 777); ok('encerra e grava o save em arquivo'); A.ok(fs.readdirSync(arq('saves', 'copias')).length === 1); ok('copia diaria do save');
  A.equal(json(arq('config.json')).teclas.KeyG, 'KeyU');
  j = await abre(); A.deepEqual(await j.pag.evaluate(() => [SAVE.coins, DK.cfg.teclas.KeyG]), [777, 'KeyU']); await fecha(j); ok('save e configuracoes persistem (' + j.ms + ' ms)');
  for (const d of ['Local Storage', 'IndexedDB']) fs.rmSync(arq(d), { recursive: true, force: true });
  fs.writeFileSync(arq('config.json'), '{quebrado');
  j = await abre(); A.equal(await j.pag.evaluate(() => SAVE.coins), 777); A.deepEqual(j.erros, []); await fecha(j); ok('recupera o save do arquivo e tolera config corrompida');
  clearTimeout(vigia); console.log(passos.length + ' verificacoes aprovadas'); process.exit(0);
})().catch(e => { console.error('FALHOU:', e); try { console.error(fs.readFileSync(arq('logs', 'aetherion.log'), 'utf8').slice(-3000)); } catch {} process.exit(1); });
