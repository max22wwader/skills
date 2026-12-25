// Etapa 21: o alquimista antigo (NPC fixo) foi substituido pelo aldeao alquimista, um por vila, que vende pocao de vida
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    // voltou a Vila a pedido do autor (etapa 45), com o dialogo original
    out.npcDaVila = hubWorld.npcs.filter(n => n.id === 'alquimista').length === 1;
    out.alquimistasAldeoes = hubWorld.npcs.filter(n => n.vil && n.prof === 'ALQUIMISTA').length;
    out.umPorVila = ['vila1', 'vila2', 'vila3'].every(v => hubWorld.npcs.filter(n => n.village === v && n.prof === 'ALQUIMISTA').length === 1);
    // compra pela aldeao: 30 moedas por 1 pocao de vida
    const al = hubWorld.npcs.find(n => n.prof === 'ALQUIMISTA');
    SAVE.coins = 100; SAVE.potions = { hp: 0, en: 0 };
    openVillager(al);
    const c = G.dlg.choices.find(x => x.l === 'POCAO DE VIDA - 30');
    out.opcaoExiste = !!c;
    if (c) c.f();
    out.comprou = SAVE.potions.hp === 1 && SAVE.coins === 70;
    G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.npcDaVila && r.alquimistasAldeoes === 3 && r.umPorVila && r.opcaoExiste && r.comprou && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
