// Mede no jogo o cuspe da ra_toxica: alcance, telegrafia, velocidade, dano e recarga. Uso: node scripts/registro/cuspe_teste.js
const path = require('path');
const { chromium } = require('playwright');
const HTML = 'file://' + path.resolve('/home/user/skills', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(HTML); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(1500);
  const res = await p.evaluate(() => {
    const DT = 1 / 60, out = {};
    const run = (dist, secs) => {
      D.floor = 1; ents.en = []; ents.pr = []; ents.hz = []; ents.fx = [];
      P.x = 240; P.y = 150; P.inv = 0; P.hp = 999; P.mhp = 999; P.en = 999;
      const e = mkEnemy('ra_toxica', 240 + dist, 150); e.atk = 99; e.spd = 0; ents.en.push(e);
      const shots = [], tele = []; let t = 0, prevSt = '';
      const push = ents.pr.push.bind(ents.pr);
      ents.pr.push = (...a) => { for (const o of a) if (o.col === '#a6ff3a') shots.push({ t: +t.toFixed(3), v: +Math.hypot(o.vx, o.vy).toFixed(1), dano: o.dmg, vida: o.life }); return push(...a) };
      while (t < secs) {
        P.inv = 0; e.hp = e.mhp; e.x = 240 + dist; e.y = 150;
        if (e.st === 'cuspe' && prevSt !== 'cuspe') tele.push(+t.toFixed(3));
        prevSt = e.st;
        updEnemies(DT); t += DT;
      }
      ents.pr.push = push;
      const tempos = shots.map(s => s.t);
      return { tiros: shots.length, primeiro: tempos[0] ?? null, intervalos: tempos.slice(1).map((x, i) => +(x - tempos[i]).toFixed(2)), velocidade: shots[0]?.v ?? null, dano: shots[0]?.dano ?? null, vida: shots[0]?.vida ?? null, telegrafias: tele.length };
    };
    out.d100 = run(100, 10);
    out.d125 = run(125, 10);
    out.d140 = run(140, 10);
    return out;
  });
  console.log(JSON.stringify(res));
  console.log('erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
