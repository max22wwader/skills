// Teste da mão exclusiva: ferramenta na mão substitui a arma; Q, teclas 1-9 e ataque guardam a ferramenta. Uso: node scripts/registro/etapa2_teste.js
const path = require('path');
const { chromium } = require('playwright');
const HTML = 'file://' + require('path').resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(HTML); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const out = {};
    // garante mundo aberto (hub) e machado com durabilidade
    G.world = 'hub'; WD.id = 'open'; WD.interior = false;
    SAVE.axe = { dur: 30 }; SAVE.weapons = Object.assign({ espada: 0, tocha: 0 }, SAVE.weapons || {}); SAVE.herd = { espada: 1, tocha: 1 }; SAVE.hcls = { [SAVE.skin]: 1 };
    // seleciona a espada
    const o = owned(); P.cur = Math.max(0, o.indexOf('espada'));
    const imgs = [];
    const oDraw = ctx.drawImage.bind(ctx);
    const spy = () => { ctx.drawImage = (img, ...a) => { imgs.push(img); return oDraw(img, ...a) }; };
    const unspy = () => { ctx.drawImage = oDraw };
    const espImg = SP['w_espada'];
    const machImg = SP['w_machado'];
    // 1) só a espada, sem ferramenta
    SAVE.toolSel = null; spy(); drawPlayer(); unspy();
    out.semFerramenta_mostraEspada = imgs.includes(espImg);
    // 2) machado equipado: espada NÃO deve aparecer
    SAVE.toolSel = 'machado'; imgs.length = 0; spy(); drawPlayer(); drawAxe(); unspy();
    out.comMachado_mostraEspada = imgs.includes(espImg);
    out.comMachado_toolInHand = toolInHand();
    out.comMachado_toolSel = SAVE.toolSel;
    return out;
  });
  console.log(JSON.stringify(r));
  // 3) Q devolve o machado (guarda) e a espada volta
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(100);
  const q = await p.evaluate(() => ({ toolSel: SAVE.toolSel, inHand: toolInHand(), arma: curW() }));
  console.log('apos Q', JSON.stringify(q));
  // 4) equipa de novo e troca por tecla numérica
  await p.evaluate(() => { SAVE.toolSel = 'machado'; save(); });
  await p.keyboard.press('Digit1'); await p.waitForTimeout(100);
  console.log('apos 1', JSON.stringify(await p.evaluate(() => ({ toolSel: SAVE.toolSel, arma: curW() }))));
  // 5) ataque com a ferramenta na mão (fora de árvore) guarda a ferramenta
  await p.evaluate(() => { SAVE.toolSel = 'machado'; save(); P.cd = 0; P.en = 999; });
  await p.keyboard.down('KeyJ'); await p.waitForTimeout(150); await p.keyboard.up('KeyJ'); await p.waitForTimeout(100);
  console.log('apos ataque', JSON.stringify(await p.evaluate(() => ({ toolSel: SAVE.toolSel }))));
  console.log('erros:', errs.length ? errs.slice(0, 3) : 'nenhum');
  await b.close();
})();
