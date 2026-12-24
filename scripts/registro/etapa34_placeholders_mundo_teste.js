// Etapa 34: placeholders do mundo aberto. Entrada da mina e animais sem sprite viram contorno + rotulo; sem erro de renderizacao.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => {
    G.scene = 'play';
    const d = hubWorld.doors.find(q => q.to === 'mina');
    P.x = d.x; P.y = d.y + 20;
    const a = { sp: 'galinha', x: P.x + 30, y: P.y, adulto: true, pronto: false, fome: 50 };
    animalsList().push(a);
    let erro = null;
    try { drawWorld(); drawWorld(); } catch (e) { erro = String(e); }
    const temMina = typeof drawMinaPlaceholder === 'function';
    animalsList().pop();
    return { temMina, mina: !!d, erro };
  });
  const ok = out.temMina && out.mina && !out.erro && errs.length === 0;
  console.log(JSON.stringify({ ...out, erros: errs.length ? errs : 'nenhum' }));
  await b.close(); process.exit(ok ? 0 : 1);
})();
