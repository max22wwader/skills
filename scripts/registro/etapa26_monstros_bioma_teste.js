// Etapa 26: no jogo rodando, toda criatura selvagem carregada esta no proprio bioma; as do lago na agua, as demais fora dela.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => {
    const w = hubWorld, bad = [], porBioma = {}, tipos = new Set();
    for (const c of w.chunks.filter(q => q.cx % 4 === 2 && q.cy % 4 === 2)) {
      P.x = (c.cx * CHUNK + 8) * T; P.y = (c.cy * CHUNK + 8) * T; mundoAtualiza(0);
      for (const e of ents.en) {
        if (!e.wild) continue;
        const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T), nome = BIOMAS[w.biome[ty * w.w + tx]], agua = tileAt(tx, ty) === 4;
        const esperado = e.type === 'cervo' ? 'floresta' : Object.keys(MB_BIO).find(k => MB_BIO[k].includes(e.type));
        porBioma[nome] = (porBioma[nome] || 0) + 1; tipos.add(e.type);
        if (nome !== esperado || (esperado === 'lago') !== agua) bad.push({ k: e.type, nome, esperado, agua });
      }
    }
    return { porBioma, tipos: tipos.size, ruins: bad.length, exemplos: bad.slice(0, 5) };
  });
  out.erros = errs.length ? errs : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  const ok = out.tipos > 50 && Object.keys(out.porBioma).length === 11 && out.ruins === 0 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
