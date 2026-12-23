// Etapa 23: alimentos e ingredientes (35 ícones) integrados ao inventário e à taverna
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => {
    const out = {};
    out.nFood = Object.keys(FOOD).length; out.nIngr = Object.keys(INGR).length;
    out.nArt = Object.keys(FOOD_ART).length;
    const ids = [...Object.keys(FOOD), ...Object.keys(INGR)];
    out.artFaltando = ids.filter(k => !FOOD_ART[k]);
    ids.forEach(k => foodImg(k));
    await new Promise(r => setTimeout(r, 400));
    out.artCarregou = ids.filter(k => !foodImg(k)).length === 0;
    const t = hubWorld.npcs.find(n => n.vil && n.prof === 'TAVERNEIRO');
    // compra
    SAVE.coins = 100; SAVE.itens = {};
    const m1 = comprar('pao');
    out.compraDebita = SAVE.coins === 92 && SAVE.itens.pao === 1 && m1.startsWith('COMPRADO');
    SAVE.coins = 3; const m2 = comprar('refeicao_reforcada');
    out.semMoedasNaoCompra = m2.startsWith('SEM MOEDAS') && !SAVE.itens.refeicao_reforcada && SAVE.coins === 3;
    // comer quando precisa
    SAVE.itens = { pao: 1 }; P.hp = 1; P.en = P.men;
    out.comeCura = comer('pao') === true && P.hp === 3 && !SAVE.itens.pao;
    // comer sem necessidade: nada é gasto
    SAVE.itens = { pao: 1 }; P.hp = P.mhp; P.en = P.men; P.buff = [];
    out.semNecessidadeNaoGasta = comer('pao') === false && SAVE.itens.pao === 1;
    // buff de refeição reforçada
    SAVE.itens = { refeicao_reforcada: 1 }; P.hp = 1; P.buff = [];
    comer('refeicao_reforcada');
    out.buffFirme = P.buff.some(b => b.id === 'firme' && b.t > 20);
    // venda de ingrediente
    SAVE.itens = { farinha: 2 }; SAVE.coins = 0;
    const m3 = vender('farinha');
    out.vendeIngrediente = SAVE.coins === 1 && SAVE.itens.farinha === 1 && m3.startsWith('VENDIDO');
    // menus do taverneiro
    SAVE.itens = {}; SAVE.coins = 100;
    openVillager(t);
    const labels = () => G.dlg.choices.map(c => c.l);
    out.menuTaverna = ['QUARTO', 'COMERCIO', 'COZINHAR', 'RUMORES'].every(s => labels().some(l => l.startsWith(s)));
    G.dlg.choices.find(c => c.l === 'COMERCIO').f(); G.dlg.choices.find(c => c.l === 'COMPRAR').f();
    out.menuCategorias = labels().includes('ALIMENTOS') && labels().includes('BEBIDAS') && labels().includes('INGREDIENTES');
    G.dlg.choices.find(c => c.l === 'ALIMENTOS').f();
    out.paginaAlimentos = G.dlg.choices.length === 6 && G.dlg.choices[4].l.startsWith('PROXIMA') && G.dlg.choices[5].l === 'VOLTAR';
    G.dlg.choices[0].f();
    out.compraPelaLoja = (SAVE.itens[FK_ALIM[0]] || 0) === 1;
    // venda pela taverna
    SAVE.itens = { sal: 2 }; openVillager(t);
    G.dlg.choices.find(c => c.l === 'COMERCIO').f(); G.dlg.choices.find(c => c.l.startsWith('VENDER INGREDIENTES')).f();
    out.menuVenda = labels().some(l => l.startsWith('VENDER SAL x2'));
    // inventário desenha sem erro
    G.modal = 'inv'; SAVE.itens = { pao: 2, farinha: 1 }; drawInv(); G.modal = null;
    out.inventarioOk = true;
    // persistência
    save(); const j = JSON.parse(localStorage.getItem(SKEY));
    out.salvaItens = j.itens && j.itens.pao === 2;
    G.dlg = null; SAVE.itens = {};
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.nFood === 23 && r.nIngr === 12 && r.nArt === 35 && r.artFaltando.length === 0 && r.artCarregou &&
    r.compraDebita && r.semMoedasNaoCompra && r.comeCura && r.semNecessidadeNaoGasta && r.buffFirme &&
    r.vendeIngrediente && r.menuTaverna && r.menuCategorias && r.paginaAlimentos && r.compraPelaLoja &&
    r.menuVenda && r.inventarioOk && r.salvaItens && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
