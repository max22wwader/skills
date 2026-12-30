// Etapa 45: arte nova dos 6 jogaveis e dos NPCs da Vila e da Safe Zone. So a imagem muda: posicoes, alcance, colisao, HUD e saves iguais.
const { chromium } = require('playwright');
const path = require('path');
const HTML = process.argv[2] || path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('file://' + HTML); await pg.waitForFunction(() => SAVE_READY); await pg.evaluate(() => startGame());
  await pg.waitForFunction(() => WD && P && Object.keys(PERS).every(k => persFr(k)), null, { timeout: 15000 });
  const out = await pg.evaluate(async () => {
    const r = {}, vazio = c => !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 60);
    const imgs = fn => { const L = [], o = CP.drawImage; CP.drawImage = function (im, ...a) { if (this === ctx) L.push(im); return o.call(this, im, ...a); }; try { fn(); } finally { CP.drawImage = o; } return L; };
    r.folhas58 = Object.keys(PERS).length === 58 && !!PERS.d2b && /* 57 + d2b: Vigia sem a lanca */ Object.keys(PERS).every(k => { const f = persFr(k); return f.length === (PERS[k].n || 10) && f.every(c => !vazio(c)); });
    // Vila: todo NPC com nome proprio usa a folha da Vila; moradores das 3 vilas e professores, a folha da profissao
    const vila = WD.npcs.filter(n => !n.nod && !n.vil && !n.school);
    r.vila = vila.length === 16 && vila.every(n => npcArte(n) === 'v_' + n.id && imgs(() => drawNpcOne(n)).some(i => i._u));
    r.moradores = WD.npcs.filter(n => n.vil).length === 15 && WD.npcs.filter(n => n.school).length === 3 && WD.npcs.filter(n => n.vil || n.school).every(n => { const k = npcArte(n), h = PERS['p_' + n.id].h0 * PERS_H / PERS['p_' + n.id].ref * VS; return k === 'p_' + n.id && h > 62 && h < 80 && imgs(() => drawNpcOne(n)).some(i => i._u); });
    r.moradoresPoses = WD.npcs.filter(n => n.vil || n.school).every(n => { const g = G.t, v = new Set(); for (let i = 0; i < 200; i++) { G.t = i * .25; v.add(npcPose(n)); } G.t = g; return v.size === 10; });
    const pos = Object.fromEntries(vila.map(n => [n.id, [n.x, n.y, n.r]]));
    r.posicoes = JSON.stringify([pos.dorn, pos.mira, pos.irra, pos.dren, pos.elara]) === '[[112,246,30],[614,246,30],[204,306,30],[318,176,30],[1000,452,30]]';
    // os seis novos: chao livre, fora do alcance dos vizinhos, servico igual ao da Safe Zone; vegetacao e chunks iguais aos de antes
    const seis = VILA_SERV.map(([id]) => vila.find(n => n.id === id)); r.seisLugar = seis.length === 6 && seis.every(n => n && WD.tiles[Math.floor(n.y / T) * WD.w + Math.floor(n.x / T)] === 0
      && !WD.solids.some(q => n.x > q.x - 8 && n.x < q.x + q.w + 8 && n.y > q.y - 8 && n.y < q.y + q.h + 8) && !WD.doors.some(q => Math.hypot(n.x - q.x, n.y - q.y) < 40)
      && !WD.npcs.some(m => m !== n && Math.hypot(n.x - m.x, n.y - m.y) < 44));
    const px = P.x, py = P.y; r.seisFalam = seis.every(n => { P.x = n.x; P.y = n.y + 12; const perto = nearNpc() === n; openGeneric(n); const f = G.dlg.choices.length >= 3; G.dlg = null; return perto && f; }); P.x = px; P.y = py;
    const guarda = VILA_SERV.splice(0), sem = makeHub(); VILA_SERV.push(...guarda); const com = makeHub(), mapa = w => JSON.stringify([w.veg.map(v => [v.k, v.x, v.y]), w.veins, w.doors, w.solids, w.npcs.filter(n => !VILA_SERV.some(q => q[0] === n.id)).map(n => [n.id, n.x, n.y])]); r.mapaIgual = mapa(sem) === mapa(com);
    // interiores
    r.interiores = Object.keys(INT).every(id => makeInterior(id).npcs.every(n => npcArte(n) === 'v_' + n.id));
    // Safe Zone: folha propria, sete NPCs, e o bau sempre com o bau a mostra
    const hub = WD, safe = makeSafe(); WD = safe; const sz = safe.npcs.filter(n => !n.nod);
    r.safe = sz.length === 7 && sz.every(n => npcArte(n) === 's_' + n.id);
    const bau = sz.find(n => n.id === 'bau'), t0 = G.t; const vistos = new Set(); for (let i = 0; i < 20; i++) { G.t = t0 + i; vistos.add(npcPose(bau)); } r.bau = [...vistos].every(f => [1, 4, 5].includes(f));
    WD = hub; const bv = vila.find(n => n.id === 'bau'); for (let i = 0; i < 20; i++) { G.t = t0 + i; if (![1, 5].includes(npcPose(bv))) r.bau = false; } WD = safe;
    const poses = new Set(); for (let i = 0; i < 200; i++) { G.t = i * .25; poses.add(npcPose(sz[0])); } r.dezPoses = poses.size === 10 && Math.max(...poses) === 9; G.t = t0; WD = hub;
    // jogaveis: as 6 classes, corpo de 70 px, poses por acao; a arma esta no corpo (corpoComArma) ou na mao, nunca nas duas, e some com a ferramenta
    r.classes = true; r.tamanho = true; r.poses = true; r.arma = true;
    G.world = 'hub'; const skin0 = SAVE.skin; SAVE.axe = { dur: 30 };
    for (let s = 0; s < 6; s++) {
      SAVE.unl[s] = 1; equipChar(s); const A = PERS_AN[s], q = i => persImg('d' + s, i); P.dashT = P.jumpT = P.inv = 0; P.swim = false; P.swing = 0; P._at = -9; P.moving = false;
      if (kaelImg(P, 0) !== q(0)) r.classes = false;
      const h = PERS['j' + s].h0 * PERS_H / PERS_REF.j * VS; if (h < 66 || h > 78 || Math.abs(PERS_H * VS - 70) > 1e-9 || q(0).width / VS !== q(0)._u[2]) r.tamanho = false;
      P.moving = true; P.anim = 1; const an = kaelImg(P, 0); P.moving = false;
      P._sw = 0; P.magT = -9; P.swing = .2; const at = kaelImg(P, 0); P._sw = 0; P.magT = G.t; const mg = kaelImg(P, 0); P.swing = 0; P._at = -9; P.dashT = .1; const im = kaelImg(P, 0); P.dashT = 0;
      const gv = !!GVIS[curW()], G0 = gv ? [7, 5, corpoComArma() ? 1 : A.anda[0], A.anda[0], A.anda[0], A.anda[0]][s] : A.atq[0], M0 = s < 2 || !gv ? A.mag[0] : G0;
      if (an !== q(A.anda[1]) || at !== q(G0) || mg !== q(M0) || im !== q(A.imp)) r.poses = false;
      SAVE.toolSel = null; const ws = [SP['w_' + curW()], (GVIS[curW()] || {}).im].filter(Boolean), tem = () => imgs(() => drawPlayer()).filter(i => ws.includes(i)).length, n = tem(), com = n > 0; if (n > 1) r.arma = false; SAVE.toolSel = 'machado'; const sem = tem() > 0; SAVE.toolSel = null;
      P._at = P.magT = -9; if (com === corpoComArma() || sem || !usavel(curW(), s)) r.arma = false;
    }
    equipChar(skin0);
    // interface: HUD, inventario, personagens e dialogo usam a mesma arte
    const f0 = persFr('j' + SAVE.skin)[0]; r.hud = imgs(() => drawHUD()).includes(f0);
    G.modal = 'chars'; r.telaPersonagens = [0, 1, 2, 3, 4, 5].every(j => imgs(() => drawChars()).includes(persFr('j' + j)[0])); G.modal = null;
    G.dlg = { npc: vila.find(n => n.id === 'dorn'), text: 'A', shown: 0, choices: [], sel: 0 }; r.dialogo = imgs(() => drawDlg()).includes(persFr('v_dorn')[0]); G.dlg = null;
    // arte personalizada arrastada pelo jogador continua com prioridade, e sem o arquivo volta o sprite antigo
    VIS['skin_' + SAVE.skin] = 1; VIS.npc_dorn = 1; r.personalizada = !kaelImg(P, 0)._u && npcArte(vila.find(n => n.id === 'dorn')) === null; delete VIS['skin_' + SAVE.skin]; delete VIS.npc_dorn;
    await new Promise(f => setTimeout(f, 300)); r.semErroInterno = !(window.__err || []).length;
    return r;
  });
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
