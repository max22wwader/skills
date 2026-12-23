// Etapa 16: missoes das escolas (lancamentos por escola e aulas), entregues pelo professor
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    const prof = hubWorld.npcs.find(n => n.school === 'elemental');
    const profNat = hubWorld.npcs.find(n => n.school === 'natural');
    SAVE.qdone = {}; SAVE.mc_elemental = 0; SAVE.mc_natural = 0; SAVE.aulas = 0; SAVE.coins = 0; SAVE.mag = {};
    // 10 lancamentos de magias elementais (lanca) e 1 natural (obsid, nao conta para elemental)
    const lancar = (id) => { P.en = 500; P.sp = SPELLS.findIndex(s => s.id === id); P.scd = {}; ents.pr = []; ents.sv = []; castSpell(); };
    for (let i = 0; i < 10; i++) lancar('lanca');
    lancar('obsid');
    out.contaElemental = SAVE.mc_elemental; out.contaNatural = SAVE.mc_natural;
    // o professor elemental mostra o resgate da primeira missao
    openProfessor(prof);
    const resg = G.dlg.choices.find(c => c.l.startsWith('RESGATAR CHAMAS'));
    out.resgateAparece = !!resg;
    resg.f();
    out.moedasResgate = SAVE.coins;
    out.resgatada = !!SAVE.qdone.se_elem_1;
    // a mesma missao nao aparece de novo
    openProfessor(prof);
    out.resgateDeNovo = G.dlg.choices.some(c => c.l.startsWith('RESGATAR CHAMAS'));
    // professor natural nao mostra missao elemental
    openProfessor(profNat);
    out.naturalVeElemental = G.dlg.choices.some(c => c.l.includes('CHAMAS'));
    // aulas: 3 aulas liberam ALUNO APLICADO
    SAVE.coins = 100; SAVE.mag = {};
    openProfessor(prof);
    for (let i = 0; i < 3; i++) G.dlg.choices.find(c => c.l.startsWith('ESTUDAR')).f();
    out.aulas = SAVE.aulas;
    const alu = G.dlg.choices.find(c => c.l.startsWith('RESGATAR ALUNO'));
    out.alunoAparece = !!alu;
    if (alu) alu.f();
    out.moedasAluno = SAVE.coins;
    G.dlg = null;
    return out;
  });
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.contaElemental === 10 && r.contaNatural === 1 && r.resgateAparece && r.moedasResgate === 40 && r.resgatada &&
    !r.resgateDeNovo && !r.naturalVeElemental && r.aulas === 3 && r.alunoAparece && r.moedasAluno === 100 - 30 + 60 && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
