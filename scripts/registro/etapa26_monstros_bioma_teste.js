// Etapa 26: monstros do mundo aberto nascem so no bioma da sua zona (w.biome), fora da agua (os do lago nascem na agua).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const HTML = fs.readFileSync(path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html'), 'utf8');
const NEW_W_SRC = HTML.match(/const NEW_W=(\[[\s\S]*?\]);\n/)[1];
const SPAWN_BIOME_SRC = HTML.match(/const SPAWN_BIOME=(\{[^}]*\}),candB/)[1];
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(([NEW_W_SRC, SPAWN_BIOME_SRC]) => {
    const NEW_W = eval(NEW_W_SRC);
    const SPAWN_BIOME = eval('(' + SPAWN_BIOME_SRC + ')');
    const zonasSemMapa = [...new Set(NEW_W.map(q => q[1]))].filter(z => !SPAWN_BIOME[z]);
    ents.en = ents.en.filter(e => !e.wild);
    spawnOpen();
    const wild = ents.en.filter(e => e.wild);
    const zonaDe = tp => (NEW_W.find(q => q[0] === tp) || [])[1];
    const biomaDe = tp => Object.keys(MB_BIO).find(b => MB_BIO[b].includes(tp)) || SPAWN_BIOME[zonaDe(tp)];
    const bad = [], porBioma = {};
    for (const e of wild) {
      const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T);
      const bnome = BIOMAS[WD.biome[ty * WD.w + tx]];
      const esperado = biomaDe(e.type);
      const agua = tileAt(tx, ty) === 4;
      const ok = bnome === esperado && (esperado === 'lago' ? agua : !agua);
      porBioma[bnome] = (porBioma[bnome] || 0) + 1;
      if (!ok) bad.push({ k: e.type, bnome, esperado, agua });
    }
    return { total: wild.length, porBioma, ruins: bad.length, exemplos: bad.slice(0, 5), zonasSemMapa };
  }, [NEW_W_SRC, SPAWN_BIOME_SRC]);
  out.erros = errs.length ? errs : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  const ok = out.total > 0 && out.ruins === 0 && out.zonasSemMapa.length === 0 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
