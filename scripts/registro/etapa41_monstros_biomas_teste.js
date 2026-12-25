// Etapa 41: 60 monstros da arte do autor (5 ou 6 por bioma), chefes com a mesma arte e painel do menu 10% menor.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 1344, height: 756 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(1500);
  const out = {};
  // menu: onde o JOGAR terminava antes (borda esquerda, x=300) nao clica mais; dentro do botao reduzido clica
  const cena = () => pg.evaluate(() => G.scene);
  const antes = await cena();
  await pg.mouse.click(305 * 2.8, 218 * 2.8); await pg.waitForTimeout(250);
  out.menuForaNaoClica = (await cena()) === antes;
  await pg.mouse.click(325 * 2.8, 215 * 2.8); await pg.waitForTimeout(900);
  out.menuJogarClica = (await cena()) === 'play';
  Object.assign(out, await pg.evaluate(async () => {
    const r = {}, espera = ms => new Promise(f => setTimeout(f, ms)), nomes = Object.keys(MB_ART);
    r.sessenta = nomes.length === 60 && Object.values(MB_BIO).flat().length === 60;
    r.onzeBiomas = BIOMAS.every(k => MB_BIO[k] && MB_BIO[k].length >= 5);
    r.dezQuadros = nomes.every(k => { const f = sheetFrames('mb_' + k, 10); return f && f.length === 10 && SHEETS['mb_' + k].naturalWidth % 10 === 0 && MB_ART[k].dir.length === 10 });
    // o quadro de repouso tem mesmo a altura h0 (corpo com 70 px na escala base)
    r.alturaReal = nomes.every(k => { const a = MB_ART[k], c = sheetFrames('mb_' + k, 10)[a.rep[0]], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let t = -1, z = 0;
      for (let y = 0; y < c.height; y++) { let n = 0; for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 60) n++; if (n > 1) { if (t < 0) t = y; z = y } } const ok = Math.abs(z + 1 - t - a.h0) <= a.h0 * .06; if (!ok) r.ruimAltura = k + ' ' + (z + 1 - t) + '/' + a.h0; return ok });
    r.materiais = nomes.every(k => (ED[k].mats || []).every(m => MATV[m[0]]));
    const novos = new Set([...nomes, 'cervo']);
    const nasc = hubWorld.chunks.flatMap(c => c.nasc).filter(q => !BICHO[q.k] || q.t === 'm'); // as criaturas so existem perto do jogador
    r.mundoSoNovos = nasc.length > 200 && nasc.every(q => novos.has(q.k)) && ents.en.every(e => novos.has(e.type));
    r.masmorraSoNovos = REALMS.every(q => q.b.every(x => x.mons.every(m => novos.has(m))));
    // cada comportamento roda, causa ataque e mostra quadro de preparo/ataque
    hurtP = () => { };
    P.x = 74 * T; P.y = 20 * T; r.animaAtaque = true; r.anda = true;
    const semAtaque = [], parado = [];
    for (const k of nomes) { const e = mkEnemy(k, P.x + (ED[k].ai === 'treant' ? 90 : 48), P.y); e.atk = .2; const vis = new Set(), x0 = e.x, y0 = e.y; ents.en = [e]; ents.pr.length = 0; let mv = 0;
      const ag = ED[k].agua; if (ag === 2) ED[k].agua = 1;
      for (let i = 0; i < 300; i++) { G.t += 1 / 30; updEnemies(1 / 30); if (!ents.en.length) break; vis.add(monBio(e).f); mv = Math.max(mv, Math.hypot(e.x - x0, e.y - y0)) }
      if (ag) ED[k].agua = ag;
      if (!MB_ART[k].atq.some(f => vis.has(f))) semAtaque.push(k); if (mv < 3) parado.push(k) }
    if (semAtaque.length) r.animaAtaque = semAtaque.join(); if (parado.length) r.anda = parado.join();
    // peixe e serpente do lago nao saem da agua
    { const l = [], lg = hubWorld.chunks.flatMap(c => c.nasc).find(q => q.k === 'lucio'); P.x = lg.x; P.y = lg.y; resetEnts(); for (const e of ents.en) if (ED[e.type].agua === 2) l.push(e); r.ficaNaAgua = l.length > 0;
      for (const e of l) { P.x = e.x + 60; P.y = e.y; for (let i = 0; i < 120; i++) moveE(e, 1.5, .7, 'e'); if (tileAt(Math.floor(e.x / T), Math.floor(e.y / T)) !== 4) r.ficaNaAgua = false } }
    r.chefes = ['trama', 'gelo', 'selva', 'deserto', 'masmorra'].every(k => { const e = mkEnemy('boss', 0, 0); e.rk = k; const m = monBio(e); return m && m.img.width > 0 });
    // morte usa a arte nova
    { P.x = 74 * T; P.y = 20 * T; const e = mkEnemy('troll', P.x + 30, P.y); ents.en = [e]; ents.dy.length = 0; killEnemy(e); r.morte = ents.dy.length === 1 && ents.dy[0].liso === true }
    startRun(0); for (let i = 0; i < 60 && G.world !== 'dungeon'; i++) await espera(100); await espera(900); r.masmorraAbre = G.world === 'dungeon';
    const e = window.__err || []; r.semErroInterno = e.length ? e[0].slice(0, 160) : true;
    return r;
  }));
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
