// Entradas ao acaso, com semente, por algum tempo: procura excecao, erro do WebGL, estado invalido e quadro parado.
// Uso: node macaco.js pagina.html [semente] [segundos] [explorar|criar]
const { chromium } = require('playwright');
const [page, seed = '1', secs = '60', mode = 'explorar'] = process.argv.slice(2);
let r = +seed * 2654435761 >>> 0;
const rnd = n => { r = Math.imul(r ^ r >>> 15, 2246822519) + 1 >>> 0; return (r >>> 8) % n; }, pick = l => l[rnd(l.length)], wait = ms => new Promise(f => setTimeout(f, ms));
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), bad = [], log = [];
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
  let steps = 0, stuck = 0, frame = 0;
  while (Date.now() < end) {
    const k = rnd(20);
    if (k < 8) { const q = pick(keys); log.push(q); if (rnd(3)) await p.keyboard.press(q, { delay: rnd(90) }); else if (down.has(q)) { down.delete(q); await p.keyboard.up(q); } else if (q !== 'Tab') { down.add(q); await p.keyboard.down(q); } }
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
  // ainda responde: fecha tudo e anda
  await p.setViewportSize({ width: 960, height: 540 });
  const alive = await p.evaluate(() => new Promise(f => { let n = 0; const g = () => ++n > 5 ? f(true) : requestAnimationFrame(g); requestAnimationFrame(g); setTimeout(() => f(false), 8000); }));
  if (!alive) fail('a pagina parou de desenhar');
  await p.evaluate(() => VORTEX.save && VORTEX.save());
  console.log(JSON.stringify({ semente: seed, modo: mode, passos: steps, erros: bad.length }));
  for (const m of bad) console.log(m);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error('queda do teste: ' + e.message.slice(0, 600)); process.exit(1); });
