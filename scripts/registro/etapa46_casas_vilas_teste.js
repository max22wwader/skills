// Etapa 46: casas das tres vilas (web2d/casas_vilas.js). Uma por morador; mapa, moradores e nascimentos iguais; sem o arquivo volta o contorno.
const { chromium } = require('playwright');
const path = require('path');
const HTML = process.argv[2] || path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); const errs = [];
  const abre = async sem => { const pg = await b.newPage(); pg.on('pageerror', e => errs.push(String(e)));
    if (sem) await pg.route('**/casas_vilas.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await pg.goto('file://' + HTML); await pg.waitForFunction(() => SAVE_READY); await pg.evaluate(() => startGame()); await pg.waitForFunction(() => WD && P); return pg; };
  const pg = await abre(false); await pg.waitForFunction(() => Object.keys(CASA).every(k => CASA[k].ok));
  const out = await pg.evaluate(() => {
    const r = {}, w = WD, vil = w.npcs.filter(n => n.vil);
    r.casas15 = w.casas.length === 15 && vil.every(n => w.casas.filter(o => o.id === n.id).length === 1);
    r.nativo = w.casas.every(o => Math.round(o.w * VS) === CASA[o.id].im.naturalWidth && Math.round(o.h * VS) === CASA[o.id].im.naturalHeight);
    r.separadas = w.casas.every((a, i) => w.casas.every((c, j) => i >= j || a.s.every(s => c.s.every(q => s.x + s.w < q.x || q.x + q.w < s.x || s.y + s.h < q.y || q.y + q.h < s.y))));
    r.solidas = w.casas.every(o => o.s.every(s => blocked(s.x + s.w / 2, s.y + s.h / 2, 3, 'p') && blocked(s.x + 2, s.y + 2, 1, 'p') && blocked(s.x + s.w - 2, s.y + s.h - 2, 1, 'p')));
    // todo morador continua a mao: caminho andando, com a colisao real, da praca ate o alcance de conversa; e a praca se liga ao lado de fora
    r.caminho = w.villages.every(v => { const k = (x, y) => x + ',' + y, x0 = v.cx, y0 = v.cy + 24, vis = new Set([k(x0, y0)]), q = [[x0, y0]]; let fora = false;
      while (q.length) { const [x, y] = q.pop(); if (Math.abs(x - v.cx) > 230 || Math.abs(y - v.cy) > 200) { fora = true; continue; } for (const [a, c] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) { const X = x + a, Y = y + c; if (vis.has(k(X, Y)) || blocked(X, Y, P.r || 5, 'p')) continue; vis.add(k(X, Y)); q.push([X, Y]); } }
      const L = [...vis].map(s => s.split(',').map(Number)); return fora && vil.filter(n => n.village === v.id).every(n => L.some(([x, y]) => Math.hypot(x - n.x, y - n.y) < 16)); });
    r.nascLivre = w.chunks.every(c => c.nasc.every(n => !w.casas.some(o => o.s.some(s => rectHit(n.x, n.y, 6, s)))));
    r.semEnfeiteEmbaixo = w.chunks.every(c => c.deco.every(d => !w.casas.some(o => o.s.some(s => rectHit(d.x, d.y, 1, s)))));
    // o resto do mundo e identico ao de um mapa sem casas
    const g = {}; for (const k in CASA) { g[k] = CASA[k]; delete CASA[k]; } const sem = makeHub(); Object.assign(CASA, g); const com = makeHub();
    const mapa = m => JSON.stringify([m.veg.map(v => [v.k, v.x, v.y]), m.veins, m.doors, m.solids, m.npcs.map(n => [n.id, n.x, n.y]), m.villages, m.chunks.map(c => c.nasc.map(n => [n.t, n.k, n.x, n.y]))]);
    r.mapaIgual = mapa(sem) === mapa(com); const nd = m => m.chunks.reduce((a, c) => a + c.deco.length, 0); r.enfeitesTirados = nd(sem) - nd(com); r.pouco = r.enfeitesTirados < 80;
    const o = w.casas[0]; r.cerca = !fenceOk(Math.floor(o.x / T), Math.floor((o.s[0].y + 8) / T)) && fenceOk(Math.floor(w.villages[0].cx / T), Math.floor(w.villages[0].cy / T));
    const alfas = y => { P.x = o.x; P.y = y; const L = [], d = CP.drawImage; CP.drawImage = function (im, ...a) { if (im === CASA[o.id].im) L.push(this.globalAlpha); return d.call(this, im, ...a); }; try { updCam(); drawWorld(); } finally { CP.drawImage = d; } return L; };
    const at = alfas(o.y - o.h * .55), fr = alfas(o.y + 14); r.translucida = at.length === 1 && at[0] === .5 && fr.length === 1 && fr[0] === 1 && ctx.globalAlpha === 1;
    r.semErroInterno = !window.__err; return r;
  });
  if (!process.argv[2]) { const p2 = await abre(true); out.semArquivo = await p2.evaluate(() => { let n = 0; const o = ctx.strokeRect; ctx.strokeRect = function (...a) { if (a[2] === 40 && a[3] === 24) n++; return o.apply(ctx, a); }; drawVilaPlaceholder(); delete ctx.strokeRect; return WD.casas.length === 0 && n === 3 && !window.__err; }); }
  const ok = Object.entries(out).every(([k, v]) => k === 'enfeitesTirados' || v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); await b.close(); process.exit(ok ? 0 : 1);
})();
