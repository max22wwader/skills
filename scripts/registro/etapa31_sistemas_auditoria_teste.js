// Etapa 31: auditoria dos sistemas restantes (magia, animais, agricultura, construcao, forja) e chiado da Safe Zone.
// Guildas nao existem como sistema no jogo (so nomes em docs de NPC): registradas como pendencia de design, nao implementadas.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForTimeout(900); await pg.evaluate(() => startGame()); await pg.waitForTimeout(800);
  const r = await pg.evaluate(() => {
    const out = { ok: {}, detalhes: {}, achados: [] };
    out.ok.magiasComIdENome = SPELLS.every(sp => sp.id && sp.n);
    out.ok.magias21 = SPELLS.filter(m => !m.poder).length === 21 && SPELLS.length === 57 && SPELLS[10].id === 'fenda';
    out.ok.animais3 = Object.keys(ANIM).length === 3;
    out.ok.cercaExiste = typeof buildFence === 'function' && typeof fenceOk === 'function' && typeof openFences === 'function';
    out.ok.agriculturaExiste = typeof farmAct === 'function' && typeof plotNear === 'function' && typeof drawFarm === 'function';
    out.ok.animalAcaoExiste = typeof animalAct === 'function' && typeof animalNear === 'function';
    out.ok.reforjaNoFerreiro = typeof openVillager === 'function' && VIL_PROF.FERREIRO.lv.length === 5;
    // Safe Zone: chiado reduzido, sem alterar outras areas
    WD = safeWorld; G.world = 'hub'; G.scene = 'game';
    const cs = ambCtx();
    out.detalhes.chiadoSafe = cs.crackle;
    out.ok.chiadoSafeBaixo = cs.crackle <= .25 && cs.crackle > 0;
    const taxa = cs.crackle * 2.5 * .25 * 4; // eventos/s aprox. (prob por tick de 0.25s x 4 ticks/s)
    out.detalhes.eventosChiadoPorSeg = +taxa.toFixed(2);
    out.ok.chiadoEventosBaixos = taxa <= .5;
    WD = hubWorld; G.world = 'hub';
    const cv = ambCtx();
    out.ok.outrasAreasIntactas = cv.crackle === undefined;
    out.achados.push('Oscilacao do fogo na Safe Zone (camada fire, LFO 0.9 Hz) nao alterada: avaliar auditivamente.');
    out.achados.push('Guildas: nao existem como sistema no jogo. Decisao de design pendente antes de implementar.');
    return out;
  });
  r.erros = errs.length ? errs : 'nenhum';
  const passou = Object.values(r.ok).every(Boolean) && errs.length === 0;
  console.log(JSON.stringify(r, null, 1));
  await b.close(); process.exit(passou ? 0 : 1);
})();
