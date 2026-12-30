// Etapa 35: bau de recompensa do andar (sala de chefe) e bau comum tem 25% de arma (LOOT.bau); bau de tesouro (sala separada) mantem garantia.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => {
    const N = 600;
    const medir = (fn) => {
      const orig = drop; let wpn = 0;
      drop = (x, y, k, m) => { if (k === 'wpn') wpn++; return orig(x, y, k, m) };
      try { for (let i = 0; i < N; i++) { ents.dr.length = 0; ents.ch = [fn()]; updChests(0); } } finally { drop = orig; }
      return wpn / N;
    };
    const P0 = { x: P.x, y: P.y };
    const chefe = medir(() => ({ x: P0.x, y: P0.y, open: false, rare: true, andar: true }));
    const comum = medir(() => ({ x: P0.x, y: P0.y, open: false, rare: false }));
    const tesouro = medir(() => ({ x: P0.x, y: P0.y, open: false, rare: true }));
    return { chefe, comum, tesouro };
  });
  const ok = Math.abs(out.chefe - .25) < .07 && Math.abs(out.comum - .25) < .07 && out.tesouro > 0.99 && errs.length === 0;
  console.log(JSON.stringify({ ...out, erros: errs.length ? errs : 'nenhum' }));
  await b.close(); process.exit(ok ? 0 : 1);
})();
