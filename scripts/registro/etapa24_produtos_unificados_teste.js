// Etapa 24: ovos e leite dos animais usam SAVE.itens (estoque unico); migracao de saves antigos; venda na taverna
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const errs = [];
  // A) save antigo com produtos legados: migra ao carregar
  const ctxA = await b.newContext({ viewport: { width: 960, height: 540 } });
  const pa = await ctxA.newPage(); pa.on('pageerror', e => errs.push(String(e)));
  await pa.goto(URL);
  await pa.evaluate(() => { localStorage.setItem(SKEY, JSON.stringify({ coins: 5, produtos: { ovo: 3, leite: 2, la: 4 } })); });
  await pa.reload(); await pa.waitForTimeout(900);
  const A = await pa.evaluate(() => ({ ovos: SAVE.itens.ovos, leite: SAVE.itens.leite, produtos: SAVE.produtos }));
  // B) produtos so com ovo/leite: campo removido
  await pa.evaluate(() => { localStorage.setItem(SKEY, JSON.stringify({ coins: 5, produtos: { ovo: 1, leite: 1 }, itens: { ovos: 2 } })); });
  await pa.reload(); await pa.waitForTimeout(900);
  const B = await pa.evaluate(() => ({ ovos: SAVE.itens.ovos, leite: SAVE.itens.leite, produtos: SAVE.produtos === undefined ? 'removido' : SAVE.produtos }));
  // C) coleta de galinha e vaca vai para SAVE.itens; venda na taverna
  await pa.evaluate(() => startGame()); await pa.waitForTimeout(500);
  const C = await pa.evaluate(() => {
    SAVE.itens = {}; SAVE.produtos = {}; SAVE.coins = 0; SAVE.animais = [];
    const a = { sp: 'galinha', x: 300, y: 300, fome: 100, idade: 99, adulto: true, prod: 30, pronto: true, cd: 0, wt: 0, tx: 300, ty: 300 };
    const v = { sp: 'vaca', x: 300, y: 300, fome: 100, idade: 99, adulto: true, prod: 45, pronto: true, cd: 0, wt: 0, tx: 300, ty: 300 };
    SAVE.animais.push(a, v);
    const pickFn = animalNear; window.animalNear = () => a; animalAct(); window.animalNear = () => v; animalAct();
    window.animalNear = pickFn;
    const r = { ovos: SAVE.itens.ovos, leite: SAVE.itens.leite, produtos: SAVE.produtos };
    // venda pela taverna
    const t = hubWorld.npcs.find(n => n.vil && n.prof === 'TAVERNEIRO');
    openVillager(t);
    G.dlg.choices.find(c => c.l === 'COMERCIO').f(); G.dlg.choices.find(c => c.l.startsWith('VENDER INGREDIENTES')).f();
    const venda = G.dlg.choices.find(c => c.l.startsWith('VENDER OVOS'));
    r.menuVendeOvos = !!venda;
    venda.f();
    r.moedasAposVenda = SAVE.coins; r.ovosAposVenda = SAVE.itens.ovos;
    G.dlg = null;
    return r;
  });
  // D) regressao de salvamento: produtos nao reaparecem depois de salvar
  const D = await pa.evaluate(() => { save(); const j = JSON.parse(localStorage.getItem(SKEY)); return { semLegado: !j.produtos || (!j.produtos.ovo && !j.produtos.leite), ovos: j.itens.ovos } });
  console.log(JSON.stringify({ A, B, C, D, erros: errs.length }));
  const ok = A.ovos === 3 && A.leite === 2 && A.produtos && A.produtos.la === 4 && !A.produtos.ovo && !A.produtos.leite &&
    B.ovos === 3 && B.leite === 1 && B.produtos === 'removido' &&
    C.ovos === 1 && C.leite === 1 && C.menuVendeOvos && C.moedasAposVenda === 1 && C.ovosAposVenda === undefined &&
    D.semLegado && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
