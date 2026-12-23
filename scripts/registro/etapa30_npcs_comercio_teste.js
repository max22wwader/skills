// Etapa 30: NPCs de vila e comercio. Valida um alquimista por vila, preco real da pocao (30), quarto do taverneiro (10),
// rumores, limites diarios de venda (1/dia) e sementes (2/dia). Registra NPCs sem sprite como ARTE PENDENTE (nao e falha).
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(800);
  const r = await pg.evaluate(() => {
    const out = { ok: {}, detalhes: {}, achados: [] };
    G.dlg = null; G.modal = null; WD = hubWorld;
    const vil = WD.npcs.filter(n => n.vil);
    out.ok.quinzeAldeoes = vil.length === 15;
    const porVila = {};
    for (const n of vil) (porVila[n.village] = porVila[n.village] || []).push(n.prof);
    out.ok.umAlquimistaPorVila = Object.keys(porVila).length === 3 && Object.values(porVila).every(p => p.filter(x => x === 'ALQUIMISTA').length === 1);
    out.ok.umTaverneiroPorVila = Object.values(porVila).every(p => p.filter(x => x === 'TAVERNEIRO').length === 1);
    const alq = vil.find(n => n.prof === 'ALQUIMISTA');
    // preco da pocao: abre o dialogo do alquimista e le a opcao real
    SAVE.coins = 100; SAVE.potions = SAVE.potions || {}; SAVE.potions.hp = 0;
    openVillager(alq);
    const lbl = G.dlg.choices.map(c => c.l);
    out.detalhes.opcoesAlquimista = lbl;
    const pocao = G.dlg.choices.find(c => c.l.startsWith('POCAO DE VIDA'));
    out.ok.pocaoPreco30 = !!pocao && pocao.l === 'POCAO DE VIDA - 30';
    if (pocao) pocao.f();
    out.ok.pocaoCobra30 = SAVE.coins === 70 && SAVE.potions.hp === 1;
    G.dlg = null;
    // taverneiro: quarto custa 10 e recupera vida/energia
    const tav = vil.find(n => n.prof === 'TAVERNEIRO');
    out.ok.rumoresDefinidos = Array.isArray(VIL_PROF.TAVERNEIRO.rumores) && VIL_PROF.TAVERNEIRO.rumores.length > 0;
    openVillager(tav);
    out.ok.quartoLabel10 = G.dlg.choices.some(c => c.l.startsWith('QUARTO - 10'));
    SAVE.coins = 25; P.hp = 1; const vT = vilState(tav); vT.dia = null;
    vilQuarto(G.dlg, vT);
    out.ok.quartoCobra10 = SAVE.coins === 15 && P.hp === P.mhp;
    SAVE.coins = 5; const c0 = SAVE.coins; vilQuarto(G.dlg, vT);
    out.ok.quartoSemMoedas = SAVE.coins === c0;
    G.dlg = null;
    // limites diarios de venda (comerciante) e sementes (fazendeiro)
    const com = vil.find(n => n.prof === 'COMERCIANTE'); const vC = vilState(com); vC.dia = null; vC.vend = 0;
    SAVE.mats = { cobre: 3 }; SAVE.coins = 0; openVillager(com);
    const vendaVal = vilSellValue(vC);
    vilSell(G.dlg, vC);
    const depois1 = SAVE.coins;
    out.ok.vendeUmaVezPorDia = depois1 === vendaVal && vendaVal > 0;
    SAVE.mats = { cobre: 3 }; vilSell(G.dlg, vC);
    out.ok.segundaVendaBloqueada = SAVE.coins === depois1;
    G.dlg = null;
    const faz = vil.find(n => n.prof === 'FAZENDEIRO'); const vF = vilState(faz); vF.dia = null; vF.sem = 0;
    SAVE.coins = 100; openVillager(faz);
    vilSeeds(G.dlg, vF); vilSeeds(G.dlg, vF); const cAntes = SAVE.coins; vilSeeds(G.dlg, vF);
    out.ok.sementesDoisPorDia = vF.sem === 2 && SAVE.coins === cAntes;
    G.dlg = null;
    // pendencia de arte: NPCs de vila sem sprite (mostram ARTE PENDENTE; nao contam como falha)
    const semArte = vil.filter(n => !SP[n.spr]).map(n => n.id);
    out.detalhes.semSpriteVila = semArte.length;
    out.achados.push('NPCs de vila sem sprite (ARTE PENDENTE): ' + semArte.length + ' de 15. Ver docs/ASSETS.md.');
    return out;
  });
  r.erros = errs.length ? errs : 'nenhum';
  const passou = Object.values(r.ok).every(Boolean) && errs.length === 0;
  console.log(JSON.stringify(r, null, 1));
  await b.close(); process.exit(passou ? 0 : 1);
})();
