// Etapa 10: criaturas selvagens do mundo aberto nao nascem sobre agua (exceto sanguessuga)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    // pinta agua sobre as areas de spawn (zona 1: x 50..72, y 12..30) para forcar o caso
    for (let y = 12; y <= 30; y++) for (let x = 50; x <= 72; x++) if (hubZone(x, y) === 1 && tileAt(x, y) === 0) hubWorld.tiles[y * hubWorld.w + x] = 4;
    let total = 0, naAgua = 0, sang = 0;
    for (let k = 0; k < 20; k++) {
      G.world = 'hub'; WD = hubWorld; D = null; RM = null;
      WD.id = 'open';            // ativa o spawn do mundo aberto
      resetEnts();
      for (const e of ents.en) {
        total++;
        if (e.type === 'sanguessuga' || e.tp === 'sanguessuga' || e.k === 'sanguessuga') { sang++; continue; }
        if (tileAt(Math.floor(e.x / T), Math.floor(e.y / T)) === 4) naAgua++;
      }
    }
    WD.id = 'hub';
    return { total, naAgua, sang };
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.total > 0 && r.naAgua === 0 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
