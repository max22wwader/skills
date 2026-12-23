// Teste de revisão do chefe Ashen Weaver: força cada padrão em cada fase e conta tiros, ondas, marcas e dano.
// Uso: node scripts/registro/chefe_teste.js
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
    const DT = 1 / 60, out = {};
    let C;
    const reset = () => { C = { shotT: [], waveT: [], waveDm: [], hurt: {}, booms: 0 }; };
    reset();
    const oShot = bossShot, oWave = bossWave, oHurt = hurtP;
    window.bossShot = (...a) => { C.shotT.push(+T.toFixed(3)); return oShot(...a); };
    window.bossWave = (...a) => { C.waveT.push(+T.toFixed(3)); return oWave(...a); };
    window.hurtP = (d, f) => { C.hurt[d] = (C.hurt[d] || 0) + 1; return oHurt(d, f); };
    let T = 0;
    function boss(fr, ph) {
      ents.en = []; P.en = 999; P.inv = 0; P.hp = 999; P.mhp = 999; P.dashT = 0; P.x = 240; P.y = 200;
      const e = mkEnemy('boss', 240, 150); e.intro = 0; e.hp = e.mhp * fr; e.ph = ph; e.st = ''; e.atk = 99; e.force = null;
      ents.en.push(e); ents.hz = []; ents.pr = []; ents.fx = []; return e;
    }
    function run(pat, ph, fr, secs) {
      const e = boss(fr, ph); e.force = pat; e.atk = 0; reset(); T = 0; let started = null, boomSeen = 0;
      while (T < secs) {
        if (e.st === '' && e.atk > 50) { /* terminou o padrão: mantém parado */ }
        e.hp = e.mhp * fr; P.inv = 0; P.x = 240; P.y = 200;
        if (started === null && e.st === pat) started = T;
        if (e.st !== '' && e.st !== pat) e.st = e.st; // não deve acontecer
        e.atk = started === null ? 0 : 99;
        boomSeen += ents.fx.filter(f => f.boom && f.t > DT * 0.5 && f.t <= DT * 1.5).length;
        updEnemies(DT); updHazards(DT); updProj(DT); updFx(DT); T += DT;
        if (started === null && e.st === pat) started = T;
        if (!e.st && started !== null) break;
      }
      const shot = C.shotT, wave = C.waveT;
      const fire = ents.hz.filter(h => h.k === 'fire').map(h => [h.r, h.life]);
      const gaps = a => a.slice(1).map((x, i) => +(x - a[i]).toFixed(2));
      const uniq = a => [...new Set(a)];
      return { inicio: started === null ? null : +started.toFixed(2), duracaoObs: +(T - (started || 0)).toFixed(2),
        tiros: shot.length, volleysTiros: uniq(shot).length, intervaloTiros: uniq(gaps(shot)).slice(0, 3),
        ondas: wave.length, intervaloOndas: uniq(gaps(wave)).slice(0, 3), dano: C.hurt, landed: !!e.landed, fogo: fire.slice(0,3), marcas: boomSeen };
    }
    const cases = [['flames', 0, .9, 4], ['flames', 1, .4, 4], ['flames', 2, .2, 4], ['chains', 1, .4, 5.5], ['spiral', 2, .2, 4]];
    for (const [pat, ph, fr, secs] of cases) out[pat + '_f' + (ph + 1)] = run(pat, ph, fr, secs);
    return out;
  });
  console.log(JSON.stringify(res));
  console.log('erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
