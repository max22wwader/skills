// Etapa 15: o Vortice do Crepusculo causa dano no nucleo (a cada 0,5 s) e usa o nivel da magia
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    SAVE.skin = 3; // trevas: so Kael
    const vort = SPELLS.findIndex(s => s.id === 'vortice');
    const tick = (xp) => {
      SAVE.mag = { vortice: xp }; P.en = 100; P.sp = vort; P.scd = {}; ents.sv = [];
      castSpell();
      const v = ents.sv[ents.sv.length - 1];
      v.tk = 0; // dispara o tique ja
      const en = { x: v.x + 2, y: v.y, r: 10, hp: 1000, mhp: 1000, dead: false, sp: false, wild: true, act: 0 };
      ents.en = [en];
      const antes = en.hp;
      updSpells(0.01);
      return { mult: v.mult, dano: +(antes - en.hp).toFixed(3) };
    };
    const a = tick(0), c = tick(90);
    return { mult1: a.mult, mult5: c.mult, dano1: a.dano, dano5: c.dano, razao: +(c.dano / a.dano).toFixed(3), spmult: SPMULT };
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.dano1 > 0 && Math.abs(r.razao - 1.2) < 0.02 && r.spmult === 1 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
