// Teste da Etapa 3: instancias encadeadas com pilha de retorno.
// Uso: node scripts/registro/etapa3_teste.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html'));
  await p.waitForTimeout(1000);
  await p.evaluate(() => startGame());
  await p.waitForTimeout(600);
  const out = {};
  // origem no mundo aberto
  out.origem = await p.evaluate(() => { const r = { id: WD.id, interior: WD.interior || null }; return r; });
  // entra na mina pela porta do mundo (usa a porta real)
  await p.evaluate(() => { const d = WD.doors.find(q => q.to === 'mina'); P.x = d.x; P.y = d.y + 6; });
  await p.waitForTimeout(1600);
  out.naMina = await p.evaluate(() => ({ interior: WD.interior, pilha: (G.retStack || []).length }));
  // anda até a porta da mina profunda
  await p.evaluate(() => { const d = WD.doors.find(q => q.to === 'mina_fundo'); P.x = d.x; P.y = d.y + 2; });
  await p.waitForTimeout(1600);
  out.naMinaProfunda = await p.evaluate(() => ({ interior: WD.interior, pilha: (G.retStack || []).length, veios: WD.veins.length }));
  // sai pela parte de baixo: volta à mina
  await p.evaluate(() => { P.y = (WD.h - 1) * T + 6; });
  await p.waitForTimeout(1600);
  out.voltouMina = await p.evaluate(() => ({ interior: WD.interior, pilha: (G.retStack || []).length }));
  // sai da mina: volta ao mundo na posição de origem
  await p.evaluate(() => { P.y = (WD.h - 1) * T + 6; });
  await p.waitForTimeout(1600);
  out.voltouMundo = await p.evaluate(() => ({ id: WD.id, interior: WD.interior || null, pilha: (G.retStack || []).length }));
  out.erros = erros.length ? erros : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
