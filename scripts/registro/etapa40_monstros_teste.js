// Etapa 40: monstros com 70 px e chefes com 80 px na escala base (49 e 56 px com o zoom 0,70); barra de vida junto do sprite; area de acerto inalterada.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(async () => {
    const r = {}, espera = ms => new Promise(f => setTimeout(f, ms));
    startRun(0); for (let i = 0; i < 60 && G.world !== 'dungeon'; i++) await espera(100); await espera(900);
    r.medidas = Math.round(MON_H * VS) === 49 && Math.round(BOSS_H * VS) === 56;
    r.altura = true; r.barra = true; r.acerto = true; r.tipos = 0; r.chefe = false;
    const di = ctx.drawImage, fr = ctx.fillRect;
    for (const k of Object.keys(ED)) {
      let e; try { e = mkEnemy(k, 200, 120); } catch (x) { continue; }
      if (!e || e.air) continue;
      if (e.r !== ED[k].r) r.acerto = false;
      e.st = ''; e.hp = e.mhp / 2; e.fl = 0; let alt = 0, topoBarra = null;
      ctx.drawImage = function (im, ...a) { const mb = monBio(e); alt = (mb ? mb.h0 : im.height) * Math.abs(ctx.getTransform().d); return di.call(this, im, ...a); };
      ctx.fillRect = function (x, y, w, h) { if (ctx.fillStyle === '#14101a' && h === 4) topoBarra = y; return fr.call(this, x, y, w, h); };
      ctx.save(); ctx.setTransform(VS, 0, 0, VS, 0, 0); drawEnemy(e); ctx.restore();
      ctx.drawImage = di; ctx.fillRect = fr; r.tipos++;
      if (e.boss) r.chefe = Math.abs(alt - 56) < .5;
      if (Math.abs(alt - (e.boss ? 56 : 49)) > .5) { r.altura = false; r.ruim = k + ':' + alt; }
      const topo = e.y + e._by - e._fly - MON_H;
      if (!e.boss && k !== 'boss' && (topoBarra === null || topo - topoBarra < 3 || topo - topoBarra > 8)) { r.barra = false; r.ruim = k + ' barra ' + topoBarra; }
    }
    r.tipos = r.tipos > 25 || r.tipos;
    r.semErroInterno = !(window.__err || []).length;
    return r;
  });
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
