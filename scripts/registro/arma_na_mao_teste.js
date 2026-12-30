// Lamina, Cavaleiro e Vazio: a arma parada, andando e no golpe e o mesmo desenho, no mesmo tamanho e na mao; depois do golpe o corpo nao pula para a pose de soco.
// Uso: node scripts/registro/arma_na_mao_teste.js
const path = require('path'); const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage(), er = []; p.on('pageerror', e => er.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../../web2d/aetherion_soulknight.html')); await p.waitForTimeout(2500); await p.evaluate(() => startGame()); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { const o = {}; updPlay = () => {}; G.hist = null;
    for (const [s, id] of [[2, 'gelo'], [3, 'espada_obscura'], [4, 'cetro_aurora'], [5, 'adaga_vazio']]) { SAVE.unl[s] = 1; equipChar(s); SAVE.weapons = { [id]: 0 }; P.cur = 0; P.dashT = P.jumpT = P.conjT = P.magT = 0; P._am = false; P.swim = false; const A = PERS_AN[s];
      const ve = (swing, moving, face) => { P.swing = swing; P._sw = 1; P._at = -9; P.moving = moving; P.face = face; const d = ctx.drawImage, v = []; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage = function (im, ...a) { const m = ctx.getTransform(); if (im === GVIS[id].im) v.push([a[2], a[3], Math.hypot(m.e - P.x, m.f - P.y)]); if (im === SP['w_' + id]) v.push(['antiga']); return d.call(ctx, im, ...a); }; drawPlayer(); delete ctx.drawImage; ctx.restore(); return v; };
      const q = [ve(0, false, 1), ve(0, true, 1), ve(0, false, -1), ve(.1, false, 1)];
      const arma = id === 'gelo' ? q.every(v => !v.length) : q.every(v => v.length === 1 && v[0][0] === q[3][0][0] && v[0][1] === q[3][0][1] && v[0][2] < 16);
      // 0,25 s depois do inicio: o golpe (0,2 s) acabou
      P.swing = 0; P._sw = 0; P._am = false; P.moving = false; P._at = G.t - .25; const volta = jogArte(P) === persImg('d' + s, 0);
      P._am = true; const magia = A.mag.some(i => jogArte(P) === persImg('d' + s, i)); o[id] = { arma, volta, magia }; }
    return o; });
  const ok = !er.length && Object.values(r).every(v => v.arma && v.volta && v.magia); console.log(ok ? 'OK' : 'FALHA', JSON.stringify(r), er.join()); await b.close(); process.exit(ok ? 0 : 1);
})();
