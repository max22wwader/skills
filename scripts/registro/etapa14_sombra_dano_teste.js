// Etapa 14: a Sombra (aliado) usa o nivel da magia no dano dos golpes. O Vortice nao causa dano (so puxa), entao nao tem multiplicador.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    SAVE.skin = 3; // trevas: so Kael
    const sombra = SPELLS.findIndex(s => s.id === 'sombra');
    // dano de um golpe do aliado, com e sem nivel 5 (mesmo inimigo, mesmo instante)
    const golpe = (xp) => {
      SAVE.mag = { sombra: xp }; P.en = 100; P.sp = sombra; P.scd = {}; ents.al = [];
      castSpell();
      const al = ents.al[ents.al.length - 1];
      const en = { x: al.x + 4, y: al.y, r: 10, hp: 1000, mhp: 1000, dead: false, sp: false, wild: true, act: 0 };
      ents.en = [en];
      const hpAntes = en.hp;
      al.atk = 0; updSpells(0.01);
      return { mult: al.mult, dano: +(hpAntes - en.hp).toFixed(3) };
    };
    const n1 = golpe(0), n5 = golpe(90);
    return { mult1: n1.mult, mult5: n5.mult, dano1: n1.dano, dano5: n5.dano, razao: +(n5.dano / n1.dano).toFixed(3), spmult: SPMULT };
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.dano1 > 0 && Math.abs(r.razao - 1.2) < 0.02 && r.spmult === 1 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
