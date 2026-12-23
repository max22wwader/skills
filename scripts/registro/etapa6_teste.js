// Teste da Etapa 6: ferramentas de fazenda, plantio, rega, crescimento, colheita e cercas/curral.
// Uso: node scripts/registro/etapa6_teste.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html'));
  await p.waitForTimeout(900);
  await p.evaluate(() => startGame());
  await p.waitForTimeout(500);
  const out = {};
  const aoLote = (i) => p.evaluate((i) => { const [x, y] = FARM_PLOTS[i]; P.x = x * T + 8 + 2; P.y = y * T + 8; }, i);
  await p.evaluate(() => { SAVE.tools = { enxada: { dur: 30 }, regador: { dur: 30 }, foice: { dur: 30 } }; SAVE.sementes = { trigo: 2 }; SAVE.mats.madeira = 10; SAVE.coins = 100; SAVE.toolSel = null; SAVE.farm = {}; });
  await aoLote(0);
  // 1) sem ferramenta: precisa arar primeiro
  await p.keyboard.press('e'); await p.waitForTimeout(120);
  out.semArarPlantar = await p.evaluate(() => SAVE.farm['140,110'] ? SAVE.farm['140,110'].st : 0);
  // 2) enxada: ara o lote
  await p.keyboard.press('u'); await p.waitForTimeout(120);
  out.enxadaEquipada = await p.evaluate(() => SAVE.toolSel);
  await p.keyboard.press('e'); await p.waitForTimeout(120);
  out.arado = await p.evaluate(() => ({ dur: SAVE.tools.enxada.dur, arado: SAVE.farm['140,110'].arado }));
  // 3) guarda enxada e planta
  await p.keyboard.press('u'); await p.waitForTimeout(120);
  await p.keyboard.press('e'); await p.waitForTimeout(120);
  out.plantado = await p.evaluate(() => ({ st: SAVE.farm['140,110'].st, crop: SAVE.farm['140,110'].crop, sementes: SAVE.sementes.trigo }));
  // 4) sem agua nao cresce
  await p.evaluate(() => farmUpdate(30));
  out.semAguaNaoCresce = await p.evaluate(() => SAVE.farm['140,110'].st);
  // 5) regador: rega e cresce
  await p.keyboard.press('o'); await p.waitForTimeout(120);
  await p.keyboard.press('e'); await p.waitForTimeout(120);
  out.regado = await p.evaluate(() => ({ agua: SAVE.farm['140,110'].agua, dur: SAVE.tools.regador.dur }));
  await p.keyboard.press('o'); await p.waitForTimeout(120);
  await p.evaluate(() => { for (let i = 0; i < 40; i++) { SAVE.farm['140,110'].agua = Math.max(SAVE.farm['140,110'].agua, 60); farmUpdate(1); } });
  out.cresceuComAgua = await p.evaluate(() => SAVE.farm['140,110'].st);
  // 6) madura: foice colhe
  await p.evaluate(() => { SAVE.farm['140,110'].st = 5; });
  await p.keyboard.press('h'); await p.waitForTimeout(120);
  await p.keyboard.press('e'); await p.waitForTimeout(120);
  out.colheita = await p.evaluate(() => ({ colheita: SAVE.colheita.trigo, st: SAVE.farm['140,110'].st, sementes: SAVE.sementes.trigo, foice: SAVE.tools.foice.dur }));
  // 7) cercas e curral: anel 4x4 ao redor de (150,100)
  await p.keyboard.press('h'); await p.waitForTimeout(120);
  await p.evaluate(() => { SAVE.mats.madeira = 30; });
  const r = await p.evaluate(() => {
    const ring = []; for (let x = 150; x <= 153; x++) { ring.push([x, 100], [x, 103]); } for (let y = 101; y <= 102; y++) { ring.push([150, y], [153, y]); }
    const res = ring.map(([x, y]) => buildFence(x, y));
    return { res: [...new Set(res)], n: (SAVE.cercas || []).length, madeira: SAVE.mats.madeira, area: penArea(151, 101) };
  });
  out.curral = r;
  // 8) cerca bloqueia o jogador
  const bloq = await p.evaluate(() => { P.x = 149 * T + 8; P.y = 101 * T + 8; const ok = !blocked(154 * T + 4, 101 * T + 8, 4, 'p'); const bl = blocked(150 * T + 8, 101 * T + 8, 4, 'p'); return { cercaSolida: bl, livre: ok } });
  out.bloqueio = bloq;
  // 9) save
  out.save = await p.evaluate(() => { save(); const j = JSON.parse(localStorage.getItem(SKEY)); return { cercas: (j.cercas || []).length, farm: !!j.farm } });
  out.erros = erros.length ? erros : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
