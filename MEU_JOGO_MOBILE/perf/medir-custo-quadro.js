const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8770/index.html';
const OUT = process.env.OUT || 'cost.json';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1344, height: 756 }, deviceScaleFactor: 1 });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => startGame());
  await page.waitForTimeout(1500);
  await page.evaluate(() => startRun(0));
  await page.waitForFunction(() => G.world === 'dungeon' && !G.fade, null, { timeout: 30000 });
  await page.waitForTimeout(1000);
  // Mede o custo real de loop(): sem agendamento de rAF, força o término do desenho.
  const cost = (n) => page.evaluate((n) => {
    const realRaf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    const t = [];
    let now = performance.now();
    for (let i = 0; i < n; i++) {
      now += 1000 / 60;
      const a = performance.now();
      loop(now);
      ctx.getImageData(0, 0, 1, 1);
      t.push(performance.now() - a);
    }
    window.requestAnimationFrame = realRaf;
    const s = t.slice(5).sort((x, y) => x - y), m = s.reduce((x, y) => x + y, 0) / s.length;
    return { quadros: s.length, custoMedioMs: +m.toFixed(2), custoP95Ms: +s[Math.floor(s.length * 0.95)].toFixed(2), custoMaxMs: +s[s.length - 1].toFixed(2), fpsPotencialMedio: +(1000 / m).toFixed(1) };
  }, n);
  const setEn = (n) => page.evaluate((n) => {
    ents.en.length = 0; P.hp = 1e9;
    const types = SPT[1].map(x => x[0]);
    for (let i = 0; i < n; i++) { const a = (i / Math.max(n,1)) * Math.PI * 2, r = 90 + (i % 4) * 25; ents.en.push(mkEnemy(types[i % types.length], P.x + Math.cos(a) * r, P.y + Math.sin(a) * r)); }
  }, n);
  const res = {};
  await setEn(0); res.masmorra_vazia = await cost(240);
  await setEn(25); res.combate_25 = await cost(240); res.combate_25.vivos = await page.evaluate(() => ents.en.length);
  await setEn(60); res.combate_60 = await cost(240); res.combate_60.vivos = await page.evaluate(() => ents.en.length);
  await setEn(60); await page.evaluate(() => { for (let i = 0; i < 400; i++) ents.pa.push({ x: P.x + rr(-120,120), y: P.y + rr(-120,120), vx: rr(-40,40), vy: rr(-40,40), life: 3, max: 3, col: '#ff8a3a', sz: 2, grav: 0 }); });
  res.combate_60_mais_400_particulas = await cost(240);
  res.erros_js = errs.length;
  console.log(JSON.stringify(res, null, 1));
  require('fs').writeFileSync(OUT, JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error('FALHA:', e.message); process.exit(1); });
