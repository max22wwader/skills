// Etapa 17: uma missao por feitico para alcancar nivel 5 (90 XP), entregue pelo professor da escola
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = { ids: {} };
    const prof = hubWorld.npcs.find(n => n.school === 'natural');
    SAVE.qdone = {}; SAVE.mag = {}; SAVE.coins = 0;
    for (const sc of SCHOOLS) {
      const n = hubWorld.npcs.find(x => x.school === sc.id);
      openProfessor(n);
      out.ids[sc.id] = G.dlg.choices.filter(c => c.l.startsWith('PROXIMA') || c.l.startsWith('RESGATAR')).length;
    }
    // nivel 4 (75 XP) nao libera; nivel 5 (90 XP) libera
    SAVE.mag.obsid = 75; openProfessor(prof);
    out.nv4Resgate = G.dlg.choices.some(c => c.l.startsWith('RESGATAR MESTRE DE MURALHA DE OBSIDIANA'));
    SAVE.mag.obsid = 90; openProfessor(prof);
    const r5 = G.dlg.choices.find(c => c.l.startsWith('RESGATAR MESTRE DE MURALHA DE OBSIDIANA'));
    out.nv5Resgate = !!r5;
    if (r5) r5.f();
    out.moedas = SAVE.coins;
    out.qdone = !!SAVE.qdone.se_lv5_obsid;
    openProfessor(prof);
    out.naoRepete = !G.dlg.choices.some(c => c.l.includes('MESTRE DE MURALHA DE OBSIDIANA') && c.l.startsWith('RESGATAR'));
    G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.nv4Resgate === false && r.nv5Resgate && r.moedas === 80 && r.qdone && r.naoRepete &&
    Object.values(r.ids).every(v => v >= 1) && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
