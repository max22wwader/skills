// Etapa 12: escolas de magia (professores, aulas, nivel por magia, custo com nivel)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    const profs = hubWorld.npcs.filter(n => n.school);
    out.escolas = hubWorld.schools.length; out.professores = profs.length;
    out.emChaoLivre = profs.every(n => { const tx = Math.floor(n.x / T), ty = Math.floor(n.y / T); return hubWorld.tiles[ty * hubWorld.w + tx] === 0 && !(tx < HW && ty < HH) });
    // magias do grimorio: todas cobertas por alguma escola
    const cobertas = new Set(SCHOOLS.flatMap(s => s.spells));
    out.magiasCobertas = SPELLS.every(sp => cobertas.has(sp.id));
    // aula: 30 moedas, cobra 10 e da 5 XP em cada magia da escola
    SAVE.coins = 30; SAVE.mag = {};
    const prof = profs.find(n => n.school === 'elemental');
    openProfessor(prof);
    G.dlg.choices.find(c => c.l.startsWith('ESTUDAR')).f();
    out.moedasAula = SAVE.coins;
    out.xpLanca = magXp('lanca');
    // nivel: 10 XP -> nivel 2; 90 XP -> nivel 5
    SAVE.mag = { lanca: 10 }; const nv2 = magLevel('lanca');
    SAVE.mag = { lanca: 90 }; const nv5 = magLevel('lanca');
    out.nivelDe10 = nv2; out.nivelDe90 = nv5;
    // custo: lanca base 10 -> nivel 5 = round(10*0.84) = 8
    const lanca = SPELLS.find(s => s.id === 'lanca');
    out.custoNv5 = spCost(lanca);
    // lancar no nivel 5 gasta 8 de energia (castSpell na masmorra nao e exigido para o calculo)
    SAVE.mag = { lanca: 90 }; P.en = 100; P.sp = SPELLS.indexOf(lanca); P.scd = {};
    castSpell();
    out.energiaAposLancar = P.en;
    out.xpAposLancar = magXp('lanca');
    G.dlg = null;
    return out;
  });
  await p.waitForTimeout(200);
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.escolas === 3 && r.professores === 3 && r.emChaoLivre && r.magiasCobertas &&
    r.moedasAula === 20 && r.xpLanca === 5 && r.nivelDe10 === 2 && r.nivelDe90 === 5 &&
    r.custoNv5 === 8 && r.energiaAposLancar === 92 && r.xpAposLancar === 90 /* teto MAG_XP_MAX */ && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
