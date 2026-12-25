// Etapa 39: camera do mundo com blocos de 72 px na escala base x zoom 0,70 (50,4 px); mira do mouse, limites da camera e gameplay (T, salas) preservados.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(async () => {
    const r = {}, espera = ms => new Promise(f => setTimeout(f, ms));
    r.bloco = Math.abs(T * VS - 50.4) < 1e-9 && T === 16 && RW === 26 && RH === 14;
    // posicao do jogador na tela, em px fisicos
    const naTela = () => { const x = (P.x - camX) * VS, y = (P.y - camY) * VS; return x > 0 && x < CW && y > 0 && y < CH; };
    r.centro = true; r.limiteMundo = true;
    for (const [x, y] of [[20, 20], [WD.w * T - 20, 20], [20, WD.h * T - 20], [WD.w * T - 20, WD.h * T - 20], [400, 300]]) {
      const px = P.x, py = P.y; P.x = x; P.y = y; G.shake = 0; updCam(); drawWorld();
      if (!naTela()) r.centro = false;
      if (camX < 0 || camY < 0 || camX + CVW > WD.w * T + 1 || camY + CVH > WD.h * T + 1) r.limiteMundo = false;
      P.x = px; P.y = py;
    }
    startRun(0); for (let i = 0; i < 60 && G.world !== 'dungeon'; i++) await espera(100); await espera(900);
    r.salaCantos = true; r.hudSoNaParede = true;
    for (const [x, y] of [[24, 34], [RW * T - 24, 34], [24, RH * T - 24], [RW * T - 24, RH * T - 24]]) {
      P.x = x; P.y = y; G.shake = 0; updCam(); drawWorld(); if (!naTela()) r.salaCantos = false;
      // barra inferior ocupa os 48 ultimos pontos do HUD (96 px): o piso termina antes dela
      if (y > 100 && ((RH - 1) * T - camY) * VS > CH - 96 + 2 * VS) r.hudSoNaParede = false;
    }
    // mira: mouse a direita, acima e a esquerda do jogador
    ents.en.length = 0; P.x = RW * T / 2; P.y = RH * T / 2; updCam(); r.mira = true;
    for (const a of [0, -Math.PI / 2, 2.5]) {
      ents.en.length = 0; mouse.used = true; mouse.x = (P.x + Math.cos(a) * 40 - camX) * VZ; mouse.y = (P.y - 6 + Math.sin(a) * 40 - camY) * VZ;
      await espera(120); if (Math.abs(Math.atan2(Math.sin(P.aim - a), Math.cos(P.aim - a))) > .08) r.mira = false;
    }
    r.semErroInterno = !(window.__err || []).length;
    return r;
  });
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
