// Teste: arte enviada da picareta (18x11) entra na mao do Kael ao equipar com Y. Uso: node scripts/registro/etapa9_picareta_arte_teste.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const html = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto(html); await p.waitForTimeout(900); await p.evaluate(() => startGame()); await p.waitForTimeout(400);
  await p.evaluate(() => { SAVE.pick = { dur: 30 }; SAVE.toolSel = null; });
  const antes = await p.evaluate(() => !!SP.w_picareta);
  await p.keyboard.press('y'); await p.waitForTimeout(200);
  const r = await p.evaluate(() => ({ sel: SAVE.toolSel, w: SP.w_picareta && SP.w_picareta.width, h: SP.w_picareta && SP.w_picareta.height }));
  // captura ampliada da area do Kael
  const pos = await p.evaluate(() => { const s = G.cam || {}; return { x: P.x, y: P.y } });
  await b.close();
  const out = { spriteCarregado: antes || r.w === 18, equipada: r.sel === 'picareta', tamanho: [r.w, r.h], erros: erros.length ? erros : 'nenhum' };
  console.log(JSON.stringify(out));
  process.exit(out.equipada && r.w === 18 && r.h === 11 && erros.length === 0 ? 0 : 1);
})();
