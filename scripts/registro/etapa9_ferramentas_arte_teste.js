// Teste: arte enviada de enxada (U), regador (O) e foice (H) entra na mao do Kael, 18x11, e so uma ferramenta por vez.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const html = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto(html); await p.waitForTimeout(900); await p.evaluate(() => startGame()); await p.waitForTimeout(400);
  await p.evaluate(() => { SAVE.tools = { enxada: { dur: 30 }, regador: { dur: 30 }, foice: { dur: 30 } }; SAVE.pick = { dur: 30 }; SAVE.toolSel = null; });
  await p.waitForTimeout(300);
  const res = {};
  for (const [tool, key] of [['enxada', 'u'], ['regador', 'o'], ['foice', 'h']]) {
    await p.keyboard.press(key); await p.waitForTimeout(150);
    res[tool] = await p.evaluate(t => ({ sel: SAVE.toolSel === t, sprite: !!SP['w_' + t], w: SP['w_' + t] && SP['w_' + t].width, h: SP['w_' + t] && SP['w_' + t].height }), tool);
    await p.keyboard.press(key); await p.waitForTimeout(100); // guarda de novo
  }
  await b.close();
  const ok = Object.values(res).every(r => r.sel && r.sprite && r.w === 18 && r.h === 11) && erros.length === 0;
  console.log(JSON.stringify({ res, erros: erros.length ? erros : 'nenhum' }));
  process.exit(ok ? 0 : 1);
})();
