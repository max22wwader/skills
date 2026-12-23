// Etapa 27: o piso do mundo aberto segue w.biome. Biomas com sprite existente (montanha, tundra, vulcanica) usam o piso proprio; os demais mantem hubFloor.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(800);
  const out = await pg.evaluate(() => {
    const r = { ok: {} };
    const w = WD;
    r.ok.mundoAberto = w.id === 'open' && w.w === 440 && w.h === 270;
    r.ok.biomeArray = w.biome instanceof Uint8Array && w.biome.length === w.w * w.h;
    r.ok.vtCarregado = ['floor_gelo', 'floor_masmorra', 'floor_4'].every(k => Array.isArray(VT[k]) && VT[k].length > 0);
    const achar = nome => {
      const bi = BIOMAS.indexOf(nome);
      for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
        const i = y * w.w + x;
        if (w.biome[i] === bi && w.tiles[i] === 0 && !w.path[i] && !hubCobble(x, y)) return { x, y };
      }
      return null;
    };
    const pisoDe = { tundra: 'floor_gelo', montanha: 'floor_masmorra', vulcanica: 'floor_4' };
    r.biomas = {};
    for (const nome of Object.keys(pisoDe)) {
      const p = achar(nome);
      if (!p) { r.biomas[nome] = 'sem tile'; continue; }
      const img = openBiomeFloor(BIOMAS.indexOf(nome), w, p.x, p.y);
      r.biomas[nome] = VT[pisoDe[nome]].includes(img) ? 'ok' : 'errado';
    }
    // render real: camera sobre um tile de tundra; conta quantos tiles desenhados usam o piso de gelo
    const contaDesenho = (nome, piso) => {
      const p = achar(nome); if (!p) return -1;
      camX = p.x * T - W / 2; camY = p.y * T - H / 2;
      const alvo = new Set(VT[piso]); let n = 0;
      const orig = ctx.drawImage;
      ctx.drawImage = function (img, ...a) { if (alvo.has(img)) n++; return orig.call(this, img, ...a) };
      drawTiles();
      ctx.drawImage = orig;
      return n;
    };
    r.desenhoTundra = contaDesenho('tundra', 'floor_gelo');
    r.desenhoPlanicieSemGelo = contaDesenho('planicie', 'floor_gelo');
    r.ok.desenhoTundra = r.desenhoTundra > 0;
    r.ok.planicieSemGelo = r.desenhoPlanicieSemGelo === 0;
    r.ok.biomasCorretos = Object.values(r.biomas).every(v => v === 'ok');
    return r;
  });
  out.erros = errs.length ? errs : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  const passou = Object.values(out.ok).every(Boolean) && errs.length === 0;
  await b.close(); process.exit(passou ? 0 : 1);
})();
