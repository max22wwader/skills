// Etapa 38: HUD nas medidas da folha de padroes (grade 672x378); cliques, paginas de armas e magia.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = await pg.evaluate(() => {
    const r = {}, U = 1 / HS;
    const at = (x, y) => { click = { x: x / U, y: y / U }; drawHUD(); const usado = click === null; click = null; return usado; };
    G.modal = null; P.hp = 1; SAVE.potions.hp = 1;
    r.grade = HUW === 672 && HUH === 378;
    r.pocao = at(70, 69) && SAVE.potions.hp === 0;
    r.bag = at(620, 133) && G.modal === 'inv'; G.modal = null;
    r.pausa = at(590, 133) && G.paused; G.paused = false;
    click = { x: 240, y: 135 }; drawHUD(); r.cliqueLivre = !!click && click.x === 240 && click.y === 135; click = null;
    // 7 armas: slots por pagina e setas alcancam todas
    const minhas = WORDER.filter(k => WD_[k].cls === 0); const sv = SAVE.weapons, w0 = G.world; SAVE.weapons = {}; minhas.slice(0, 7).forEach(id => SAVE.weapons[id] = 1);
    P.cur = 0; r.slot2 = at(226 + 19 + 26 + 11, 358) && P.cur === 1;
    const vistos = []; P.cur = 0; for (let i = 0; i < 3; i++) { at(226 + 103, 358); vistos.push(P.cur); }
    r.paginas = vistos.join() === '3,6,0';
    r.todas = true; for (let i = 0; i < WORDER.length; i++) { SAVE.weapons = { [WORDER[i]]: 1 }; SAVE.skin = WD_[WORDER[i]].cls || 0; P.cur = 0; drawHUD(); } SAVE.skin = 0; SAVE.weapons = { cajado_elemental: 0 };
    G.world = 'dungeon'; P.sp = 0; r.magia = at(226 + 112 + 45, 358) && P.sp === 1; // mare: proxima magia do Tecedor
    for (let i = 0; i < SPELLS.length; i++) { P.sp = i; drawHUD(); }
    r.magiaCabe = SPELLS.every(s => { const l = spellLines(s.n); return l.length <= 2 && l.every(t => tw(t) <= 47); });
    P.sp = 0; P.cur = 0; G.world = w0; SAVE.weapons = sv;
    return r;
  });
  await b.close();
  const ok = Object.values(out).every(v => v === true) && !errs.length;
  console.log(JSON.stringify({ ok, ...out, errs })); process.exit(ok ? 0 : 1);
})();
