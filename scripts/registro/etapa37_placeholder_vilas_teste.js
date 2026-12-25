// Etapa 37: placeholder estruturado por vila no mundo aberto (sem fachada de casa, sem arte nova).
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => {
    const w = hubWorld;
    const vilas = (w.villages || []).length;
    let erro = null;
    try { ctx.save(); drawVilaPlaceholder(); ctx.restore(); } catch (e) { erro = String(e); }
    return { vilas, erro, fnExiste: typeof drawVilaPlaceholder === 'function' };
  });
  const ok = out.fnExiste && out.vilas === 3 && !out.erro && errs.length === 0;
  console.log(JSON.stringify({ ...out, erros: errs.length ? errs : 'nenhum' }));
  await b.close(); process.exit(ok ? 0 : 1);
})();
