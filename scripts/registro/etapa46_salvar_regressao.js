// Regressão de salvar/carregar: ida e volta de inventário, armas, skin e ordenação,
// e preservação de estado salvo durante a masmorra. Não altera o jogo.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
const estado = pg => pg.evaluate(() => ({
  coins: SAVE.coins, skin: SAVE.skin, ovos: SAVE.itens.ovos, pedra: SAVE.mats.pedra,
  armas: Object.keys(SAVE.weapons).sort(), toolSel: SAVE.toolSel, sortm: SAVE.sortm,
}));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext(); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(URL);
  await pg.evaluate(() => localStorage.clear());
  await pg.reload(); await pg.waitForTimeout(900);
  await pg.evaluate(() => {
    SAVE.coins = 777; SAVE.skin = 3; SAVE.itens = Object.assign({}, SAVE.itens, { ovos: 5, leite: 2 });
    SAVE.mats = Object.assign({}, SAVE.mats, { pedra: 9 });
    SAVE.weapons = Object.assign({}, SAVE.weapons, { espada_obscura: SAVE.weapons.espada_obscura || { n: 1 } });
    SAVE.toolSel = 1; SAVE.sortm = 2; save();
  });
  const antes = await estado(pg);
  const gravado = await pg.evaluate(() => !!localStorage.getItem(SKEY));
  await pg.reload(); await pg.waitForTimeout(900);
  const depois = await estado(pg);
  await pg.evaluate(() => { SAVE.skin = 0; startRun(0); });
  await pg.waitForFunction(() => G.world === 'dungeon' && !G.fade && P && D, null, { timeout: 60000 });
  await pg.evaluate(() => { SAVE.coins += 5; SAVE.itens.ovos += 1; save(); });
  const emRun = await pg.evaluate(() => ({ coins: SAVE.coins, ovos: SAVE.itens.ovos }));
  await pg.reload(); await pg.waitForTimeout(900);
  const runDepois = await pg.evaluate(() => ({ coins: SAVE.coins, ovos: SAVE.itens.ovos }));
  await b.close();
  const ok = {
    salvouNoLocalStorage: gravado,
    idaEVoltaFora: JSON.stringify(antes) === JSON.stringify(depois),
    corridaPreservada: runDepois.coins === emRun.coins && runDepois.ovos === emRun.ovos,
    semErrosDePagina: errs.length === 0,
  };
  const passou = Object.values(ok).every(Boolean);
  console.log(JSON.stringify({ ok, antes, depois, erros: errs.slice(0, 2) }, null, 1));
  process.exit(passou ? 0 : 1);
})();
