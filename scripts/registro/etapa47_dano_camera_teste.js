// Etapa 47: receber dano nao trava, camera nao perde o jogador, recuo respeita paredes, vida baixa so muda o visual.
// Uso: node etapa47_dano_camera_teste.js [arquivo.html]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const f = path.resolve(process.argv[2] || path.join(__dirname, '../../web2d/aetherion_soulknight.html'));
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1344, height: 756 } }), errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160)));
  await p.goto('file://' + f); await p.waitForFunction(() => SAVE_READY);
  const r = await p.evaluate(async () => {
    const r = {}, info = {}, zz = ms => new Promise(q => setTimeout(q, ms)), esp = async (c, t = 12000) => { const a = performance.now(); while (!c()) { if (performance.now() - a > t) throw Error('tempo ' + c); await zz(20); } };
    startGame(); await esp(() => P && WD && !G.fade && Object.keys(MB_ART).every(k => sheetFrames('mb_' + k, 10)));
    // relogio manual sobre o laco real, 60 quadros por segundo
    window.requestAnimationFrame = () => 0; await zz(60); let t0 = performance.now(); last = t0;
    let pj = 0; const pj0 = pjDraw; pjDraw = (...a) => { pj++; return pj0(...a); };
    const teclas = (...k) => { for (const q in K) K[q] = false; for (const q of k) K[q] = true; };
    const passo = () => { pj = 0; const c = [camX, camY]; t0 += 1000 / 60; loop(t0); return { x: P.x, y: P.y, cx: camX, cy: camY, d: Math.max(Math.abs(camX - c[0]), Math.abs(camY - c[1])), pj, hs: G.hitstop > 0, sx: (P.x - camX) * VS, sy: (P.y - camY) * VS }; };
    const roda = (n, cada) => { const L = []; for (let i = 0; i < n; i++) { cada && cada(i); L.push(passo()); } return L; };
    const limpa = (x, y) => { resetEnts(); for (const c of WD.chunks || []) c.bichos = []; P.x = x; P.y = y; P.hp = P.mhp; P.armor = 0; P.inv = 0; P.dashT = 0; G.shake = 0; G.hitstop = 0; teclas(); mundoAtualiza = () => {}; updCam(); };
    const naTela = L => L.every(o => o.sx > 8 && o.sx < CW - 8 && o.sy > 8 && o.sy < CH);
    const livre = (() => { for (let y = 500; y < 1000; y += 8) for (let x = 900; x < 1500; x += 8) { let ok = true; for (let a = -40; a <= 40 && ok; a += 4) for (let c = -40; c <= 40 && ok; c += 4) if (blocked(x + a, y + c, 5, 'p')) ok = false; if (ok) return [x, y]; } })();

    // causa do travamento: o primeiro quadro do golpe de cada criatura sempre tem imagem
    { let ruim = 0; const g = G.t; for (const k in MB_ART) for (let i = 0; i < 400; i++) { const e = mkEnemy(k, 0, 0); G.t = i * .7317 + .01; e._ba = 0; e.atk = 2; const m = monBio(e); if (!m || !m.img) ruim++; } G.t = g; r.golpeTemQuadro = ruim === 0; info.golpesSemQuadro = ruim; }

    // A: um golpe
    limpa(...livre); { const e = mkEnemy('rata', P.x + 60, P.y); e.dm = 0; ents.en.push(e); let perdeu = 0; const x0 = e.x, L = roda(70, i => { if (i === 2) { const h = P.hp; hurtP(1, { x: P.x - 10, y: P.y }); perdeu = h - P.hp; } });
      G.shake = 12; info.saltoCam = Math.max(...L.map(o => o.d), ...roda(60).map(o => o.d)) * VS; r.golpeCameraEstavel = info.saltoCam <= 10; r.golpeSemPausa = L.every(o => !o.hs); r.golpeVisivel = L.every(o => o.pj > 0); r.golpeInimigosSeguem = e.x !== x0 || ents.en.length === 0;
      r.golpeVida = perdeu === 1; r.golpeTermina = !(P.dor > 0) && P.inv <= 0 && G.shake === 0; }
    // B: golpes seguidos: um por janela de invulnerabilidade, sem acumulo, e o jogador obedece
    limpa(...livre); { P.hp = P.mhp = 50; let n = 0; const L = roda(300, i => { const h = P.hp; hurtP(1, { x: P.x + (i % 2 ? 9 : -9), y: P.y }); if (P.hp < h - .5) n++; });
      info.golpesEm5s = n; r.seguidosUmPorJanela = n >= 5 && n <= 6; r.seguidosSemAcumulo = ents.pa.filter(q => !q.wsp).length < 80 /* sem contar o vento do cenario */ && ents.tx.length < 5 && Math.abs(P.x - livre[0]) < n * 12; r.seguidosVisivel = L.every(o => o.pj > 0);
      const x = P.x; roda(30, () => { teclas('KeyD'); hurtP(1); }); r.seguidosObedece = P.x > x + 20; }
    // C: vida baixa: mesma rota e mesma camera que com a vida cheia; so muda o visual
    { const rota = hp => { limpa(...livre); P.mhp = 6; const g = WD.kind; return roda(120, i => { P.hp = hp; teclas(i < 60 ? 'KeyD' : 'KeyS'); if (i === 20) { P.inv = 0; } }).map(o => [o.x, o.y, o.cx, o.cy].map(v => v.toFixed(6)).join()).join('|'); };
      const cheia = rota(6), baixa = rota(1); r.vidaBaixaMesmaCamera = cheia === baixa; r.vidaBaixaAviso = G.perigo > .9; r.vidaBaixaZoom = VS === 4.5 * .7;
      const px = () => { const a = ctx.getImageData(14, 14, 40, 6).data; let s = 0; for (const v of a) s = (s * 31 + v) >>> 0; return s; };
      const h0 = px(); shake(12); let fixo = true; roda(20, () => { if (px() !== h0) fixo = false; }); r.hudFixo = fixo;
      roda(60, () => { P.hp = 6; }); r.avisoSome = G.perigo < .05; }
    // D: recuo: direcao certa, curto, termina, nao soma e nao atravessa nada
    { let dir = true, curto = true, fim = true; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; limpa(...livre); const x = P.x, y = P.y; roda(20, i => { if (i === 0) hurtP(1, { x: x - Math.cos(a) * 12, y: y - Math.sin(a) * 12 }); }); const dx = P.x - x, dy = P.y - y, d = Math.hypot(dx, dy);
        if (!(d > 0) || angDiff(Math.atan2(dy, dx), a) > .15) dir = false; if (d < 4 || d > 14) curto = false; const q = [P.x, P.y]; roda(20); if (P.x !== q[0] || P.y !== q[1]) fim = false; info.recuo = +d.toFixed(1); }
      r.recuoDirecao = dir; r.recuoCurto = curto; r.recuoTermina = fim;
      let parede = true, n = 0; const S = [...hubWorld.solids, ...hubWorld.casas.flatMap(c => c.s)].slice(0, 60); for (const s of S) for (const [x, y, fx, fy] of [[s.x - 6, s.y + s.h / 2, -1, 0], [s.x + s.w + 6, s.y + s.h / 2, 1, 0], [s.x + s.w / 2, s.y - 6, 0, -1], [s.x + s.w / 2, s.y + s.h + 6, 0, 1]]) { if (blocked(x, y, 5, 'p')) continue; limpa(x, y); n++; G.fade = null; for (let i = 0; i < 12; i++) { P.inv = 0; P.hp = 6; hurtP(1, { x: P.x + fx * 9, y: P.y + fy * 9 }); updPlayer(1 / 60); if (blocked(P.x, P.y, 5, 'p')) parede = false; } if (rectHit(P.x, P.y, 5, s)) parede = false; }
      info.paredes = n; r.recuoParede = parede && n > 40; }
    // E: bordas do mapa, com golpe e tremor maximo
    { let lim = true, tela = true, dentro = true, n = 0; const X = WD.w * T, Y = WD.h * T; for (const [cx, cy] of [[22, 22], [X - 22, 22], [22, Y - 22], [X - 22, Y - 22], [X / 2, 22], [X / 2, Y - 22], [22, Y / 2], [X - 22, Y / 2]]) { let q = null; for (let d = 0; d < 400 && !q; d += 4) for (const [a, c] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const x = cx + a, y = cy + c; if (x > 20 && y > 20 && x < X - 20 && y < Y - 20 && !blocked(x, y, 5, 'p')) { q = [x, y]; break; } } if (!q) continue; n++; limpa(...q);
        const L = roda(40, i => { if (i % 8 === 0) { P.inv = 0; P.hp = 6; shake(12); hurtP(1, { x: X / 2, y: Y / 2 }); } }); if (!naTela(L)) tela = false; if (L.some(o => o.cx < 0 || o.cy < 0 || o.cx > Math.round(X - CVW) || o.cy > Math.round(Y - CVH))) lim = false; if (L.some(o => o.x < 16 || o.y < 16 || o.x > X - 16 || o.y > Y - 16)) dentro = false; }
      r.bordasTela = tela && n === 8; r.bordasLimite = lim; r.bordasDentro = dentro; }
    // um inimigo com desenho quebrado nao derruba o quadro: jogador, HUD e pilha do canvas continuam
    { limpa(...livre); const e = mkEnemy('rata', P.x + 20, P.y - 20); ents.en.push(e); const de = drawEnemy, h0 = drawHUD, ce = console.error; let hud = 0; console.error = () => {}; drawHUD = () => { hud++; return h0(); }; drawEnemy = () => { ctx.save(); throw Error('desenho de teste'); }; const L = roda(5); drawEnemy = de; drawHUD = h0; console.error = ce; r.erroIsolado = hud === 5 && L.every(o => o.pj > 0) && (window.__err || []).some(s => s.includes('desenho de teste')); window.__err = null; }
    // tecla apertada durante a pausa curta de fase nao se perde
    { limpa(...livre); G.hitstop = .06; P.dashCd = 0; KP.KeyK = true; let d = false; roda(12, () => { if (P.dashT > 0) d = true; }); r.teclaNaoSePerde = d; r.pausaCurta = G.hitstop <= 0; }

    // masmorra: combate prolongado, em todos os reinos, com vida baixa e chefe
    { const at = []; let nq = 0, sumiu = 0, forad = 0, pausa = 0; const cv0 = document.createElement.bind(document); let canv = 0; document.createElement = t => { if (t === 'canvas') canv++; return cv0(t); }; const mx = { pa: 0, tx: 0, fx: 0, pr: 0, hz: 0, dr: 0 };
      for (let rl = 0; rl < 5; rl++) { resetEnts(); G.realm = rl; G.world = 'dungeon'; D = makeDungeon(1); P = newPlayer(RW * T / 2, RH * T / 2); G.over = G.dying = G.fade = null;
        for (const tp of ['combat', 'boss']) { const id = D.rooms.findIndex(q => q.type === tp); enterRoom(id); P.x = RW * T / 2; P.y = RH * T / 2 + 40; const c0 = canv; let dir = [0, 0];
          for (let i = 0; i < 420; i++) { nq++; if (i % 25 === 0) dir = [ri(-1, 1), ri(-1, 1)]; teclas(dir[0] < 0 ? 'KeyA' : dir[0] > 0 ? 'KeyD' : 'x', dir[1] < 0 ? 'KeyW' : dir[1] > 0 ? 'KeyS' : 'x', i % 100 < 50 ? 'KeyJ' : 'x'); P.en = P.men; P.hp = 2; const o = passo(); if (!o.pj) sumiu++; if (!naTela([o])) forad++; if (o.hs) pausa++; for (const k in mx) mx[k] = Math.max(mx[k], ents[k].length); if (i % 60 === 0) await zz(0); }
          at.push(canv - c0); } }
      document.createElement = cv0; r.combateVisivel = sumiu === 0; r.combateNaTela = forad === 0; r.combateSemErro = !(window.__err || []).length; r.combatePausas = pausa / nq < .01; r.combateLimites = mx.pa < 620 && mx.tx < 150 && mx.fx < 80; info.max = mx; info.pausas = pausa; info.quadros = nq; info.canvas = at; info.erros = (window.__err || []).length; window.__err = null; }

    // F: morte e volta
    { resetEnts(); P.inv = 0; P.dashT = 0; P.armor = 0; P.hp = 1; P.buff = []; G.fade = null; teclas(); hurtP(1, { x: P.x + 9, y: P.y }); r.morre = !!G.dying; const L = roda(110); r.morteCamera = naTela(L) && L.slice(40).every(o => o.d === 0) && G.shake === 0; r.fimDeJogo = !!G.over && G.over.kind === 'dead';
      backToHub(); roda(60); r.volta = G.world === 'hub' && !G.over && !G.dying && P.hp === P.mhp && G.hitstop <= 0; const x = P.x; roda(20, () => teclas('KeyD')); const y = P.x; roda(20, () => teclas('KeyA')); r.voltaAnda = y > x || P.x < y; teclas(); }
    r.semErroInterno = !(window.__err || []).length; r.info = info; return r;
  });
  const ruins = Object.keys(r).filter(k => r[k] === false); console.log(JSON.stringify({ ok: !ruins.length && !errs.length, falhas: ruins, ...r, errs: errs.slice(0, 3) })); await b.close(); process.exit(!ruins.length && !errs.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
