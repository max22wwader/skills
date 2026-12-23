// Etapa 20: inimigos nao entram em agua (sanguessuga pode); limite diario de venda e sementes por aldeao
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    // tile de agua livre, com terra em volta, longe do jogador
    const tx = 60, ty = 60;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) WD.tiles[(ty + dy) * WD.w + (tx + dx)] = 0;
    WD.solids = WD.solids.filter(q => !(q.x > (tx - 6) * T && q.x < (tx + 6) * T && q.y > (ty - 6) * T && q.y < (ty + 6) * T));
    WD.obs.forEach(o => { if (Math.abs(o.x - tx * T) < 6 * T && Math.abs(o.y - ty * T) < 6 * T) o.dead = true; });
    WD.tiles[ty * WD.w + tx] = 4; out.pintou = tileAt(tx, ty) === 4;
    out.livreAoRedor = !blocked(tx * T + 8 + 20, ty * T + 8, 6, 'p');
    const x = tx * T + 8, y = ty * T + 8;
    out.inimigoBloqueado = blocked(x, y, 6, 'e') === true;
    out.jogadorNaoBloqueado = blocked(x, y, 6, 'p') === false;
    // sanguessuga entra na agua
    const sg = { type: 'sanguessuga', x: x - 20, y, r: 6 };
    moveE(sg, 20, 0, 'e'); out.sanguessugaEntra = sg.x > x - 20;
    // limite de venda: 1 por dia
    const v = vilState({ id: 'teste_vila' });
    v.dia = ''; v.vend = 0; v.sem = 0;
    const k = Object.keys(MATV)[0];
    const toastCount = { n: 0 };
    const d = { npc: { id: 'teste_vila' }, text: '', choices: [], shown: 0, i: 0, sel: 0 };
    SAVE.mats = { [k]: 2 }; const c0 = SAVE.coins;
    vilSell(d, v); const c1 = SAVE.coins;
    SAVE.mats = { [k]: 2 }; vilSell(d, v); const c2 = SAVE.coins;
    out.vendeuPrimeira = c1 > c0; out.bloqueouSegunda = c2 === c1;
    // novo dia libera
    v.dia = 'dia antigo';
    SAVE.mats = { [k]: 2 }; vilSell(d, v); out.novoDiaLibera = SAVE.coins > c2;
    // sementes: 2 por dia
    SAVE.coins = 100; const s0 = SAVE.coins; v.sem = 0; v.dia = new Date().toDateString();
    vilSeeds(d, v); vilSeeds(d, v); const t2 = SAVE.coins;
    vilSeeds(d, v); out.sementesLimite = (t2 === s0 - 12) && SAVE.coins === t2;
    // save antigo sem campos: nao quebra
    const old = vilState({ id: 'antigo_vila' }); delete old.dia; delete old.vend; delete old.sem;
    out.saveAntigoOk = !!vilDia(old) && old.vend === 0;
    G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.pintou && r.inimigoBloqueado && r.jogadorNaoBloqueado && r.sanguessugaEntra &&
    r.vendeuPrimeira && r.bloqueouSegunda && r.novoDiaLibera && r.sementesLimite && r.saveAntigoOk && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
