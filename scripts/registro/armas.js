// Captura cada arma em uso (no meio do golpe) em docs/registro/prints/armas/<id>.png.
// Uso: node scripts/registro/armas.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'registro', 'prints', 'armas');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const canvas = p.locator('canvas').first();
  fs.mkdirSync(OUT, { recursive: true });
  await p.goto('file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(1500);
  const ids = await p.evaluate(() => WORDER.slice());
  await p.evaluate(() => { for (const id of WORDER) SAVE.weapons[id] = SAVE.weapons[id] || 1; });
  for (const id of ids) {
    await p.evaluate((id) => {
      SAVE.skin = WD_[id].cls ?? 0; if (WD_[id].cls === undefined) { SAVE.herd = { [id]: 1 }; SAVE.hcls = { 0: 1 }; WD_[id].cls = 0; }
      P.en = 999; P.inv = 999; P.cd = 0; ents.en.length = 0; ents.fx.length = 0; ents.pa.length = 0;
      P.cur = owned().indexOf(id); P.aim = 0;
      ents.en.push(mkEnemy('golem', P.x + 40, P.y)); updCam(); fire();
    }, id);
    await p.waitForTimeout(90);
    await canvas.screenshot({ path: path.join(OUT, id + '.png') });
  }
  console.log('armas', ids.length, 'erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
