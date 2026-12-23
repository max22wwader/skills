// Etapa 13: nivel da magia aumenta o dano (x1.2 no nivel 5) e nao afeta o ataque corpo a corpo
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const lanca = SPELLS.findIndex(s => s.id === 'lanca');
    const danoCom = (xp) => {
      SAVE.mag = { lanca: xp }; P.en = 100; P.sp = lanca; P.scd = {}; ents.pr = [];
      castSpell();
      const pr = ents.pr.find(x => x.kind === 'lanca');
      return pr ? pr.dmg : null;
    };
    const d1 = danoCom(0), d5 = danoCom(90);
    const mult = d5 / d1;
    const meleeAposCast = SPMULT;
    return { d1, d5, mult: +mult.toFixed(3), spmultAposCast: meleeAposCast };
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.d1 > 0 && Math.abs(r.mult - 1.2) < 0.01 && r.spmultAposCast === 1 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
