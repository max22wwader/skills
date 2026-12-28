// Regressão de inventário: abrir e fechar o painel sem perder itens ou armas, equipar armas
// usáveis, recusar arma inexistente e manter o estado após recarregar. Não altera o jogo.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 1344, height: 756 } })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(URL);
  await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForTimeout(900);
  await pg.evaluate(() => { SAVE.skin = 3; SAVE.weapons = Object.assign({}, SAVE.weapons, { espada_obscura: 0 }); save(); startRun(0); });
  await pg.waitForFunction(() => G.world === 'dungeon' && !G.fade && P && D, null, { timeout: 60000 });
  await pg.evaluate(() => { G.scene = 'play'; G.dlg = null; G.ov = null; G.modal = null; });
  await pg.waitForTimeout(300);
  const snap = () => pg.evaluate(() => JSON.stringify({ itens: SAVE.itens, armas: Object.keys(SAVE.weapons).sort(), owned: owned(), cur: curW() }));
  const antes = JSON.parse(await snap());
  await pg.evaluate(() => { G.modal = 'inv'; });
  await pg.waitForTimeout(300);
  const aberto = await pg.evaluate(() => G.modal === 'inv');
  await pg.evaluate(() => { G.modal = null; });
  await pg.waitForTimeout(200);
  const fechado = JSON.parse(await snap());
  const usaveis = await pg.evaluate(() => owned().filter(id => usavel(id)));
  const trocas = await pg.evaluate((ids) => ids.map(id => ({ id, ok: equipaArma(id), cur: curW() })), usaveis);
  const inexistente = await pg.evaluate(() => { const antes = JSON.stringify(SAVE.weapons); const r = equipaArma('arma_inexistente'); return { r, igual: antes === JSON.stringify(SAVE.weapons) }; });
  await pg.evaluate(() => save());
  await pg.reload(); await pg.waitForTimeout(900);
  const recarregado = await pg.evaluate(() => JSON.stringify({ itens: SAVE.itens, armas: Object.keys(SAVE.weapons).sort() }));
  const r2 = JSON.parse(recarregado);
  await b.close();
  const ok = {
    abriuEFechou: aberto,
    itensIntactosAoFechar: JSON.stringify(antes.itens) === JSON.stringify(fechado.itens),
    armasIntactasAoFechar: JSON.stringify(antes.armas) === JSON.stringify(fechado.armas),
    equiparUsaveis: usaveis.length > 0 && trocas.every(t => t.ok && t.cur === t.id),
    equiparInexistenteRecusa: inexistente.r === false && inexistente.igual,
    persisteNoReload: JSON.stringify(fechado.armas) === JSON.stringify(r2.armas) && JSON.stringify(fechado.itens) === JSON.stringify(r2.itens),
    semErrosDePagina: errs.length === 0,
  };
  const passou = Object.values(ok).every(Boolean);
  console.log(JSON.stringify({ ok, usaveis, erros: errs.slice(0, 2) }, null, 1));
  process.exit(passou ? 0 : 1);
})();
