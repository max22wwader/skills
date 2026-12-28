// Etapa 42: zoom do mundo em 0,70 (so desenho). Escala uniforme, bordas no pixel fisico (sem borrao nem frestas), HUD fora do zoom e fisica igual.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForFunction(() => SAVE_READY); await pg.evaluate(() => startGame());
  // espera a arte carregar de verdade (tempo fixo falhava com a maquina ocupada)
  await pg.waitForFunction(() => WD && P && !G.fade && ents.en.some(e => monBio(e)) && Object.keys(PERS).every(k => persFr(k)) && Object.keys(CASA).every(k => CASA[k].ok), null, { timeout: 20000 }); await pg.waitForTimeout(500);
  const out = await pg.evaluate(async () => {
    const r = {}, espera = ms => new Promise(f => setTimeout(f, ms));
    r.escala = ZOOM === .7 && Math.abs(VS - 4.5 * .7) < 1e-9 && CW === 1344 && CH === 756;
    r.areaVisivel = Math.abs(CVW * VS - CW) < 1e-6 && Math.abs(CVH * VS - CH) < 1e-6;
    // registra os destinos fisicos de tudo que e desenhado
    const PR = CanvasRenderingContext2D.prototype, gravar = fn => {
      const L = [], di = PR.drawImage, fr = PR.fillRect; let suave = 0;
      const p = (g, x, y, w, h, o) => { if (g !== ctx) return; const m = g.getTransform(); if (m.b || m.c) return; const x0 = m.a * x + m.e, x1 = m.a * (x + w) + m.e, y0 = m.d * y + m.f, y1 = m.d * (y + h) + m.f; L.push({ x: Math.min(x0, x1), y: y0, w: Math.abs(x1 - x0), h: y1 - y0, m, o }); if (g.imageSmoothingEnabled) suave++; };
      PR.drawImage = function (im, ...a) { a.length > 4 ? p(this, a[4], a[5], a[6], a[7], im) : p(this, a[0], a[1], a.length > 2 ? a[2] : im.width, a.length > 2 ? a[3] : im.height, im); return di.call(this, im, ...a); };
      PR.fillRect = function (...a) { p(this, ...a, null); return fr.apply(this, a); };
      try { fn(); } finally { PR.drawImage = di; PR.fillRect = fr; } L.suave = suave; return L;
    };
    const inteiro = v => Math.abs(v - Math.round(v)) < .01;
    G.shake = 0; P.x = 368; P.y = 250; updCam();
    const mundo = gravar(() => drawWorld());
    r.semSuavizar = mundo.suave === 0;
    r.pixelInteiro = mundo.length > 200 && mundo.filter(q => q.h > 0 && q.w > 0).every(q => inteiro(q.x) && inteiro(q.y) && inteiro(q.w) && inteiro(q.h));
    // blocos do chao: 50 ou 51 px e sem frestas
    const chao = gravar(() => { ctx.save(); const o = drawWorldBase; drawWorld(); ctx.restore(); }).filter(q => q.o && q.o.width === T && q.o.height === T && q.w > 49 && q.h > 49).slice(0, 400);
    const xs = new Set(chao.map(q => Math.round(q.x))), dir = new Set(chao.map(q => Math.round(q.x + q.w)));
    r.blocos = chao.length > 200 && chao.every(q => [50, 51].includes(Math.round(q.w)) && [50, 51].includes(Math.round(q.h))) && [...xs].filter(x => x > Math.min(...xs)).every(x => dir.has(x));
    // 30% menor: jogador, NPC, arvore, animal e monstro
    const tam = fn => { const L = gravar(() => { Object.assign(ctx, SNF); SNAP.st.length = 0; ctx.save(); ctx.setTransform(VS, 0, 0, VS, 0, 0); try { fn(); } finally { ctx.restore(); for (const k in SNF) delete ctx[k]; } }).filter(q => q.o); return L; };
    const npc = WD.npcs.find(n => !n.nod && SP[n.spr]), arte = npcArte(npc), hN = arte ? persImg(arte, npcPose(npc)).height / VS : SP[npc.spr][0].height;
    r.npc = Math.abs(tam(() => drawNpcOne(npc))[0].h - hN * 4.5 * .7) <= .51;
    const mo = ents.en.find(e => monBio(e)); mo.x = P.x; mo.y = P.y;
    r.monstro = Math.abs(tam(() => drawEnemy(mo))[0].h - monBio(mo).img.height * MON_H * VS / monBio(mo).h0) <= 1.01 && Math.round(MON_H * VS) === 85;
    const kj = skArte(SAVE.skin) && persImg('d' + SAVE.skin, 0), kael = kj ? { height: kj.height / VS } : SP.kael[SAVE.skin][0]; P.inv = 0; r.jogador = tam(() => drawPlayer()).some(q => Math.abs(q.h - kael.height * 4.5 * .7) <= 1.01);
    // HUD: grade propria de 2 px fisicos, independente do zoom
    ctx.save(); ctx.setTransform(SC, 0, 0, SC, 0, 0); let esc = 0; hudSpace(() => { esc = ctx.getTransform().a; }); const hud = gravar(() => drawHUD()); ctx.restore();
    r.hud = Math.abs(esc - 2) < 1e-4 && hud.some(q => Math.round(q.w) === 268 && Math.round(q.h) === 156) && !Object.keys(SNF).some(k => Object.prototype.hasOwnProperty.call(ctx, k));
    // fisica: mesma distancia por segundo e mesma colisao, em unidades
    P.x = 368; P.y = 260; const x0 = P.x; moveE(P, 5, 0, 5); r.movimento = Math.abs(P.x - x0 - 5) < 1e-9;
    P.x = 112; P.y = 130; for (let i = 0; i < 40; i++) moveE(P, 0, -1, 5); r.colisao = P.y > 114;
    await espera(200); r.semErroInterno = !(window.__err || []).length;
    return r;
  });
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
