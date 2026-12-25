// Captura prints do registro: menu inicial, tela de morte, magias e sprites dos chefes.
// Uso: node scripts/registro/prints.js  (grava em docs/registro/prints)
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const HTML = 'file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html');
const OUT = path.join(ROOT, 'docs', 'registro', 'prints');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const canvas = p.locator('canvas').first();
  fs.mkdirSync(path.join(OUT, 'magias'), { recursive: true });
  await p.goto(HTML); await p.waitForTimeout(1200);
  await canvas.screenshot({ path: path.join(OUT, 'menu_inicial.png') });
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(1500);
  const ids = await p.evaluate(() => SPELLS.map(s => s.id));
  for (let i = 0; i < ids.length; i++) {
    await p.evaluate((i) => { SAVE.skin = CLS.findIndex((_, s) => podeMagia(SPELLS[i].id, s)); P.en = 999; P.inv = 999; P.sp = i; P.cd1 = P.cd2 = P.cd3 = 0;
      ents.en.length = 0; ents.fx.length = 0; ents.sv.length = 0; ents.pr.length = 0;
      ents.en.push(mkEnemy('golem', P.x + 46, P.y)); updCam(); castSpell(); }, i);
    await p.waitForTimeout(420);
    await canvas.screenshot({ path: path.join(OUT, 'magias', `${String(i).padStart(2, '0')}_${ids[i]}.png`) });
  }
  await p.evaluate(() => { P.en = 1; P.inv = 0; playerDie(); });
  await p.waitForTimeout(3500);
  await canvas.screenshot({ path: path.join(OUT, 'tela_morte.png') });
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  const boss = await p.evaluate(() => {
    const out = {};
    const toPng = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0); return c.toDataURL('image/png'); };
    for (const [rk, ri] of [['gelo', 1], ['selva', 2], ['deserto', 3], ['masmorra', 4]]) { G.realm = ri; bossVar(rk); out[rk] = toPng(SP['boss_' + rk][0]); }
    G.realm = 0; out.trama = toPng(SP.boss[0]);
    return out;
  });
  fs.mkdirSync(path.join(OUT, 'chefes'), { recursive: true });
  for (const k in boss) fs.writeFileSync(path.join(OUT, 'chefes', `chefe_${k}.png`), Buffer.from(boss[k].split(',')[1], 'base64'));
  console.log('magias', ids.length, 'chefes', Object.keys(boss).join(','), 'erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
