// Etapa 27: o piso do mundo aberto segue w.biome com a arte da folha de cada bioma; sem o arquivo de arte vale o piso antigo.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const abre = async sem => { const pg = await b.newPage(); pg.on('pageerror', e => errs.push(String(e))); if (sem) await pg.route('**/cenario_biomas.js', q => q.abort()); await pg.goto(URL); await pg.waitForTimeout(1500); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500); return pg; };
  const errs = [];
  const [pg, p2] = await Promise.all([abre(false), abre(true)]);
  const ok1 = await pg.evaluate(() => {
    const r = {}, w = WD;
    r.mundoAberto = w.id === 'open' && w.w === 440 && w.h === 270 && w.biome instanceof Uint8Array && w.biome.length === w.w * w.h;
    r.arte = BIOMAS.every(k => cenArt[k] && cenArt[k].ok);
    // cada bloco do miolo usa so recortes da folha do proprio bioma
    r.pisoDoBioma = BIOMAS.every(k => { const bi = BIOMAS.indexOf(k); let n = 0; for (let i = 0; i < w.biome.length; i += 97) { const x = i % w.w, y = Math.floor(i / w.w); if (w.biome[i] !== bi || !naExt(x, y) || w.tiles[i] === 1 || !vizBiomas(w, x, y, 2, bi) || !naExt(x - 1, y - 1)) continue; const l = chaoDe(w, x, y); if (!l || !l.every(q => Object.values(cenArt[k].c).includes(q))) return false; n++; } return n > 10; });
    // fronteira: base do vizinho por baixo e borda recortada por cima
    let fr = 0; for (let i = w.w; i < w.biome.length - w.w; i++) { const x = i % w.w, y = Math.floor(i / w.w); if (!naExt(x, y) || w.tiles[i] !== 0) continue; const l = chaoDe(w, x, y); if (l && l.length === 2) fr++; } r.transicao = fr > 200;
    // area original continua com o piso antigo
    r.areaOriginal = (() => { const alvo = new Set(BIOMAS.flatMap(k => Object.values(cenArt[k].c))); let n = 0; P.x = 400; P.y = 300; updCam(); const o = ctx.drawImage; ctx.drawImage = function (im, ...a) { if (alvo.has(im)) n++; return o.call(this, im, ...a); }; drawTiles(); delete ctx.drawImage; return n === 0; })();
    r.semErroInterno = !(window.__err || []).length; return r;
  });
  const ok2 = await p2.evaluate(() => { P.x = 300 * T; P.y = 40 * T; updCam(); drawWorld(); return !(window.__err || []).length && !Object.keys(CEN).length && chaoDe(WD, 300, 40) === null; });
  console.log(JSON.stringify({ ...ok1, semArquivo: ok2, erros: errs.length ? errs : 'nenhum' }));
  const passou = Object.values(ok1).every(Boolean) && ok2 && errs.length === 0;
  await b.close(); process.exit(passou ? 0 : 1);
})();
