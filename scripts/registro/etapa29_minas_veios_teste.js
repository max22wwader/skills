// Etapa 29: veios do mundo aberto (openVeins) mineram com picareta equipada, esgotam, persistem em SAVE.veins e voltam por refreshVeins.
// Registra tambem o comportamento atual da mina interior (sem exigir picareta) como achado, sem assumir que e o desejado.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(800);
  const r = await pg.evaluate(() => {
    const out = { ok: {}, detalhes: {}, achados: [] };
    G.dlg = null; G.modal = null; G.retStack = []; SAVE.veins = {};
    WD = hubWorld; ents.en = ents.en.filter(e => !e.wild);
    out.ok.mundoAberto = WD.id === 'open' && WD.veins && WD.veins.length === 15;
    const pedra = WD.veins.findIndex(v => v.k === 'pedra' && v.left > 0);
    const v = WD.veins[pedra];
    const posVeio = () => { P.x = v.tx * T + 8; P.y = v.ty * T + 8; P.vx = P.vy = 0 };
    const mats = () => SAVE.mats.pedra || 0;
    // 1) com picareta equipada: mina, consome durabilidade, ganha material na faixa de VEIN_DEF
    SAVE.pick = { dur: 5 }; SAVE.toolSel = 'picareta'; SAVE.mats = {}; posVeio();
    const m0 = mats(), d0 = SAVE.pick.dur, l0 = v.left;
    mineOpen();
    const ganho = mats() - m0;
    out.ok.mineraComPicareta = ganho >= VEIN_DEF.pedra.q[0] && ganho <= VEIN_DEF.pedra.q[1] + 1;
    out.ok.gastaDurabilidade = SAVE.pick.dur === d0 - 1;
    out.ok.esgotaUmaUnidade = v.left === l0 - 1;
    out.detalhes.ganho = ganho;
    out.ok.salvaVeio = SAVE.veins['open:' + pedra] && SAVE.veins['open:' + pedra].left === v.left;
    // 2) sem picareta equipada: nao mina
    SAVE.toolSel = null; const m1 = mats(), d1 = SAVE.pick.dur, l1 = v.left; posVeio(); mineOpen();
    out.ok.semEquiparNaoMina = mats() === m1 && SAVE.pick.dur === d1 && v.left === l1;
    out.detalhes.msgSemEquipar = G.msg && G.msg.s;
    // 3) sem nenhuma picareta: nao mina
    SAVE.toolSel = 'picareta'; const pk = SAVE.pick; SAVE.pick = null; posVeio(); mineOpen();
    out.ok.semPicaretaNaoMina = mats() === m1 && v.left === l1;
    SAVE.pick = pk;
    // 4) picareta quebrada: nao mina e avisa
    SAVE.pick.dur = 0; SAVE.toolSel = 'picareta'; posVeio(); mineOpen();
    out.ok.quebradaNaoMina = mats() === m1 && v.left === l1;
    out.detalhes.msgQuebrada = G.msg && G.msg.s;
    // 5) esgotamento: left chega a 0, veio some de veinNear e nao gera mais material
    SAVE.pick.dur = 9; SAVE.toolSel = 'picareta'; v.left = 1; posVeio(); mineOpen();
    const esgotou = v.left === 0 && veinNear() !== v;
    const mEsg = mats(); mineOpen();
    out.ok.esgotado = esgotou && mats() === mEsg;
    // 6) reaparecimento: passado o resp, refreshVeins restaura left = max
    v.t = Date.now() - (v.resp || VEIN_RESPAWN) - 1000; refreshVeins();
    out.ok.reaparece = v.left === v.max;
    // 7) persistencia: openVeins relê SAVE.veins (esgotado restaura esgotado)
    v.left = 0; v.t = Date.now(); SAVE.veins['open:' + pedra] = { left: 0, t: v.t };
    openVeins(WD); const v2 = WD.veins[pedra];
    out.ok.persiste = v2.left === 0;
    // 8) mina interior (cadeia ja validada na etapa 28): veios funcionam; achado: nao exige picareta
    WD = makeInterior('mina'); SAVE.pick = null; SAVE.toolSel = null;
    const iv = WD.veins.findIndex(q => q.k === 'pedra' && q.left > 0), vi = WD.veins[iv];
    P.x = vi.tx * T + 8; P.y = vi.ty * T + 8; const mi0 = mats(); mineOpen();
    out.ok.minaSemPicaretaNaoMina = mats() === mi0 && vi.left > 0;
    SAVE.pick = { dur: 3 }; SAVE.toolSel = 'picareta'; const mi1 = mats(), di1 = SAVE.pick.dur, li1 = vi.left;
    P.x = vi.tx * T + 8; P.y = vi.ty * T + 8; mineOpen();
    out.ok.minaComPicareta = mats() > mi1 && SAVE.pick.dur === di1 - 1 && vi.left === li1 - 1;
    out.detalhes.minaDurabilidade = SAVE.pick.dur;
    WD = hubWorld;
    return out;
  });
  // 9) entrada real pelo teclado: E perto de veio com picareta equipada
  await pg.evaluate(() => { WD = hubWorld; SAVE.pick = { dur: 5 }; SAVE.toolSel = 'picareta'; SAVE.mats = {}; const v = WD.veins.find(q => q.k === 'pedra' && q.left > 0); P.x = v.tx * T + 8; P.y = v.ty * T + 8; P.vx = P.vy = 0; window.__v = v; });
  await pg.keyboard.press('e'); await pg.waitForTimeout(300);
  r.ok.teclaE = await pg.evaluate(() => (SAVE.mats.pedra || 0) > 0 && SAVE.pick.dur === 4);
  // 10) tecla E dentro da mina: sem picareta nao minera; com picareta equipada minera
  r.ok.teclaEMinaSemPicareta = await pg.evaluate(() => {
    WD = makeInterior('mina'); SAVE.pick = null; SAVE.toolSel = null; SAVE.mats = {};
    const v = WD.veins.find(q => q.k === 'pedra' && q.left > 0); P.x = v.tx * T + 8; P.y = v.ty * T + 8; P.vx = P.vy = 0; window.__mv = v; return true;
  });
  await pg.keyboard.press('e'); await pg.waitForTimeout(300);
  r.ok.teclaEMinaSemPicareta = await pg.evaluate(() => !(SAVE.mats.pedra > 0) && window.__mv.left > 0);
  await pg.evaluate(() => { SAVE.pick = { dur: 5 }; SAVE.toolSel = 'picareta'; });
  await pg.keyboard.press('e'); await pg.waitForTimeout(300);
  r.ok.teclaEMinaComPicareta = await pg.evaluate(() => (SAVE.mats.pedra || 0) > 0 && SAVE.pick.dur === 4);
  r.erros = errs.length ? errs : 'nenhum';
  const passou = Object.values(r.ok).every(Boolean) && errs.length === 0;
  console.log(JSON.stringify(r, null, 1));
  await b.close(); process.exit(passou ? 0 : 1);
})();
