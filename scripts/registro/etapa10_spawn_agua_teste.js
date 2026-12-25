// Etapa 10: pontos de nascimento nunca ficam sobre agua (exceto criaturas do lago), mesmo com agua nova no mapa
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    // pinta agua na floresta e na planicie e refaz os pontos de nascimento
    for (let y = 100; y <= 112; y++) for (let x = 90; x <= 125; x++) if (tileAt(x, y) === 0) hubWorld.tiles[y * hubWorld.w + x] = 4;
    genChunks(hubWorld);
    let total = 0, naAgua = 0, doLago = 0;
    for (const c of hubWorld.chunks) for (const s of c.nasc) { total++; const ag = tileAt(Math.floor(s.x / T), Math.floor(s.y / T)) === 4; if (c.bioma === 'lago') { doLago++; continue; } if (ag) naAgua++; }
    return { total, naAgua, doLago };
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.total > 0 && r.naAgua === 0 && r.doLago > 0 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
