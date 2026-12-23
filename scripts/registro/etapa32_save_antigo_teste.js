// Etapa 32 (Fase 6): carregamento de saves antigos. Migra SAVE.produtos (ovos/leite) para SAVE.itens,
// normaliza campos ausentes e nao quebra com save corrompido.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
async function carrega(b, raw) {
  const ctx = await b.newContext(); const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL);
  await pg.evaluate(r => { localStorage.clear(); if (r !== null) localStorage.setItem('aetherion2d_save_v1', r); }, raw);
  await pg.reload(); await pg.waitForTimeout(900);
  const s = await pg.evaluate(() => ({ coins: SAVE.coins, itens: SAVE.itens, produtos: SAVE.produtos === undefined ? 'ausente' : SAVE.produtos, mats: SAVE.mats, skin: SAVE.skin, trees: !!SAVE.trees, unl: !!SAVE.unl, toolSel: SAVE.toolSel, cx: !!SAVE.cx }));
  await ctx.close();
  return { s, errs };
}
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ok = {}, det = {};
  const antigo = JSON.stringify({ coins: 321, produtos: { ovo: 4, leite: 2, la: 1 }, mats: { pedra: 3 }, skin: 7, kills: 9 });
  const a = await carrega(b, antigo);
  ok.antigoCarrega = a.errs.length === 0 && a.s.coins === 321;
  ok.ovosMigrados = a.s.itens.ovos === 4 && a.s.itens.leite === 2;
  ok.produtosLimpos = a.s.produtos === 'ausente' || (a.s.produtos.ovo === undefined && a.s.produtos.leite === undefined);
  ok.laPreservada = a.s.produtos !== 'ausente' && a.s.produtos.la === 1;
  ok.skinNormalizada = a.s.skin === 0;
  ok.camposPadrao = a.s.trees && a.s.unl && a.s.cx && a.s.itens && a.s.mats.pedra === 3;
  det.antigo = a.s;
  const corrompido = await carrega(b, '{isto nao e json');
  ok.corrompidoNaoQuebra = corrompido.errs.length === 0 && corrompido.s.coins === 0;
  det.corrompido = corrompido.s.coins;
  const vazio = await carrega(b, null);
  ok.semSaveNovo = vazio.errs.length === 0 && vazio.s.coins === 0 && vazio.s.itens && Object.keys(vazio.s.itens).length === 0;
  await b.close();
  const passou = Object.values(ok).every(Boolean);
  console.log(JSON.stringify({ ok, detalhes: det }, null, 1));
  process.exit(passou ? 0 : 1);
})();
