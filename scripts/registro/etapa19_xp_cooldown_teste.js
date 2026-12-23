// Etapa 19: Mare e Rel so dao XP de magia quando o feitico realmente e lancado (sem cooldown e com energia)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    const idx = id => SPELLS.findIndex(s => s.id === id);
    // Mare em recarga (cd1 > 0): sem XP
    SAVE.mag = {}; SAVE.mc_elemental = 0; P.en = 100; P.cd1 = 3; P.sp = idx('mare'); castSpell();
    out.xpMareRecarga = magXp('mare'); out.mcMareRecarga = SAVE.mc_elemental;
    // Mare sem energia: sem XP
    SAVE.mag = {}; P.cd1 = 0; P.en = 5; castSpell();
    out.xpMareSemEnergia = magXp('mare');
    // Mare com cooldown livre e energia: XP
    SAVE.mag = {}; P.cd1 = 0; P.en = 100; castSpell();
    out.xpMareOk = magXp('mare');
    // Rel em recarga (cd2 > 0): sem XP
    SAVE.mag = {}; P.cd2 = 2; P.en = 100; P.sp = idx('rel'); castSpell();
    out.xpRelRecarga = magXp('rel');
    // Farm: plantacao e margem nao podem virar lago (tile 4) apos gerar o hub
    out.farmSemAgua = FARM_PLOTS.every(([x, y]) => tileAt(x, y) !== 4);
    // Dialogo de NPC sem retrato nao pode lancar excecao
    const drawOk = (() => { try { G.dlg = { npc: { id: 'x', n: 'TESTE', spr: 'n_inexistente' }, text: 'a', choices: [], i: 0, shown: 0, sel: 0 }; drawDlg(); return true } catch (e) { return false } })();
    out.dialogoSemSprite = drawOk; G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.xpMareRecarga === 0 && r.mcMareRecarga === 0 && r.xpMareSemEnergia === 0 && r.xpMareOk > 0 &&
    r.xpRelRecarga === 0 && r.farmSemAgua && r.dialogoSemSprite && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
