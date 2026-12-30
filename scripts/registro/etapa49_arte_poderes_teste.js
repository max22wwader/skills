// Etapa 49: arte dos 36 poderes. Confere icones, folhas, quadros, lugar e area do efeito, trajetoria, fim dos efeitos, dica, previa e combate cheio.
// Uso: node etapa49_arte_poderes_teste.js [arquivo.html]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const raiz = path.resolve(__dirname, '../..'), arq = path.resolve(process.argv[2] || path.join(raiz, 'web2d/aetherion_soulknight.html'));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1344, height: 756 } }), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + arq); await p.waitForFunction(() => SAVE_READY); await p.evaluate(() => startGame()); await p.waitForFunction(() => P && !G.fade, null, { timeout: 60000 });
  await p.evaluate(async () => { updPlay = () => {}; for (let s = 0; s < 6; s++) arteClasse(s); await Promise.all([...Object.values(PAI), ...Object.values(PICO)].map(i => i.decode())); });
  const out = await p.evaluate(() => {
    const r = {}, falhas = []; window.__err = [];
    G.realm = 0; D = makeDungeon(1); enterRoom(0); WD.obs.length = 0; G.world = 'dungeon';
    const zera = s => { SAVE.skin = s; SAVE.weapons = {}; SAVE.wstash = {}; SAVE.mag = {}; SAVE.cx = {}; for (const k in ents) ents[k].length = 0; P = newPlayer(208, 112); P.aim = 0; P.scd = {}; P.en = 200; };
    const alvo = (dx, dy = 0) => { const e = Object.assign(mkEnemy('golem', P.x + dx, P.y + dy), { hp: 1e6, mhp: 1e6 }); ents.en.push(e); return e; };
    const passo = dt => { updProj(dt); updSpells(dt); updFx(dt); };
    // folhas: 36 icones unicos, tamanho exato, todos os quadros com desenho e nenhum tocando a emenda
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), vistos = new Set();
    for (const q of PODERES) {
      const A = PA[q.id], im = PAI[q.id], ic = window.PODERES_ICO[q.id];
      if (!A || !ic || vistos.has(ic)) { falhas.push(q.id + ' icone'); continue; } vistos.add(ic);
      if (im.width !== A.w * A.n || im.height !== A.h) falhas.push(q.id + ' tamanho da folha');
      const F = A.fases; if (F.surge[1] < 3 || F.ciclo[1] < 4 || F.impacto[1] < 3 || F.fim[1] < 3 || Object.values(F).reduce((s, f) => s + f[1], 0) !== A.n) falhas.push(q.id + ' fases');
      c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
      let transp = false; for (let f = 0; f < A.n; f++) { let n = 0; for (let y = 0; y < A.h; y++) for (let x = f * A.w; x < (f + 1) * A.w; x++) if (d[(y * c.width + x) * 4 + 3] > 0) n++; if (n < 12) falhas.push(q.id + ' quadro vazio ' + f); if (n < A.w * A.h * .9) transp = true; }
      if (!transp) falhas.push(q.id + ' sem transparencia');
    }
    r.folhas = !falhas.length;
    // ficha igual ao que o motor faz: alcance do tiro, raio do aviso ou do campo, custo de cada fase
    const f2 = []; for (const q of PODERES) {
      zera(q.cls); if (FICHA[q.id][0] !== 'eu' && q.id !== 'void_blink' && q.id !== 'dark_step') alvo(40); lancaMagia(q.id); const [f, alc, raio] = FICHA[q.id], S = ents.sv.filter(v => v.k === 'aviso' || v.k === 'campo');
      if (!S.length) f2.push(q.id + ' sem aviso no solo');
      if (f === 'linha' && !S.some(v => v.forma === 'linha' && (q.tipo === 'mobilidade' || Math.abs(v.L * VS - alc) < 1))) if (q.id !== 'void_blink') f2.push(q.id + ' alcance');
      if (f === 'cone' && !S.some(v => v.forma === 'cone' && Math.abs(v.r * VS - alc) < 1 && v.arc === raio)) f2.push(q.id + ' cone');
      if ((f === 'alvo' || f === 'eu') && !S.some(v => !v.forma && Math.abs(v.r * VS - raio) < (raio <= 50 ? 5 : 1)) && q.id !== 'ember_meteor') f2.push(q.id + ' raio');
      if (f === 'alvo' && q.id !== 'ember_meteor' && !S.some(v => Math.hypot(v.x - P.x - 40, v.y - P.y) < 1)) f2.push(q.id + ' fora do alvo');
      // a arma flutuante so aparece em quem nao tem a arma desenhada no corpo
      if (ents.fx.some(v => v.k === 'arte' && v.id === 'conj' + q.cls) === corpoComArma()) f2.push(q.id + (corpoComArma() ? ' arma duplicada' : ' sem conjuracao'));
      if (!corpoComArma()) { const vis = () => { const L = [], o = CP.drawImage; CP.drawImage = function (im, ...z) { if (this === ctx) L.push(im); return o.call(this, im, ...z); }; try { drawPlayer(); } finally { CP.drawImage = o; } return L.includes(SP['w_' + curW()]) || L.some(i => GVIS[curW()] && i === GVIS[curW()].im); }; const g = G.t; if (vis()) f2.push(q.id + ' duas armas'); G.t = P.conjT + .01; const sw = P.swing; P.swing = 0; if (!vis()) f2.push(q.id + ' arma da mao nao voltou'); P.swing = sw; G.t = g; }
      if (!ents.pr.every(v => v.team !== 'p' || v.art === q.id)) f2.push(q.id + ' tiro sem arte');
      // toda arte usada e da propria classe (o Tecedor usa os impactos do proprio projetil)
      let usou = false; for (let i = 0; i < 480; i++) { passo(1 / 60); for (const v of [...ents.sv, ...ents.fx]) { if (v.k === 'arte') { usou = usou || v.id === q.id; const dono = PODERES.find(z => z.id === v.id); if (dono && dono.cls !== q.cls) f2.push(q.id + ' arte de outra classe'); } } if (ents.pr.some(v => v.art === q.id)) usou = true; if (i % 24 === 0) { drawWorld(); drawHUD(); } }
      if (!usou && !S.some(v => v.k === 'campo')) f2.push(q.id + ' arte nao apareceu');
      ents.en.length = 0; if (ents.sv.length || ents.pr.length || ents.fx.length || ents.pa.length) f2.push(q.id + ' sobrou efeito ' + [ents.sv.length, ents.pr.length, ents.fx.length, ents.pa.length]);
    }
    // sem inimigo por perto nao ha faisca de golpe: nenhum desenho antigo pode aparecer
    for (const q of PODERES) { zera(q.cls); lancaMagia(q.id); let v = false; for (let i = 0; i < 300; i++) { passo(1 / 60); v = v || ents.fx.some(f => f.k === 'anim' || f.k === 'sheet'); } if (v) f2.push(q.id + ' efeito antigo'); }
    r.motor = !f2.length; falhas.push(...new Set(f2));
    // tiro segue a mira e o desenho acompanha (tambem para a esquerda)
    zera(2); P.aim = 2.4; lancaMagia('frost_lance'); { const t = ents.pr[0], x = t.x, y = t.y; updProj(.1); r.trajetoria = Math.abs(Math.atan2(t.y - y, t.x - x) - 2.4) < .01; const di = CP.drawImage; let n = 0; CP.drawImage = function (im, ...v) { if (im === PAI.frost_lance) n++; return di.call(this, im, ...v); }; ctx.save(); drawProj(); ctx.restore(); CP.drawImage = di; r.tiroDesenhado = n === 1; }
    // rodizio do Tecedor: fogo, agua, terra e ar com quadros proprios
    zera(0); { const v = new Set(); for (let i = 0; i < 4; i++) { P.scd = {}; P.en = 100; ents.pr.length = 0; lancaMagia('elem_projectile'); v.add(ents.pr[0].qd.join() + ents.pr[0].elem); } r.rodizio = v.size === 4; }
    // escudo: a bolha some quando a absorcao acaba
    zera(4); lancaMagia('light_shield'); { const s = ents.sv.find(v => v.k === 'arte'); for (let i = 0; i < 5; i++) { P.inv = 0; hurtP(1); } drawWorld(); for (let i = 0; i < 24; i++) passo(1 / 60); r.escudoSome = !ents.sv.includes(s); }
    // HUD: dica ao passar o cursor, previa no solo, destaque do escolhido; nada disso lanca poder
    zera(1); { let t = []; const tx = txt; txt = (s, ...a) => { t.push(String(s)); return tx(s, ...a); }; mouse.used = true; mouse.x = (226 + 38 + 8) * HS; mouse.y = (HUH - 48 - 19 + 8) * HS; drawHUD(); txt = tx; r.dica = G.podHov === 3 && t.includes('COLUNA DE CHAMAS') && t.some(s => s.includes('28 EN')) && t.some(s => s.includes('PILAR')); drawWorld(); r.previaNaoLanca = P.en === 200 && !ents.sv.length; mouse.x = mouse.y = 0; drawHUD(); r.dicaSome = !G.podHov; }
    zera(3); lancaPoder(3); r.escolhido = G.podSel === 4;
    // as seis classes, com 12 inimigos e tudo ao mesmo tempo
    let pior = 0; for (let s = 0; s < 6; s++) { zera(s); for (let i = 0; i < 12; i++) alvo(Math.cos(i) * 60, Math.sin(i) * 45); for (const q of poderesDe(s)) { P.en = 200; lancaMagia(q.id); } for (let i = 0; i < 90; i++) { const t0 = performance.now(); passo(1 / 60); drawWorld(); drawHUD(); pior = Math.max(pior, performance.now() - t0); } }
    r.cheio = pior < 250;
    zera(0); r.saveIntacto = SPELLS.length === 57 && SPELLS.filter(s => !s.poder).length === 21;
    r.semErro = window.__err.length === 0; r.erros = window.__err.slice(0, 3); r.pior = +pior.toFixed(1);
    return { r, falhas };
  });
  await b.close();
  const PASTA = ['tecedor_elementos', 'portador_brasa', 'vigia_geada', 'kael_varnen', 'guardiao_aurora', 'caminhante_vazio'], S = path.join(raiz, 'assets/skills');
  out.r.arquivos = PASTA.every(d => fs.readdirSync(path.join(S, d, 'icons')).length === 6 && fs.readdirSync(path.join(S, d, 'animations')).length === 7);
  const { erros, pior, ...r } = out.r, ruins = Object.keys(r).filter(k => !r[k]);
  console.log(JSON.stringify({ ok: !ruins.length && !errs.length, ruins, falhas: out.falhas, erros, pageErrors: errs.slice(0, 3), piorQuadroMs: pior, total: Object.keys(r).length }));
  process.exit(ruins.length || errs.length ? 1 : 0);
})();
