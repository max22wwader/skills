// Etapa 22: taverneiro por vila: quarto (descanso completo por moedas), rumores e ganho de XP
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    const tavs = hubWorld.npcs.filter(n => n.vil && n.prof === 'TAVERNEIRO');
    out.tavernas = tavs.length;
    out.umPorVila = ['vila1', 'vila2', 'vila3'].every(v => tavs.filter(n => n.village === v).length === 1);
    const t = tavs[0];
    // quarto: 10 moedas, vida e energia cheias
    P.hp = 1; P.en = 0; SAVE.coins = 25; SAVE.vil = {};
    openVillager(t);
    const q = G.dlg.choices.find(c => c.l.startsWith('QUARTO'));
    out.quartoExiste = !!q;
    q.f();
    out.quartoCurou = P.hp === P.mhp && P.en === P.men;
    out.quartoCobrou = SAVE.coins === 15;
    // sem moedas: nao descansa
    P.hp = 1; SAVE.coins = 5; openVillager(t);
    G.dlg.choices.find(c => c.l.startsWith('QUARTO')).f();
    out.semMoedasNaoCura = P.hp === 1 && SAVE.coins === 5;
    // rumores: fala uma linha do taverneiro
    openVillager(t);
    const rum = G.dlg.choices.find(c => c.l === 'RUMORES');
    out.rumorExiste = !!rum;
    if (rum) rum.f();
    out.rumorFalou = typeof G.dlg.text === 'string' && G.dlg.text.length > 0;
    // ganha XP ao usar o quarto
    const v = vilState(t); const xp0 = v.exp; SAVE.coins = 50; P.hp = 1; openVillager(t);
    G.dlg.choices.find(c => c.l.startsWith('QUARTO')).f();
    out.xpGanhou = vilState(t).exp > xp0;
    G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.tavernas === 3 && r.umPorVila && r.quartoExiste && r.quartoCurou && r.quartoCobrou &&
    r.semMoedasNaoCura && r.rumorExiste && r.rumorFalou && r.xpGanhou && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
