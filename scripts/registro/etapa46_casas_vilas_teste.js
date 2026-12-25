// Etapa 46: casas das tres vilas, da Vila de Aetherion e das escolas (web2d/casas_vilas.js). Uma por morador; mapa, moradores e nascimentos iguais; sem o arquivo volta o contorno.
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
    r.casas24 = w.casas.length === 24 && vil.every(n => w.casas.filter(o => o.id === n.id).length === 1);
    r.nativo = w.casas.every(o => Math.round(o.w * VS) === CASA[o.id].im.naturalWidth && Math.round(o.h * VS) === CASA[o.id].im.naturalHeight);
    r.separadas = w.casas.every((a, i) => w.casas.every((c, j) => i >= j || a.s.every(s => c.s.every(q => s.x + s.w < q.x || q.x + q.w < s.x || s.y + s.h < q.y || q.y + q.h < s.y))));
    r.solidas = w.casas.every(o => o.s.every(s => blocked(s.x + s.w / 2, s.y + s.h / 2, 3, 'p') && blocked(s.x + 2, s.y + 2, 1, 'p') && blocked(s.x + s.w - 2, s.y + s.h - 2, 1, 'p')));
    // todo morador continua a mao: caminho andando, com a colisao real, da praca ate o alcance de conversa; e a praca se liga ao lado de fora
    r.caminho = w.villages.every(v => { const k = (x, y) => x + ',' + y, x0 = v.cx, y0 = v.cy + 24, vis = new Set([k(x0, y0)]), q = [[x0, y0]]; let fora = false;
      while (q.length) { const [x, y] = q.pop(); if (Math.abs(x - v.cx) > 230 || Math.abs(y - v.cy) > 200) { fora = true; continue; } for (const [a, c] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) { const X = x + a, Y = y + c; if (vis.has(k(X, Y)) || blocked(X, Y, P.r || 5, 'p')) continue; vis.add(k(X, Y)); q.push([X, Y]); } }
      const L = [...vis].map(s => s.split(',').map(Number)); return fora && vil.filter(n => n.village === v.id).every(n => L.some(([x, y]) => Math.hypot(x - n.x, y - n.y) < 16)); });
    // Vila de Aetherion: 7 portas no lugar de sempre, soleira do desenho na porta, e a pe se chega a cada porta e a cada NPC
    r.portas = JSON.stringify(w.doors.map(d => [d.to, d.x, d.y])) === '[["casa",112,121],["santuario",624,121],["taverna",88,372],["arquivo",640,372],["forja",88,240],["loja",588,240],["mina",480,140]]';
    r.soleira = CASA_VILA.every(([k]) => { const o = w.casas.find(c => c.id === 'v_' + k), d = w.doors.find(q => q.to === k); return o && Math.abs(o.x - o.w / 2 + CASA['v_' + k].ax / VS - d.x) < .01 && Math.abs(o.topo + CASA['v_' + k].b / VS - d.y) < 4; });
    { const k = (x, y) => x + ',' + y, vis = new Set([k(368, 238)]), q = [[368, 238]], L = [[368, 238]]; while (q.length) { const [x, y] = q.pop(); for (const [a, c] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X > 760 || Y > 500 || vis.has(k(X, Y)) || blocked(X, Y, 5, 'p')) continue; vis.add(k(X, Y)); q.push([X, Y]); L.push([X, Y]); } }
      const chega = (x, y, d) => L.some(p => Math.hypot(p[0] - x, p[1] - y) < d); r.portasLivres = w.doors.every(d => chega(d.x, d.y, 11)); r.npcsLivres = w.npcs.filter(n => n.x < 740 && n.y < 480).every(n => chega(n.x, n.y, 20));
      r.arvoresLivres = w.veg.filter(v => (v.k === 'oak' || v.k === 'pine') && v.x < 740 && v.y < 480 && v.x > 30 && v.y > 30).every(v => chega(v.x, v.y, 20)); }
    r.escolas = w.npcs.filter(n => n.school).length === 3 && w.npcs.filter(n => n.school).every(n => { const o = w.casas.find(c => c.id === n.id); return o && o.y < n.y - 20 && !blocked(n.x, n.y + 10, 5, 'p') && [0, 1, 2, 3, 4, 5].some(i => !blocked(n.x + 60, n.y + 10 + i * 8, 5, 'p')); });
    r.nascLivre = w.chunks.every(c => c.nasc.every(n => !w.casas.some(o => o.s.some(s => rectHit(n.x, n.y, 6, s)))));
    r.semEnfeiteEmbaixo = w.chunks.every(c => c.deco.every(d => !w.casas.some(o => o.s.some(s => rectHit(d.x, d.y, 1, s)))));
    // o resto do mundo e identico ao de um mapa sem casas
    const g = {}; for (const k in CASA) { g[k] = CASA[k]; delete CASA[k]; } const sem = makeHub(); Object.assign(CASA, g); const com = makeHub();
    const mapa = m => JSON.stringify([m.veg.map(v => [v.k, v.x, v.y]), m.veins, m.doors, m.solids.filter(s => !(s.x === 148 && s.y === 222) && !CASA_VILA.some(c => c[2] === s.x && c[3] === s.y)), m.npcs.map(n => [n.id, n.x, n.y]), m.villages, m.chunks.map(c => c.nasc.map(n => [n.t, n.k, n.x, n.y]))]);
    r.mapaIgual = mapa(sem) === mapa(com); const nd = m => m.chunks.reduce((a, c) => a + c.deco.length, 0); r.enfeitesTirados = nd(sem) - nd(com); r.pouco = r.enfeitesTirados < 100;
    const o = w.casas[0]; r.cerca = !fenceOk(Math.floor(o.x / T), Math.floor((o.s[0].y + 8) / T)) && fenceOk(Math.floor(w.villages[0].cx / T), Math.floor(w.villages[0].cy / T));
    const alfas = y => { P.x = o.x; P.y = y; const L = [], d = CP.drawImage; CP.drawImage = function (im, ...a) { if (im === CASA[o.id].im) L.push(this.globalAlpha); return d.call(this, im, ...a); }; try { updCam(); drawWorld(); } finally { CP.drawImage = d; } return L; };
    const at = alfas(o.y - o.h * .55), fr = alfas(o.y + 14); r.translucida = at.length === 1 && at[0] === .5 && fr.length === 1 && fr[0] === 1 && ctx.globalAlpha === 1;
    r.semErroInterno = !window.__err; return r;
  });
  if (!process.argv[2]) { const p2 = await abre(true); out.semArquivo = await p2.evaluate(() => { let n = 0; const o = ctx.strokeRect; ctx.strokeRect = function (...a) { if (a[2] === 40 && a[3] === 24) n++; return o.apply(ctx, a); }; drawVilaPlaceholder(); delete ctx.strokeRect; return WD.casas.length === 0 && n === 3 && !window.__err; }); }
  const ok = Object.entries(out).every(([k, v]) => k === 'enfeitesTirados' || v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); await b.close(); process.exit(ok ? 0 : 1);
})();
