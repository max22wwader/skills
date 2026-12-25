// Etapa 43: 11 territorios continuos de area igual, chunks com registro completo, monstros e animais por bioma, Vila e saves preservados.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const abre = async () => { const pg = await b.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto(URL); await pg.waitForTimeout(1800); return pg; };
  const errs = [];
  const digital = pg => pg.evaluate(() => { const w = hubWorld; let h = 0; const m = s => { for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; }; m(String(w.biome)); m(String(w.tiles)); for (const c of w.chunks) m(JSON.stringify([c.id, c.bioma, c.ocupacao, c.nasc.map(s => [s.t, s.k, s.x, s.y]), c.deco.map(o => [o.n, o.x, o.y])])); return h; });
  const [pg, p2] = await Promise.all([abre(), abre()]);
  const semente = (await digital(pg)) === (await digital(p2)); await p2.close();
  await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(async () => {
    const r = {}, w = hubWorld, N = w.w * w.h, info = {}, espera = ms => new Promise(f => setTimeout(f, ms));
    const n = new Array(11).fill(0); for (const x of w.biome) n[x]++;
    // 1 e 3: onze biomas com 1/11 da area
    r.onze = BIOMAS.length === 11 && n.every(q => q > 0);
    r.areaIgual = n.every(q => Math.abs(q / N * 100 - 100 / 11) < .15);
    // 2: cada bioma e um unico pedaco
    r.continuo = true; { const v = new Uint8Array(N), viu = new Set(); for (let i = 0; i < N; i++) { if (v[i]) continue; const bi = w.biome[i]; if (viu.has(bi)) r.continuo = false; viu.add(bi); const q = [i]; v[i] = 1; while (q.length) { const j = q.pop(), x = j % w.w; for (const t of [x ? j - 1 : -1, x < w.w - 1 ? j + 1 : -1, j - w.w, j + w.w]) if (t >= 0 && t < N && !v[t] && w.biome[t] === bi) { v[t] = 1; q.push(t); } } } }
    // 4: chunks de 16 com registro completo
    r.chunks = CHUNK === 16 && w.chunks.length === 28 * 17 && w.chunks.every(c => c.id === c.cx + ',' + c.cy && BIOMAS.includes(c.bioma) && Math.abs(Object.values(c.ocupacao).reduce((a, q) => a + q, 0) - 100) < 1 && c.terreno && c.recursos && Array.isArray(c.animais) && Array.isArray(c.monstros) && Array.isArray(c.nasc) && ['carregado', 'descarregado'].includes(c.estado));
    // 5 a 9: nascimentos
    const nasc = w.chunks.flatMap(c => c.nasc.map(s => ({ ...s, c }))), bioDe = s => BIOMAS[w.biome[Math.floor(s.y / T) * w.w + Math.floor(s.x / T)]];
    const mons = nasc.filter(s => s.t === 'm'), bic = nasc.filter(s => s.t === 'a');
    r.monstroNoBioma = mons.length > 200 && mons.every(s => MB_BIO[bioDe(s)].includes(s.k));
    r.todosOsMonstros = Object.values(MB_BIO).flat().every(k => mons.some(s => s.k === k));
    r.semRepetidoEntreBiomas = new Set(Object.values(MB_BIO).flat()).size === Object.values(MB_BIO).flat().length && Object.values(MB_BIO).flat().length === 60;
    r.arteDoMonstro = Object.values(MB_BIO).flat().every(k => window.MON_BIOMA[k]);
    r.animalNoBioma = bic.every(s => BICHO_BIO[bioDe(s)].includes(s.k)) && Object.values(BICHO_BIO).flat().every(k => bic.some(s => s.k === k));
    r.arteDoAnimal = Object.entries(BICHO_BIO).every(([bi, l]) => l.every(k => k === 'cervo' || CEN[bi].r['an_' + k]));
    r.limites = w.chunks.every(c => c.nasc.filter(s => s.t === 'm').length <= MUNDO.monMax && c.nasc.filter(s => s.t === 'a').length <= MUNDO.bicMax);
    r.semAglomerar = nasc.every((s, i) => nasc.every((q, j) => j <= i || Math.abs(q.x - s.x) > 24 || Math.hypot(q.x - s.x, q.y - s.y) >= 23.9));
    r.foraDaVila = nasc.every(s => !naVila(Math.floor(s.x / T), Math.floor(s.y / T))) && mons.every(s => w.npcs.every(q => Math.hypot(q.x - s.x, q.y - s.y) >= 200));
    r.nasceLivre = nasc.every(s => { const ag = tileAt(Math.floor(s.x / T), Math.floor(s.y / T)) === 4; const ambos = ag || BICHO[s.k] && BICHO[s.k].h !== 'terra'; return !blocked(s.x, s.y, 6, ambos ? 's' : 'e') && (!ag || bioDe(s) === 'lago'); });
    // 10: Vila, moradores e aldeias nas posicoes originais
    const pos = id => { const q = w.npcs.find(k => k.id === id); return q && [q.x, q.y].join(); };
    r.vila = pos('dorn') === '112,246' && pos('mira') === '614,246' && w.portal.x === 368 && w.portal.y === 154 && w.camp.x === 368 && w.camp.y === 318 && w.doors.length === 7 && w.villages.length === 3 && w.npcs.filter(k => k.vil).length === 15 && pos('vila1_ferreiro') === '2008,1480' && pos('vila3_taverneiro') === '1592,2296';
    r.semCenarioNaVila = w.chunks.every(c => c.deco.every(o => naExt(Math.floor(o.x / T), Math.floor(o.y / T))));
    // 11: colisao com arvore e pedra dos territorios
    const cs = w.chunks.flatMap(c => c.deco).filter(o => o.s); r.colisao = cs.length > 500 && cs.every(o => blocked(o.x, o.y - 3, 4, 'p'));
    // 13: andar em todos os biomas, com camera centralizada e sem erro
    r.andar = true; r.camera = true; r.chao = true; r.carrega = true; info.fps = {};
    for (const bi of BIOMAS) { const i = BIOMAS.indexOf(bi), c = w.chunks.filter(q => q.ocupacao[bi] === 100 && naExt(q.cx * 16, q.cy * 16) && q.cx > 1 && q.cx < 26 && q.cy > 0 && q.cy < 15)[3] || w.chunks.find(q => q.ocupacao[bi] === 100);
      P.x = (c.cx * 16 + 8) * T; P.y = (c.cy * 16 + 8) * T; for (let k = 0; k < 400 && blocked(P.x, P.y, P.r, 'p'); k++) P.x += 4; P.inv = 9; const x0 = P.x, y0 = P.y; await espera(120);
      for (let k = 0; k < 20; k++) { moveE(P, 1, 0, 'p'); moveE(P, 0, .5, 'p'); } if (Math.hypot(P.x - x0, P.y - y0) < 3) r.andar = false;
      updCam(); if (Math.abs(P.x - camX - CVW / 2) > 2 && camX > 0 && camX < w.w * T - CVW - 1) r.camera = false;
      const t = performance.now(); for (let k = 0; k < 5; k++) drawWorld(); info.fps[bi] = +((performance.now() - t) / 5).toFixed(1);
      if (!chaoDe(w, Math.floor(P.x / T), Math.floor(P.y / T))) r.chao = false;
      const ch = chunkEm(P.x, P.y); if (ch.estado !== 'carregado' || ch.nasc.some(s => s.t === 'm' && !s.e && !s.morto)) r.carrega = false; }
    // 12: chunk longe e descarregado; ao voltar, os mesmos pontos e nada em dobro
    const vivos = () => ents.en.filter(e => e.nasc).map(e => e.nasc.k + e.nasc.x + ',' + e.nasc.y);
    P.x = 300 * T; P.y = 120 * T; mundoAtualiza(0); const A = vivos().sort().join(); P.x = 40 * T; P.y = 200 * T; mundoAtualiza(0); r.descarrega = !vivos().some(k => A.includes(k)) && w.chunks.filter(c => c.estado === 'carregado').length <= 49; P.x = 300 * T; P.y = 120 * T; mundoAtualiza(0); const B = vivos(); r.volta = B.sort().join() === A && new Set(B).size === B.length;
    // monstro nao cruza a fronteira do bioma nem entra na Vila; animal fica no bioma
    r.fronteira = true; for (const e of ents.en.filter(q => q.nasc).slice(0, 12)) { const x = e.x, y = e.y; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { e.x = x; e.y = y; for (let k = 0; k < 900; k++) moveE(e, dx, dy, 'e'); if (w.biome[Math.floor(e.y / T) * w.w + Math.floor(e.x / T)] !== e.nasc.bi) r.fronteira = false; } e.x = x; e.y = y; }
    r.animais = true; let andou = 0; for (const bi of BIOMAS) { const c = w.chunks.find(q => q.nasc.some(s => BICHO[s.k] && s.k !== 'cervo') && q.bioma === bi); if (!c) continue; P.x = (c.cx * 16 + 8) * T; P.y = (c.cy * 16 + 8) * T; mundoAtualiza(0); const ini = c.bichos.map(a => [a.x, a.y]);
      for (let k = 0; k < 400; k++) for (const a of c.bichos) bichoAnda(a, .05); c.bichos.forEach((a, j) => { if (Math.hypot(a.x - ini[j][0], a.y - ini[j][1]) > 4) andou++; const ti = Math.floor(a.y / T) * w.w + Math.floor(a.x / T), ag = w.tiles[ti] === 4; if (w.biome[ti] !== a.bi || blocked(a.x, a.y, 3, 's') || ag && BICHO[a.k].h === 'terra' || !ag && BICHO[a.k].h === 'agua') r.animais = false; }); } r.animaisAndam = andou > 5; info.andou = andou;
    // corte de arvore nova pelo sistema que ja existia, guardado no save
    { const o = w.chunks.flatMap(c => c.arv).find(q => q.b === 'floresta'); P.x = o.x - 12; P.y = o.y + 4; P.face = 1; mundoAtualiza(0); SAVE.axe = { dur: 30 }; SAVE.toolSel = 'machado'; const v = treeNear(); r.corte = !!v && v.arv; if (v) { treeSt(v).hp = 0; treeSt(v).fell = 1; treeSt(v).rt = Date.now(); treeSolidSync(v, false); r.corte = r.corte && !blocked(v.x, v.y - 3, 2, 'p'); save(); r.salva = !!JSON.parse(localStorage.getItem(SKEY)).trees[treeKey(v)]; } }
    // Safe Zone sem monstros; depuracao desligada por padrao e sem efeito no HUD
    r.depuracao = !G.dbgMundo; G.dbgMundo = true; drawWorld(); G.dbgMundo = false;
    G.world = 'hub'; WD = safeWorld; resetEnts(); mundoAtualiza(.1); r.safeZone = ents.en.length === 0; WD = hubWorld; resetEnts();
    await espera(300); r.semErroInterno = !(window.__err || []).length; info.erro = (window.__err || [])[0];
    info.pct = w.biomeStats; info.nasc = [mons.length, bic.length]; info.chunks = Object.fromEntries(BIOMAS.map(q => [q, w.chunks.filter(c => c.bioma === q).length]));
    return { r, info };
  });
  await b.close();
  const ok = semente && Object.values(out.r).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, semente, falhas: Object.keys(out.r).filter(k => out.r[k] !== true), ...out.r, info: out.info, errs })); process.exit(ok ? 0 : 1);
})();
