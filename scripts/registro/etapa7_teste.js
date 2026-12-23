// Teste da Etapa 7: animais em curral fechado, alimentacao, producao, reproducao e crescimento.
// Uso: node scripts/registro/etapa7_teste.js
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
  // curral 4x4 em (200..203, 200..203), dentro: (201..202, 201..202)
  await p.evaluate(() => {
    SAVE.mats.madeira = 40; SAVE.animais = []; SAVE.animLivres = { galinha: 2 }; SAVE.racao = 0; SAVE.produtos = {}; SAVE.coins = 200; SAVE.cercas = [];
    const ring = []; for (let x = 200; x <= 203; x++) { ring.push([x, 200], [x, 203]); } for (let y = 201; y <= 202; y++) { ring.push([200, y], [203, y]); }
    ring.forEach(([x, y]) => buildFence(x, y));
    P.x = 201 * T + 8; P.y = 201 * T + 8;
  });
  out.curralArea = await p.evaluate(() => penArea(201, 201));
  await p.keyboard.press('l'); await p.waitForTimeout(150);
  out.soltouGalinha = await p.evaluate(() => SAVE.animais.length);
  await p.evaluate(() => { P.x = 202 * T + 8; P.y = 202 * T + 8; });
  await p.keyboard.press('l'); await p.waitForTimeout(150);
  out.soltouSegunda = await p.evaluate(() => SAVE.animais.length);
  // fica preso no curral por muito tempo
  out.dentroDoCurral = await p.evaluate(() => {
    let fora = 0; for (let i = 0; i < 600; i++) { animalsUpdate(0.5); for (const a of SAVE.animais) if (a.x < 201 * T || a.x > 203 * T || a.y < 201 * T || a.y > 203 * T) fora++; }
    return fora === 0;
  });
  // fome cai e producao chega
  out.fomeDepois = await p.evaluate(() => { animalsUpdate(60); return Math.round(SAVE.animais[0].fome) });
  out.galinhaProntaAdulta = await p.evaluate(() => { SAVE.animais.forEach(a => { a.fome = 100; }); animalsUpdate(31); return SAVE.animais.map(a => a.pronto) });
  // coleta sem racao (E)
  await p.evaluate(() => { P.x = SAVE.animais[0].x; P.y = SAVE.animais[0].y + 4; });
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.coletou = await p.evaluate(() => (SAVE.produtos || {}).ovo || 0);
  // racao e alimentacao
  await p.evaluate(() => { SAVE.racao = 3; SAVE.animais[0].fome = 10; SAVE.animais[0].pronto = false; });
  await p.keyboard.press('e'); await p.waitForTimeout(150);
  out.alimentou = await p.evaluate(() => ({ fome: Math.round(SAVE.animais[0].fome), racao: SAVE.racao }));
  // reproducao: duas adultas com fome e cercadas
  await p.evaluate(() => { SAVE.animais.forEach(a => { a.fome = 100; a.cd = 0; }); for (let i = 0; i < 6; i++) animalsUpdate(2); });
  out.filhotes = await p.evaluate(() => SAVE.animais.filter(a => !a.adulto).length);
  // crescimento
  await p.evaluate(() => { animalsUpdate(ANIM_GROW + 1); });
  out.crescidos = await p.evaluate(() => SAVE.animais.every(a => a.adulto));
  out.limite = await p.evaluate(() => ANIM_MAX);
  out.save = await p.evaluate(() => { save(); const j = JSON.parse(localStorage.getItem(SKEY)); return { animais: (j.animais || []).length, produtos: j.produtos } });
  out.erros = erros.length ? erros : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
