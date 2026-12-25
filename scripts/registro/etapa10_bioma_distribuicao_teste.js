// Etapa 10: distribuicao de biomas no mundo inteiro (11 territorios de 1/11 cada, tolerancia 0,15 pp)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const t0 = Date.now();
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ stats: hubWorld.biomeStats, target: hubWorld.biomeTarget, dim: [hubWorld.w, hubWorld.h] }));
  let ok = true;
  for (const k in r.target) { const d = Math.abs(r.stats[k] - r.target[k]); if (d > .15) ok = false; console.log(k.padEnd(10), r.stats[k], 'alvo', r.target[k]); }
  const ms = Date.now() - t0;
  console.log(JSON.stringify({ dim: r.dim, ok, pageErrors: errs.length, boot_ms: ms }));
  await b.close(); process.exit(ok && errs.length === 0 && r.dim[0] === 440 ? 0 : 1);
})();
