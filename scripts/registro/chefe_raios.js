// Mede o raio real de acerto do pouso do salto e da explosão de chama do Ashen Weaver. Uso: node scripts/registro/chefe_raios.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file://' + require('path').resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html') + ''); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(1500);
  const res = await p.evaluate(() => {
    const DT = 1 / 60, out = { pousoHit: [], fogoHit: [] };
    const oHurt = hurtP; let hits = 0, hitsAt = 0; window.hurtP = (d, f) => { if (d === 2) hits++; return oHurt(d, f); };
    const boss = () => { ents.en = []; ents.hz = []; ents.pr = []; ents.fx = []; P.en = 999; P.inv = 0; P.hp = 999; P.mhp = 999;
      const e = mkEnemy('boss', 240, 150); e.intro = 0; e.hp = e.mhp; e.ph = 0; e.st = ''; e.atk = 99; e.force = null; ents.en.push(e); return e; };
    // pouso: jogador a distância d do ponto de pouso
    for (let d = 26; d <= 38; d++) {
      const e = boss(); e.force = 'leap'; e.atk = 0; hits = 0; P.x = 240 + d; P.y = 150; let T = 0;
      const lx0 = 240; // ponto de pouso = posição do jogador no momento do ataque; forçamos o alvo
      P.x = 240; P.y = 150; let started = false; hits = 0;
      while (T < 3) { e.hp = e.mhp; P.inv = 0;
        if (!started && e.st === 'leap') { started = true; e.lx = 240; e.ly = 150; }
        if (started && !e.landed) { P.x = 240 + d; P.y = 150; }
        const was = e.landed; updEnemies(DT); updHazards(DT); updProj(DT); updFx(DT); T += DT;
        if (!was && e.landed) { hitsAt = hits; break; } }
      out.pousoHit.push([d, hitsAt > 0]); hitsAt = 0;
    }
    // fogo: marca de explosão com r=20; jogador a distância d
    for (let d = 18; d <= 30; d++) {
      ents.en = []; ents.hz = []; ents.pr = []; ents.fx = []; P.inv = 0; P.x = 240; P.y = 150; hits = 0;
      ents.fx.push({ k: 'tele', x: 240, y: 150, r: 20, t: 0.05, max: 0.05, boom: true, fire: true });
      P.x = 240 + d; let T = 0; while (T < 0.3) { P.inv = 0; updFx(DT); T += DT; }
      out.fogoHit.push([d, hits > 0]);
    }
    const first = (a) => { const f = a.find(x => !x[1]); return f ? f[0] - 1 : null; };
    out.ultimoAcerto_pouso = (() => { const hit = out.pousoHit.filter(x => x[1]).map(x => x[0]); return hit.length ? Math.max(...hit) : null })();
    out.ultimoAcerto_fogo = (() => { const hit = out.fogoHit.filter(x => x[1]).map(x => x[0]); return hit.length ? Math.max(...hit) : null })();
    out.P_r = P.r;
    return out;
  });
  console.log(JSON.stringify(res));
  await b.close();
})();
