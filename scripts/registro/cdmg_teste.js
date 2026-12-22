// Mede no jogo o dano de contato durante a investida (cdmg) e confirma que o atordoado não causa dano.
// Uso: node scripts/registro/cdmg_teste.js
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
    let tag = '', rec = [];
    const oHurt = hurtP; window.hurtP = (d, f) => { if (d) rec.push([tag, d]); return oHurt(d, f); };
    const tipos = ['orc', 'javali', 'garg', 'besta', 'besouro_minerio', 'besouro_fogo', 'tartaruga_fogo', 'caranguejo_gelo', 'yeti_gelo'];
    for (const k of tipos) {
      D.floor = 1; ents.en = []; ents.pr = []; ents.hz = []; ents.fx = []; rec = [];
      P.x = 240; P.y = 150; P.inv = 0; P.hp = 999; P.mhp = 999; P.en = 999; P.armor = 0;
      const e = mkEnemy(k, 240 - 45, 150); e.atk = 0; ents.en.push(e);
      let t = 0, carga = false, cargaDmg = [], stunDmg = [], cargaT = 0;
      while (t < 6) {
        P.x = 240; P.y = 150; P.inv = 0; e.hp = e.mhp; e.intro = 0;
        tag = e.st || 'normal';
        const antes = rec.length;
        updEnemies(DT); t += DT;
        for (let i = antes; i < rec.length; i++) { const [st, d] = rec[i]; if (st === 'charge') cargaDmg.push(d); if (st === 'stun') stunDmg.push(d); }
        if (e.st === 'charge') { carga = true; cargaT += DT; }
        if (carga && e.st === '' && t > 0.5) break;
      }
      const cdmg = (k === 'tartaruga_fogo' || k === 'yeti_gelo') ? 'orc' : (k === 'besouro_fogo' ? 'besouro_minerio' : k === 'caranguejo_gelo' ? 'javali' : k);
      out[k] = { dano_na_carga: [...new Set(cargaDmg)], dano_no_atordoamento: [...new Set(stunDmg)], dmgED: ED[k].dmg, carga_s: +cargaT.toFixed(2) };
    }
    return out;
  });
  console.log(JSON.stringify(res));
  console.log('erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
