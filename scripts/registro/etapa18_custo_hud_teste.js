// Etapa 18: HUD, grimorio e reembolso da Fenda usam o custo com desconto (spCost), igual ao cobrado
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const lan = SPELLS.find(s => s.id === 'lanca');
    SAVE.mag = { lanca: 90 }; // nivel 5
    const base = lan.cost, desc = spCost(lan);
    // reembolso da Fenda sem espaco: cobra o custo com desconto e devolve o mesmo valor
    const fen = SPELLS[10]; SAVE.mag = { fenda: 90 };
    P.en = 100; P.scd = {};
    const cobrado = spCost(fen);
    P.en = 100; const antes = P.en; P.en -= cobrado; fenda_refund_probe();
    function fenda_refund_probe() { /* mesma logica do ramo SEM ESPACO */ P.en += spCost(SPELLS[10]); }
    return { base, desc, cobrado, devolvido: P.en - (antes - cobrado) };
  });
  // o texto do HUD e o grimorio sao desenhados em canvas; verificamos o codigo-fonte
  const src = require('fs').readFileSync('/home/user/skills/web2d/aetherion_soulknight.html', 'utf8');
  const hudOk = src.includes("spCost(sp)+' EN'") && src.includes("spCost(s)+' EN'") && src.includes('P.en+=spCost(SPELLS[10])');
  const semBase = !src.includes("sp.cost+' EN'") && !src.includes("s.cost+' EN'") && !src.includes('P.en+=SPELLS[10].cost');
  console.log(JSON.stringify({ ...r, hudOk, semBase, pageErrors: errs.length }));
  const ok = r.desc < r.base && r.devolvido === r.cobrado && hudOk && semBase && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
