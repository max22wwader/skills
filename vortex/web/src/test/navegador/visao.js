// O descarte do que a rocha esconde nao pode mudar um pixel. Uso: node visao.js pagina.html semente [segundos] [dimensao]
const { chromium } = require('playwright'); const [page, seed = '42', secs = '60', dim = '0'] = process.argv.slice(2); const wait = ms => new Promise(r => setTimeout(r, ms));
let k = +seed * 7919 >>> 0; const rnd = n => { k = Math.imul(k ^ k >>> 15, 2246822519) + 1 >>> 0; return (k >>> 8) % n; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 720, height: 420 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('vortex.cfg', JSON.stringify({ vol: 0, nit: 0, q: 1, r: 6 })));
  await p.goto('file://' + require('path').resolve(page)); await p.waitForFunction(() => window.VORTEX, null, { timeout: 60000 });
  await p.click('#abreNovo'); await p.fill('#semente', seed); await p.selectOption('#modo', 'criar'); await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 60000 });
  await p.evaluate(d => { VORTEX.V.fly(true); VORTEX.say('/modo 3'); if (d !== '0') VORTEX.say('/dimensao'); }, dim);
  const end = Date.now() + secs * 1000;
  let n = 0, bad = 0, w = 0, v = 0, w2 = 0, v2 = 0, dark = 0, deep = 0, noise = 0;
  await wait(5000);
  while (Date.now() < end) {
    // do fundo ao alto, e horas diferentes: o sol muda de lado
    // sempre no centro de uma celula aberta: caverna, agua, casa ou ceu; em cada seis, uma dentro da rocha
    const at = await p.evaluate(([l, rock]) => { const o = VORTEX.info().pos; for (const [a, y, c] of l) { const x = Math.floor(o[0]) + a, z = Math.floor(o[2]) + c, k = VORTEX.V.blockList()[VORTEX.V.blockId(VORTEX.V.get(x, y, z))].split('|')[3]; if ((k === 'CUBE') === rock) return [x + .5, y - 1.1, z + .5]; } return null; }, [[...Array(400)].map(() => [rnd(90) - 45, rnd(3) ? 8 + rnd(62) : 60 + rnd(40), rnd(90) - 45]), n % 18 === 15]);
    if (!at) continue;
    await p.evaluate(([[x, y, z], h]) => { VORTEX.say('/hora ' + h); VORTEX.say(`/tp ${x} ${y} ${z}`); }, [at, [1000, 6000, 11000, 18000][rnd(4)]]);
    await wait(1200);
    for (let i = 0; i < 3; i++) {
      await p.evaluate(([a, c]) => VORTEX.look(a, c), [rnd(360), rnd(140) - 70]); await wait(250);
      const r = await p.evaluate(() => ({ ...VORTEX.same(), pos: VORTEX.frame().slice(0, 3).map(v => +v.toFixed(1)), look: VORTEX.look() }));
      n++; w += r.sem[0]; v += r.com[0]; w2 += r.sem[1]; v2 += r.com[1];
      if (r.rocha) deep++;
      if (r.ruido) noise++;
      if (r.claros < 5000) dark++;
      if (r.diferentes) { bad++; if (bad < 6) console.log('DIFERE', JSON.stringify(r)); }
    }
  }
  const err = await p.evaluate(() => VORTEX.gl.getError());
  console.log(JSON.stringify({ semente: seed, dimensao: dim, quadros: n, diferentes: bad, escuros: dark, naRocha: deep, comRuido: noise, secoes: [Math.round(w / n), Math.round(v / n)], sombra: [Math.round(w2 / n), Math.round(v2 / n)], erro: err, excecoes: errs.length }), errs[0] || '');
  await b.close(); process.exit(bad || err || errs.length ? 1 : 0);
})().catch(e => { console.log(e.message.slice(0, 500)); process.exit(1); });
