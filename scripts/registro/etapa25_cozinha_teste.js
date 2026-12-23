// Etapa 25: cozinha e receitas no taverneiro (COZINHAR). Consumo de SAVE.itens, bloqueio, persistencia, equilibrio.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(500);
  const out = {};
  out.equilibrio = await pg.evaluate(() => Object.keys(REC).filter(k => {
    const cust = Object.entries(REC[k].ing).reduce((t, [i, q]) => t + INFO(i).pr * q, 0);
    return !(cust < FOOD[k].pr);
  }));
  out.comEstoque = await pg.evaluate(() => {
    SAVE.itens = { farinha: 2, sal: 1 }; const r = cozinhar('pao');
    return { r, pao: SAVE.itens.pao, farinha: SAVE.itens.farinha, sal: SAVE.itens.sal };
  });
  out.semEstoque = await pg.evaluate(() => {
    SAVE.itens = { farinha: 1 }; const r = cozinhar('pao');
    return { r, farinha: SAVE.itens.farinha, pao: SAVE.itens.pao || 0 };
  });
  out.persiste = await pg.evaluate(() => { SAVE.itens = { farinha: 1, sal: 1 }; cozinhar('pao'); save(); return JSON.parse(localStorage.getItem(SKEY)).itens.pao });
  out.menu = await pg.evaluate(() => {
    SAVE.itens = { agua: 1, ervas_culinarias: 1 };
    const t = hubWorld.npcs.find(n => n.vil && n.prof === 'TAVERNEIRO');
    openVillager(t); G.dlg.choices.find(c => c.l.startsWith('COZINHAR')).f();
        let chaEntry = null;
    for (let i = 0; i < 6 && !chaEntry; i++) {
      chaEntry = G.dlg.choices.find(c => c.l.startsWith(INFO('cha').n + ' '));
      if (!chaEntry) G.dlg.choices.find(c => c.l.startsWith('PROXIMA')).f();
    }
    chaEntry.f(); const msg = G.dlg.text;
    return { temCha: !!chaEntry, msg, cha: SAVE.itens.cha || 0 };
  });
  out.erros = errs.length ? errs : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  const ok = out.equilibrio.length === 0 && out.comEstoque.r.startsWith('COZINHADO') && out.comEstoque.pao === 1 &&
    out.comEstoque.farinha === 1 && (out.comEstoque.sal || 0) === 0 && out.semEstoque.r.startsWith('FALTA') &&
    out.semEstoque.farinha === 1 && out.semEstoque.pao === 0 && out.persiste === 1 && out.menu.temCha &&
    out.menu.msg.startsWith('COZINHADO') && out.menu.cha === 1 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
