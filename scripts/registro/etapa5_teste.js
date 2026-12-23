// Teste da Etapa 5: picareta no mundo aberto, minerio, frutas, durabilidade e save.
// Uso: node scripts/registro/etapa5_teste.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html'));
  await p.waitForTimeout(900);
  await p.evaluate(() => startGame());
  await p.waitForTimeout(500);
  const out = {};
  const perto = (k, i) => p.evaluate(([k, i]) => {
    const v = hubWorld.veins.filter(q => q.k === k)[i];
    P.x = v.tx * T + 8 + 10; P.y = v.ty * T + 8; return v.left;
  }, [k, i]);
  const estado = () => p.evaluate(() => ({ toolSel: SAVE.toolSel, pick: SAVE.pick ? SAVE.pick.dur : null, mats: { ...SAVE.mats }, frutas: SAVE.frutas || 0 }));
  // 1) sem picareta: nao mina
  await p.evaluate(() => { SAVE.pick = undefined; SAVE.toolSel = null; SAVE.coins = 500; });
  await perto('pedra', 0);
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.semPicareta_left = await p.evaluate(() => hubWorld.veins.find(q => q.k === 'pedra').left);
  // 2) compra picareta equipada (simula a loja) e equipa com Y
  await p.evaluate(() => { SAVE.pick = { dur: 30 }; SAVE.toolSel = null; });
  await p.keyboard.press('y'); await p.waitForTimeout(150);
  out.equipadaY = await p.evaluate(() => SAVE.toolSel);
  // 3) minera pedra com picareta
  await perto('pedra', 0);
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.minerou = await p.evaluate(() => ({ left: hubWorld.veins.find(q => q.k === 'pedra').left, dur: SAVE.pick.dur, pedra: SAVE.mats.pedra || 0 }));
  // 4) fruta sem ferramenta
  await p.evaluate(() => { SAVE.toolSel = null; });
  await perto('fruta', 0);
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.fruta = await p.evaluate(() => ({ frutas: SAVE.frutas || 0, left: hubWorld.veins.filter(q => q.k === 'fruta')[0].left }));
  // 5) T troca machado e nao guarda a picareta sem querer
  await p.evaluate(() => { SAVE.axe = { dur: 30 }; SAVE.toolSel = 'picareta'; });
  await p.keyboard.press('t'); await p.waitForTimeout(150);
  out.tTrocaParaMachado = await p.evaluate(() => SAVE.toolSel);
  // 6) quebra da picareta
  await p.evaluate(() => { SAVE.pick = { dur: 1 }; SAVE.toolSel = 'picareta'; });
  await perto('carvao', 0);
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.quebra = await p.evaluate(() => ({ dur: SAVE.pick.dur, toolSel: SAVE.toolSel }));
  // 7) save: a mina e o no minerado ficam gravados por chave do mundo
  out.saveTemChaveOpen = await p.evaluate(() => { save(); return Object.keys(JSON.parse(localStorage.getItem(SKEY)).veins || {}).some(k => k.startsWith('open:')) });
  // 8) mina continua funcionando sem picareta (recurso atual preservado)
  await p.evaluate(() => { SAVE.pick = undefined; SAVE.toolSel = null; });
  await p.evaluate(() => { WD = makeInterior('mina'); resetEnts(); P.x = 5 * T + 8 + 10; P.y = 4 * T + 8; });
  await p.waitForTimeout(200);
  const antes = await p.evaluate(() => WD.veins[0].left);
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.minaSemPicareta = { antes, depois: await p.evaluate(() => WD.veins[0].left) };
  out.erros = erros.length ? erros : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
