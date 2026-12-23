// Etapa 28: portas do mundo aberto levam ao interior certo, a saida devolve a posicao de origem, e as paredes do interior bloqueiam.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(800);
  const esperar = ms => pg.waitForTimeout(ms);
  const r = await pg.evaluate(() => {
    const out = { portas: [], erros: [] };
    G.dlg = null; G.retStack = []; G.ret = null;
    if (WD.id !== 'open') { out.erros.push('mundo inicial nao e o aberto: ' + WD.id); return out; }
    out.portas = hubWorld.doors.map(d => d.to);
    return out;
  });
  const alvoPortas = [...r.portas];
  const res = { portas: r.portas, erros: r.erros, saida: [], colisao: null, cadeiaMina: null };
  for (const to of alvoPortas) {
    const d = await pg.evaluate(to => hubWorld.doors.find(q => q.to === to), to);
    // entra pela proximidade real da porta
    await pg.evaluate(d => { WD = hubWorld; P.x = d.x; P.y = d.y; P.vx = P.vy = 0; G.retStack = []; }, d);
    await esperar(700);
    const dentro = await pg.evaluate(() => ({ interior: WD.interior || null, w: WD.w, h: WD.h, px: P.x, py: P.y }));
    const entrou = dentro.interior === to;
    // saida: anda ate a borda inferior do interior
    await pg.evaluate(() => { P.y = (WD.h - 1) * T + 6; P.x = WD.w * T / 2 - 8; });
    await esperar(700);
    const fora = await pg.evaluate(() => ({ interior: WD.interior || null, id: WD.id, px: P.x, py: P.y, stack: G.retStack.length }));
    const voltou = fora.interior === null && fora.id === 'open' && Math.abs(fora.px - d.x) <= 1 && Math.abs(fora.py - (d.y + 14)) <= 1;
    // sem reentrada imediata (saida fica fora do raio de 12 px)
    await esperar(600);
    const semLoop = await pg.evaluate(() => WD.id === 'open' && !WD.interior);
    res.saida.push({ porta: to, entrou, voltou, semLoop, stackFinal: fora.stack });
  }
  // vilas e aldeoes: quantidade e posicoes preservadas (3 vilas, 15 aldeoes vil)
  res.vilas = await pg.evaluate(() => ({
    vilas: typeof villages !== 'undefined' ? villages.length : (hubWorld.villages || []).length,
    aldeoes: hubWorld.npcs.filter(n => n.vil).length,
    posicoes: hubWorld.npcs.filter(n => n.vil).map(n => [n.x, n.y]),
  }));
  // colisao: parede superior do interior bloqueia; centro livre
  await pg.evaluate(d => { WD = hubWorld; P.x = d.x; P.y = d.y; G.retStack = []; }, await pg.evaluate(() => hubWorld.doors.find(q => q.to === 'casa')));
  await esperar(700);
  res.colisao = await pg.evaluate(() => {
    const parede = blocked(8, 8, 4, 'p');
    let livre = null;
    for (let x = 2; x < WD.w - 2 && !livre; x++) { const px = x * T + 8, py = (WD.h - 3) * T + 8; if (!blocked(px, py, 4, 'p')) livre = { px, py } }
    const centroLivre = !!livre && !blocked(livre.px, livre.py, 4, 'p');
    return { paredeSuperiorBloqueia: parede, centroLivre, ponto: livre, interior: WD.interior };
  });
  // cadeia: mina -> mina_fundo -> volta a mina -> volta ao mundo
  await pg.evaluate(() => { WD = hubWorld; const d = hubWorld.doors.find(q => q.to === 'mina'); P.x = d.x; P.y = d.y; G.retStack = []; });
  await esperar(700);
  const aMina = await pg.evaluate(() => WD.interior);
  await pg.evaluate(() => { const d = WD.doors.find(q => q.to === 'mina_fundo'); P.x = d.x; P.y = d.y; });
  await esperar(700);
  const aFundo = await pg.evaluate(() => ({ i: WD.interior, prof: G.retStack.length }));
  await pg.evaluate(() => { P.y = (WD.h - 1) * T + 6; });
  await esperar(700);
  const voltouMina = await pg.evaluate(() => ({ i: WD.interior, prof: G.retStack.length }));
  await pg.evaluate(() => { P.y = (WD.h - 1) * T + 6; });
  await esperar(700);
  const voltouMundo = await pg.evaluate(() => ({ i: WD.interior || null, id: WD.id, prof: G.retStack.length }));
  res.cadeiaMina = { aMina, aFundo, voltouMina, voltouMundo };
  res.erros = errs.length ? errs : 'nenhum';
  const passou = res.saida.every(s => s.entrou && s.voltou && s.semLoop)
    && res.colisao.paredeSuperiorBloqueia && res.colisao.centroLivre
    && aMina === 'mina' && aFundo.i === 'mina_fundo' && aFundo.prof === 2
    && voltouMina.i === 'mina' && voltouMundo.i === null && voltouMundo.prof === 0
    && errs.length === 0 && res.portas.length === 7 && res.vilas.aldeoes === 15;
  console.log(JSON.stringify(res, null, 1));
  await b.close(); process.exit(passou ? 0 : 1);
})();
