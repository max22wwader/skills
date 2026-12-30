// Coleta: tudo que cai no chao entra no save ao encostar, com os seis personagens. Arma de outra classe vai para a bolsa, sem poder equipar.
const { chromium } = require('playwright'), path = require('path');
const URL_J = 'file://' + path.resolve(__dirname, '../../web2d/aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), erros = [];
  p.on('pageerror', e => erros.push(e.message)); await p.goto(URL_J); await p.waitForFunction(() => SAVE_READY); await p.evaluate(() => startGame()); await p.waitForFunction(() => P && !G.fade, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const f = [], ok = (c, m) => { if (!c) f.push(m) };
    G.paused = true;
    const novo = s => { SAVE.skin = s; SAVE.weapons = { [CLS[s].ini]: 0 }; SAVE.wstash = {}; SAVE.herd = {}; SAVE.achou = {}; SAVE.ini = { [s]: 1 }; ents.dr.length = 0; G.loot = []; P.cur = 0 };
    const cai = (k, m) => { ents.dr.length = 0; drop(P.x + 6, P.y, k, m); for (let i = 0; i < 180 && ents.dr.length; i++) updDrops(1 / 60); return ents.dr.length === 0 };
    for (let s = 0; s < 6; s++) {
      novo(s); const n = CLS[s].id, m = SAVE.coins; ok(cai('coin') && SAVE.coins === m + 1, n + ': moeda');
      const hp = SAVE.potions.hp, en = SAVE.potions.en; ok(cai('pHP') && SAVE.potions.hp === hp + 1, n + ': pocao de vida'); ok(cai('pEN') && SAVE.potions.en === en + 1, n + ': pocao de energia'); ok(cai('orb'), n + ': orbe');
      const mt = Object.keys(MATN)[0], q = SAVE.mats[mt] || 0; ok(cai('mat', mt) && SAVE.mats[mt] === q + 1, n + ': material');
      for (let c = 0; c < 6; c++) { novo(s); const id = WORDER.find(k => WD_[k].cls === c && k !== CLS[c].ini), mao = curW();
        ok(cai('wpn', id) && hasW(id), n + ' nao pegou arma de ' + CLS[c].id); ok(bolsa().includes(id), n + ': arma de ' + CLS[c].id + ' fora da bolsa'); ok(curW() === mao, n + ': trocou a arma da mao');
        if (c !== s) { ok(!usavel(id) && equipaArma(id) === false && curW() === mao, n + ': equipou arma de ' + CLS[c].id); drawInv(); drawLoot();
          SAVE.skin = c; garanteInicial(); ok(owned().includes(id) && owned().includes(CLS[c].ini), CLS[c].id + ': sem a arma achada ou sem a inicial'); SAVE.skin = s;
          ok(!bolsa().includes(id), n + ': ainda ve a arma ja entregue a ' + CLS[c].id) } }
    }
    novo(2); SAVE.weapons = {}; garanteInicial(); ok(curW() === CLS[2].ini, 'sem arma nenhuma recebe a inicial de novo');
    // guardar e retirar do bau de armas; vender
    novo(1); const x = WORDER.find(k => WD_[k].cls === 3 && k !== CLS[3].ini); cai('wpn', x); G.bs = [bolsa().indexOf(x), 0]; G.bf = 0; bauMove(); ok(bauList().includes(x) && !bolsa().includes(x), 'guardar no bau');
    G.bf = 1; G.bs = [0, bauList().indexOf(x)]; bauMove(); ok(bolsa().includes(x), 'retirar do bau'); const m = SAVE.coins; discardW(x); discardW(x); ok(!hasW(x) && SAVE.coins > m, 'vender');
    // arma repetida vira moedas; save antigo sem o campo novo continua valendo
    novo(1); cai('wpn', x); const m2 = SAVE.coins; ok(cai('wpn', x) && SAVE.coins > m2, 'repetida vira moedas');
    novo(1); delete SAVE.achou; ok(bolsa().join() === 'fogo' && cai('wpn', x) && bolsa().includes(x), 'save antigo');
    return f });
  await b.close(); const f = [...r, ...erros]; console.log(f.length ? 'FALHOU ' + f.length + '\n' + f.slice(0, 12).join('\n') : 'APROVADO'); process.exit(f.length ? 1 : 0);
})();
