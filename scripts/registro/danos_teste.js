// Mede no jogo o dano de contato, tiros de cultista/esqueleto, raízes do treant e projéteis do esporo (confere DANOS.md).
// Uso: node scripts/registro/danos_teste.js
const path = require('path');
const { chromium } = require('playwright');
const HTML = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(HTML); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(1500);
  const res = await p.evaluate(() => {
    const DT = 1 / 60, out = { contato: {}, tiros: {}, raizes: {}, esporo: {} };
    let hurts = [];
    const oHurt = hurtP; window.hurtP = (d, f) => { hurts.push(d); return oHurt(d, f); };
    const place = (type, dist, floor) => {
      D.floor = floor; ents.en = []; ents.pr = []; ents.hz = []; ents.fx = [];
      P.x = 240; P.y = 150; P.inv = 0; P.hp = 999; P.mhp = 999; P.armor = 0; P.en = 999;
      const e = mkEnemy(type, 240 + dist, 150); e.atk = 99; e.spd = 0; e.rooted = 0; ents.en.push(e); return e;
    };
    // 1) dano de contato: monstro encostado (d = r + 3), 1 passo
    for (const k of Object.keys(ED)) {
      if (k === 'boss') continue;
      const e = place(k, ED[k].r + 3, 1); hurts = [];
      P.inv = 0; updEnemies(DT);
      out.contato[k] = { dmgED: ED[k].dmg, recebido: hurts.slice() };
    }
    // 2) tiros de cultista/esqueleto: d=100, 4 s, andar 1 e 2
    for (const [k, fl] of [['cultista', 1], ['cultista', 2], ['esqueleto', 1], ['esqueleto', 2]]) {
      const e = place(k, 100, fl); e.atk = 0.1; e.spd = 0; let n = 0;
      const push = ents.pr.push.bind(ents.pr); ents.pr.push = (...a) => { n += a.length; return push(...a) };
      for (let t = 0; t < 4 * 60; t++) { P.inv = 0; updEnemies(DT); updProj && 0; }
      out.tiros[k + '_andar' + fl] = n; ents.pr.push = push;
    }
    // 3) raízes do treant: andar 1, 2 e 3
    for (const fl of [1, 2, 3]) {
      const e = place('treant', 100, fl); e.atk = 0; let n = 0;
      const push = ents.hz.push.bind(ents.hz); ents.hz.push = (...a) => { n += a.filter(h => h.k === 'root').length; return push(...a) };
      updEnemies(DT); ents.hz.push = push; out.raizes['andar' + fl] = n;
    }
    // 4) esporo: 8 projéteis por disparo
    { const e = place('cogu_esporo', 40, 1); e.atk = 0; let n = 0;
      const push = ents.pr.push.bind(ents.pr); ents.pr.push = (...a) => { n += a.length; return push(...a) };
      for (let t = 0; t < 2 * 60; t++) { P.inv = 0; updEnemies(DT); }
      ents.pr.push = push; out.esporo.projeteis = n; }
    return out;
  });
  console.log(JSON.stringify(res));
  console.log('erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
