// Entradas ao acaso, com semente, por algum tempo: procura excecao, erro do WebGL, estado invalido e quadro parado.
// Uso: node macaco.js pagina.html [semente] [segundos] [explorar|criar] [toque]
const { chromium, devices } = require('playwright');
const [page, seed = '1', secs = '60', mode = 'explorar', finger] = process.argv.slice(2);
let r = +seed * 2654435761 >>> 0;
const rnd = n => { r = Math.imul(r ^ r >>> 15, 2246822519) + 1 >>> 0; return (r >>> 8) % n; }, pick = l => l[rnd(l.length)], wait = ms => new Promise(f => setTimeout(f, ms));
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext(finger ? { ...devices['Pixel 7 landscape'] } : { viewport: { width: 960, height: 540 } })).newPage(), bad = [], log = [];
  const fail = m => { if (bad.length < 12) bad.push(m + '\n   antes: ' + log.slice(-8).join(' > ')); };
  p.on('pageerror', e => fail('excecao: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ').slice(0, 400)));
  p.on('console', m => { if (m.type() === 'error') fail('console: ' + m.text().slice(0, 300)); });
  p.on('dialog', d => d.dismiss());
  await p.addInitScript(() => localStorage.setItem('vortex.cfg', JSON.stringify({ sens: 11, vol: 0, nit: 0, q: 0, r: 4 })));
  await p.goto('file://' + require('path').resolve(page));
  await p.waitForFunction(() => window.VORTEX, null, { timeout: 60000 });
  await p.click('#abreNovo'); await p.fill('#semente', seed); await p.selectOption('#modo', mode); await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 60000 });
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyE', 'KeyM', 'KeyJ', 'KeyC', 'KeyQ', 'KeyF', 'KeyR', 'KeyV', 'KeyB', 'KeyN', 'KeyP', 'KeyT', 'Tab', 'Escape', 'Enter', 'F1', 'F3', 'F5', 'Backspace', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'Digit' + i)].filter(k => k !== 'F5');
  const down = new Set(), end = Date.now() + secs * 1000;
  let steps = 0;
  // dedos: cada um com seu numero; o navegador recebe sempre a lista dos que estao na tela
  const cdp = finger && await p.context().newCDPSession(p), on = new Map(), size = { w: 863, h: 360 };
  const touch = async type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [...on.values()] });
  const lift = async cancel => { on.clear(); await touch(cancel ? 'touchCancel' : 'touchEnd'); };
  const VISIBLE = `[...document.querySelectorAll('button,select,.vaga')].filter(e => e.checkVisibility() && !/apaga|sair|exclu|baixa|import|menu/i.test(e.id + e.textContent)).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.textContent.slice(0, 14), r.x + r.width / 2, r.y + r.height / 2]; }).filter(q => q[1] > 0 && q[2] > 0 && q[1] < innerWidth && q[2] < innerHeight)`;
  const byHand = async () => {
    const k = rnd(20);
    if (k < 7) {
      const l = await p.evaluate(VISIBLE); if (!l.length) return; const [n, x, y] = pick(l); log.push('dedo em ' + n);
      if (on.size) await lift(); on.set(0, { x, y, id: 0 }); await touch('touchStart'); await wait(rnd(3) ? 20 : 400); await lift(!rnd(8));
    } else if (k < 11 && on.size < 3) { const id = [0, 1, 2].find(i => !on.has(i)), x = rnd(size.w), y = rnd(size.h); on.set(id, { x, y, id }); log.push(`dedo ${id} desce ${x},${y}`); await touch('touchStart'); }
    else if (k < 15 && on.size) { const f = pick([...on.values()]); f.x = Math.max(0, Math.min(size.w - 1, f.x + rnd(240) - 120)); f.y = Math.max(0, Math.min(size.h - 1, f.y + rnd(240) - 120)); log.push(`dedo ${f.id} vai ${f.x},${f.y}`); await touch('touchMove'); }
    else if (k < 17) { log.push('solta tudo'); if (on.size) await lift(!rnd(4)); }
    else if (k === 17) { const w = pick([[863, 360], [360, 640], [568, 320], [412, 840]]); log.push('gira ' + w); [size.w, size.h] = w; await p.setViewportSize({ width: w[0], height: w[1] }); }
    else if (k === 18) { log.push('foco'); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); }
    else { log.push('volta'); if (on.size) await lift(); await p.evaluate(() => { for (const q of ['fechaDiario', 'mapaFecha', 'roupaPronto', 'fecha', 'fechaConfig', 'falaSai', 'volta', 'renasce']) { const e = document.getElementById(q); if (e && e.checkVisibility()) { e.click(); break; } } }); }
  };
  // um toque ao acaso pode acertar Sair: isso e certo, e continuar o mundo tambem se testa. Aviso de queda nao e
  const back = async () => {
    if (await p.evaluate(() => VORTEX.info().open)) return;
    await wait(500);
    const why = await p.evaluate(() => document.getElementById('falha').textContent); if (why) fail('o mundo caiu: ' + why);
    log.push('saiu e continua'); if (on.size) await lift();
    await p.evaluate(() => { document.querySelector('.folha:not(#inicio) [data-vai="inicio"]')?.click(); document.getElementById('joga').click(); });
    await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 60000 });
  };
  while (Date.now() < end) {
    await back();
    const k = finger ? (await byHand(), 99) : rnd(20);
    if (k === 99); else if (k < 8) { const q = pick(keys); log.push(q); if (rnd(3)) await p.keyboard.press(q, { delay: rnd(90) }); else if (down.has(q)) { down.delete(q); await p.keyboard.up(q); } else if (q !== 'Tab') { down.add(q); await p.keyboard.down(q); } }
    else if (k < 13) { const x = rnd(960), y = rnd(540), o = { button: rnd(3) ? 'left' : 'right', delay: rnd(300) }; log.push(`clique ${x},${y} ${o.button}`); await p.mouse.click(x, y, o); }
    else if (k < 15) { log.push('arrasta'); await p.mouse.move(rnd(960), rnd(540)); await p.mouse.down(); await p.mouse.move(rnd(960), rnd(540), { steps: 3 }); await p.mouse.up(); }
    else if (k < 16) { log.push('roda'); await p.mouse.wheel(0, rnd(400) - 200); }
    else if (k < 18) {
      // um botao visivel qualquer
      const t = await p.evaluate(n => { const l = [...document.querySelectorAll('button,select,input[type=range],input[type=checkbox]')].filter(e => e.offsetParent && !/apaga|sair|exclu|baixa|import|menu/i.test(e.id + e.textContent)); if (!l.length) return null; const e = l[n % l.length]; if (e.type === 'range') { e.value = +e.min + (n % 7) / 6 * (e.max - e.min); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } else e.click(); return e.id || e.textContent.slice(0, 20); }, rnd(1 << 20));
      log.push('botao ' + t);
    } else if (k === 18) { const w = pick([[960, 540], [390, 780], [740, 360], [1280, 720]]); log.push('tela ' + w); await p.setViewportSize({ width: w[0], height: w[1] }); }
    else { log.push('foco'); await p.evaluate(() => { window.dispatchEvent(new Event('blur')); document.exitPointerLock?.(); }); }
    if (++steps % 6 === 0) {
      const i = await p.evaluate(() => { const i = VORTEX.info(); return { pos: i.pos, err: i.err, hp: i.life, open: i.open, fatal: document.querySelector('#fatal:not(.oculto)')?.textContent, cam: VORTEX.frame().slice(0, 13) }; });
      if (i.err) fail('erro do WebGL ' + i.err);
      if (i.fatal) { fail('tela fatal: ' + i.fatal); break; }
      if (i.pos && i.pos.slice(0, 5).some(v => !Number.isFinite(v))) fail('posicao invalida ' + i.pos);
      if (i.cam.some(v => !Number.isFinite(v))) fail('camera invalida ' + i.cam);
    }
    await wait(20);
  }
  for (const q of down) await p.keyboard.up(q);
  await back();
  if (finger) {
    // sem dedo na tela nada pode ficar apertado nem o personagem seguir andando
    if (on.size) await lift();
    for (let i = 0; i < 8; i++) { await p.evaluate(() => { for (const q of ['fechaDiario', 'mapaFecha', 'roupaPronto', 'fecha', 'fechaConfig', 'falaSai', 'volta', 'renasce']) { const e = document.getElementById(q); if (e && e.checkVisibility()) { e.click(); break; } } }); await wait(250); }
    await wait(1500);
    // o ultimo toque pode ter sido Sair, e o mundo fecha so depois de gravar; queda de verdade o back acusa
    await back(); await wait(300);
    const held = await p.evaluate(() => [...document.querySelectorAll('#toque .ligado')].map(e => e.id).concat(document.getElementById('manche').classList.contains('oculto') ? [] : ['manche'])), a = await p.evaluate(() => VORTEX.info().pos.slice(0, 3));
    await wait(1000); const c = await p.evaluate(() => VORTEX.info().pos.slice(0, 3));
    if (held.length) fail('preso sem dedo: ' + held);
    if (Math.hypot(a[0] - c[0], a[2] - c[2]) > .6) fail('anda sozinho: ' + a + ' -> ' + c);
    // e os dedos continuam mandando: o direcional aparece e a vista gira
    await p.setViewportSize({ width: 863, height: 360 }); await wait(300);
    const alive = () => p.evaluate(() => VORTEX.info().life > 0 && document.getElementById('morte').classList.contains('oculto'));
    // tombar no meio da conferencia abre a tela de derrota: ai os dedos nao mandam mesmo
    const deaf = async m => { await wait(300); if (await alive()) fail(m); else log.push('tombou na conferencia'), console.log('tombou na conferencia: ' + m); };
    if (await alive() && await p.evaluate(() => VORTEX.info().screen === null)) {
      const yaw = () => p.evaluate(() => VORTEX.info().pos[3]), y0 = await yaw();
      on.set(0, { x: 250, y: 220, id: 0 }); await touch('touchStart'); on.get(0).y = 170; await touch('touchMove'); await wait(300);
      if (await p.evaluate(() => document.getElementById('manche').classList.contains('oculto'))) await deaf('direcional nao responde');
      await lift(); await wait(100); on.set(0, { x: 480, y: 130, id: 0 }); await touch('touchStart'); on.get(0).x = 580; await touch('touchMove'); await wait(300); await lift(); await wait(300);
      if (Math.abs(await yaw() - y0) < 1) await deaf('a vista nao gira');
    } else log.push('sem conferir os dedos');
  }
  // ainda responde: fecha tudo e anda
  await p.setViewportSize({ width: 960, height: 540 });
  const alive = await p.evaluate(() => new Promise(f => { let n = 0; const g = () => ++n > 5 ? f(true) : requestAnimationFrame(g); requestAnimationFrame(g); setTimeout(() => f(false), 8000); }));
  if (!alive) fail('a pagina parou de desenhar');
  await p.evaluate(() => VORTEX.save && VORTEX.save());
  console.log(JSON.stringify({ semente: seed, modo: mode, toque: !!finger, passos: steps, erros: bad.length }));
  for (const m of bad) console.log(m);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error('queda do teste: ' + e.message.slice(0, 600)); process.exit(1); });
