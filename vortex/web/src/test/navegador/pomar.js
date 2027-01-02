// Fotografa cada especie de fruta em arvore gerada no mundo. Uso: node pomar.js pagina.html semente pasta
const { chromium } = require('playwright'); const [page, seed, out] = process.argv.slice(2); const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  p.on('pageerror', e => console.log('EXC', e.message, (e.stack||'').slice(0,300)));
  await p.addInitScript(() => localStorage.setItem('vortex.cfg', JSON.stringify({ sens: 11, vol: 0, nit: 0, q: 1, r: 7 })));
  await p.goto('file://' + page); await p.waitForFunction(() => window.VORTEX, null, { timeout: 60000 });
  await p.click('#abreNovo'); await p.fill('#semente', seed); await p.selectOption('#modo', 'criar'); await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 60000 });
  await p.evaluate(() => VORTEX.V.fly(true)); await p.evaluate(() => VORTEX.say('/hora dia')); 
  const seen = {}, t0 = Date.now(); let n = 0;
  const home = await p.evaluate(() => VORTEX.info().pos);
  for (let i = 0; Date.now() - t0 < 80000 && i < 9; i++) {
    await wait(3500);
    const f = await p.evaluate(() => { const o = VORTEX.info().pos.map(Math.floor), l = {}; for (let x = -80; x <= 80; x++) for (let z = -80; z <= 80; z++) for (let y = 50; y < 130; y++) { const s = VORTEX.V.get(o[0] + x, y, o[2] + z); if (!s) continue; const k = VORTEX.at(o[0] + x, y, o[2] + z); if (k.startsWith('fruto_')) (l[k] ??= []).push([o[0] + x, y, o[2] + z, s >> 10 & 63]); } return l; });
    for (const [k, l] of Object.entries(f)) {
      if (seen[k]) continue; seen[k] = l.length; const [x, y, z] = l[Math.floor(l.length / 2)];
      // procura lado livre
      const d = await p.evaluate(([x, y, z]) => { for (const r of [4, 3, 5, 2]) for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [-1, -1]]) { let ok = true; for (let i = 1; i <= r; i++) for (const h of [0, -1, -2]) if (VORTEX.V.get(x + a * i, y + h, z + b * i)) ok = false; if (ok) return [a * r, b * r]; } return null; }, [x, y, z]);
      if (!d) { delete seen[k]; continue; }
      await p.evaluate(([x, y, z]) => VORTEX.say(`/tp ${x} ${y} ${z}`), [x + d[0] + .5, y - 1.4, z + d[1] + .5]); await wait(1500);
      await p.evaluate(([dx, dz]) => VORTEX.look(Math.atan2(dx, -dz) * 180 / Math.PI, -8), d); await wait(900);
      await p.screenshot({ path: `${out}/${seed}_${k}.png` }); n++;
    }
    const a = i * 2.4, r = 260 * (i + 1); await p.evaluate(([x, z]) => VORTEX.say(`/tp ${x} 120 ${z}`), [Math.round(home[0] + Math.cos(a) * r), Math.round(home[2] + Math.sin(a) * r)]);
  }
  console.log(seed, JSON.stringify(seen), (await p.evaluate(() => VORTEX.info().err)));
  await b.close();
})().catch(e => { console.log(e.message.slice(0, 400)); process.exit(1); });
