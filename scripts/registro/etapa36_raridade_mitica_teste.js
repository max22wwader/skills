// Etapa 36: sexto tier de raridade exibe MITICA; Coracao de Nyxalia (rar 5) segue com peso 0 no sorteio.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => ({
    nome5: RARN[5], nomes: RARN.length, pesoMitica: RARW[5],
    coracao: WD_.coracao.rar,
    sorteado: (() => { let n = 0; for (let i = 0; i < 2000; i++) if (rollWeapon() === 'coracao') n++; return n; })()
  }));
  const ok = out.nome5 === 'MITICA' && out.pesoMitica === 0 && out.coracao === 5 && out.sorteado === 0 && errs.length === 0;
  console.log(JSON.stringify({ ...out, erros: errs.length ? errs : 'nenhum' }));
  await b.close(); process.exit(ok ? 0 : 1);
})();
