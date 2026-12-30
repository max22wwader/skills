// Historia: prologo uma vez por save, entrada de reino, falas do chefe, desfecho com escolha; inventario e progresso intactos.
// Uso: node scripts/registro/historia_teste.js
const path = require('path'); const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const er = []; p.on('pageerror', e => er.push(e.message)); const R = {};
  const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), tecla = async k => { await p.keyboard.press(k); await w(150); };
  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html')); await w(2200);
  // save antigo, sem o campo novo: nada muda alem de SAVE.hist
  const foto = () => ev(() => { const s = JSON.parse(JSON.stringify(SAVE)); delete s.hist; delete s._t; delete s.cleared; return JSON.stringify([s.weapons, s.wstash, s.coins, s.skin, s.unl, s.mats, s.qdone, s.potions]); });
  await tecla('Enter'); await w(700); const antes = await foto(), xp = await ev(() => SAVE.cx[SAVE.skin]);
  R.prologoAbre = await ev(() => G.scene === 'play' && !!G.hist && G.hist.pg === HIST.intro);
  const px = await ev(() => [P.x, P.y]); await p.keyboard.down('d'); await w(300); await p.keyboard.up('d'); R.jogoParado = JSON.stringify(px) === JSON.stringify(await ev(() => [P.x, P.y]));
  for (let i = 0; i < 8; i++) { await p.mouse.click(400, 300); await w(110); } R.toqueFecha = await ev(() => !G.hist && SAVE.hist.intro === 1);
  R.vila = await ev(() => { const c = SAVE.cleared, o = []; for (const id in HIST.vila) { const v = new Set(); for (let n = 0; n <= 5; n++) { SAVE.cleared = Object.fromEntries(HREI.slice(0, n).map(k => [k, 1])); v.add(falaVila(id)); } o.push(v.size === 6 && NPCD[id] !== undefined || id === 'dorn'); } SAVE.cleared = c; return o.every(Boolean); });
  // todo texto cabe na tela: caracteres da fonte e largura
  R.fonte = await ev(() => { const T = []; const anda = o => { if (typeof o === 'string') T.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(anda); }; anda(HIST); return T.every(s => /^[A-Z0-9 .,:?!-]+$/.test(s) || ['guardiao', 'livre'].includes(s)); });
  R.falaCabe = await ev(() => Object.values(HIST.reinos).every(r => r.fala.length === 3 && r.fala.every(s => tw(s, 1) < W - 20)));
  await ev(() => { openPortal(); G.dlg.choices[1].f(); }); await w(1500); R.entrada = await ev(() => !!G.hist && SAVE.hist.r.gelo === 1); await tecla('Escape'); await w(1500); R.entrouReino = await ev(() => G.world === 'dungeon' && realm().id === 'gelo' && !G.hist);
  await ev(() => { G.floor = 3; D = makeDungeon(3); enterRoom(D.rooms.findIndex(q => q.type === 'boss')); }); await p.waitForFunction(() => G.falaC, null, { timeout: 15000 }).catch(() => {}); R.falaChefe = await ev(() => !!G.falaC && G.falaC.s === HIST.reinos.gelo.fala[0] && !G.hist);
  await ev(() => { SAVE.cleared = { trama: 1, selva: 1, deserto: 1, masmorra: 1 }; ents.en = []; nextFloor(); }); await w(200); R.vitoria = await ev(() => G.over.kind === 'win' && G.hist.pg.length === 4 && fiosN() === 5);
  await tecla('Escape'); R.escolhaNaoPula = await ev(() => !!G.hist && !!G.hist.pg[G.hist.i][2] && !SAVE.hist.fim);
  await tecla('ArrowRight'); await tecla('Enter'); R.escolha = await ev(() => SAVE.hist.fim === 'livre' && G.hist.pg === HIST.fins.livre); await tecla('Escape'); await w(700);
  R.telaVitoria = await ev(() => !G.hist && G.over && G.over.kind === 'win'); await tecla('Enter'); await w(900); R.voltaBase = await ev(() => G.world === 'hub' && WD.id === 'safe' && !G.over); R.saveIntacto = antes === await foto(); R.xpDoAndar = await ev(() => SAVE.cx[SAVE.skin]) - xp === 8;
  await ev(() => histVitoria('selva')); R.finalUmaVez = await ev(() => G.hist.pg.length === 1); await ev(() => { G.hist = null; });
  await p.reload(); await w(2200); await tecla('Enter'); await w(700); R.naoRepete = await ev(() => G.scene === 'play' && !G.hist && SAVE.hist.fim === 'livre'); R.semErro = !er.length && await ev(() => !(window.__err || []).length);
  const f = Object.keys(R).filter(k => R[k] !== true); console.log(f.length ? 'FALHOU: ' + f.join(', ') + ' ' + er.slice(0, 2) : 'OK ' + Object.keys(R).length + ' checagens'); await b.close(); process.exit(f.length ? 1 : 0);
})();
