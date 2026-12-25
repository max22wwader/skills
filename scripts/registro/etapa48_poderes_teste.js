// Etapa 48: 36 poderes de classe. Confere custo, recarga, dano, estados, bloqueio por classe, teclas, barra do HUD e falta de energia.
// Uso: node etapa48_poderes_teste.js [arquivo.html]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html'));
// id: [energia, recarga, dano total em alvo unico]
const ESP = {
  elem_projectile: [12, 1.2, 32], elem_fire_burst: [25, 4.5, 68], elem_ice_lance: [22, 3.5, 52], elem_stone_prison: [30, 8, 40], elem_wind_blades: [20, 2.8, 54], elem_maelstrom_ult: [75, 35, 210],
  ember_spark: [10, 1, 28], ember_burst: [20, 3.8, 55], ember_pillar: [28, 6, 85], ember_meteor: [40, 12, 140], ember_dragon: [45, 14, 115], ember_furnace_ult: [80, 40, 260],
  frost_shard: [12, 1.4, 30], frost_wave: [26, 5.5, 50], frost_prison: [32, 9, 45], frost_lance: [28, 4.5, 72], frost_blizzard: [42, 15, 100], frost_winter_ult: [80, 42, 190],
  dark_slash: [14, 1.5, 42], dark_spectral: [22, 4, 65], dark_step: [18, 5, 30], dark_rupture: [28, 7, 78], dark_echoes: [35, 14, 75], dark_eclipse_ult: [85, 45, 240],
  light_heal: [18, 4, 0], light_shield: [25, 8, 0], light_blessing: [22, 12, 0], light_pulse: [20, 5, 45], light_circle: [35, 14, 0], light_aurora_ult: [90, 50, 140],
  void_slash: [15, 1.3, 38], void_blink: [20, 4.5, 35], void_stealth: [24, 10, 0], void_rift: [32, 8, 58], void_echo: [28, 9, 60], void_collapse_ult: [85, 42, 230]
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL); await pg.waitForFunction(() => SAVE_READY); await pg.evaluate(() => startGame()); await pg.waitForFunction(() => P && !G.fade, null, { timeout: 60000 });
  const out = await pg.evaluate(ESP => {
    const r = {}, falhas = []; G.paused = true; window.__err = []; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    r.trinta_e_seis = PODERES.length === 36 && KSK.every((_, s) => poderesDe(s).length === 6 && poderesDe(s)[5].tipo === 'suprema') && Object.keys(ESP).every(k => PODERES.some(p => p.id === k));
    r.idsUnicos = new Set(SPELLS.map(s => s.id)).size === SPELLS.length;
    r.iconePorPoder = PODERES.every(p => SP['sp_' + p.id]);
    // sala vazia da masmorra
    G.realm = 0; D = makeDungeon(1); enterRoom(0); WD.obs.length = 0; G.world = 'dungeon';
    const zera = s => { SAVE.skin = s; SAVE.weapons = {}; SAVE.wstash = {}; SAVE.mag = {}; SAVE.cx = {}; for (const k in ents) ents[k].length = 0; P = newPlayer(208, 112); P.aim = 0; P.inv = 0; P.scd = {}; };
    const alvo = (dx, dy = 0, t = 'golem') => { const e = Object.assign(mkEnemy(t, P.x + dx, P.y + dy), { hp: 1e6, mhp: 1e6 }); ents.en.push(e); return e; };
    const roda = (seg, f) => { for (let i = 0; i < seg * 60; i++) { updProj(1 / 60); updSpells(1 / 60); if (f) f(); } };
    // custo, recarga e dano
    for (const p of PODERES) {
      const [en, cd, dano] = ESP[p.id]; zera(p.cls); const k = wdmg('fogo') / WD_.fogo.dmg;
      const dist = p.id === 'dark_step' ? 24 : p.id === 'void_blink' ? 60 : p.id === 'elem_wind_blades' ? 14 : 28;
      const e = dano ? alvo(dist) : null; const en0 = P.en; if (P.en < en) falhas.push(p.id + ' energia maxima menor que o custo');
      // tiros podem dar critico no jogo: aqui o critico e desligado para medir o valor da especificacao
      const he = hitEnemy; hitEnemy = (a, d, o = {}) => he(a, d, Object.assign({}, o, { crit: false }));
      lancaPoder(poderesDe().indexOf(p)); const gasto = en0 - P.en + (p.cls === 3 ? 0 : 0);
      if (Math.abs(P.scd[p.id] - cd) > 1e-9) falhas.push(p.id + ' recarga ' + P.scd[p.id]);
      if (p.cls !== 3 && Math.abs(gasto - en) > 1e-9) falhas.push(p.id + ' custo ' + gasto);
      if (p.cost !== en) falhas.push(p.id + ' custo tabela');
      const antes = P.en; lancaPoder(poderesDe().indexOf(p)); if (P.en < antes) falhas.push(p.id + ' relancou em recarga');
      roda(6.5); hitEnemy = he; if (dano) { const d = (1e6 - e.hp) / k; if (Math.abs(d - dano) > .6) falhas.push(p.id + ' dano ' + d.toFixed(1) + ' esperado ' + dano); }
      if (magXp(p.id) !== 1) falhas.push(p.id + ' xp');
      // sem energia: nada acontece
      zera(p.cls); P.en = en - 1; lancaPoder(poderesDe().indexOf(p)); if (P.en !== en - 1 || P.scd[p.id] || !G.msg || G.msg.s !== 'SEM ENERGIA') falhas.push(p.id + ' lancou sem energia');
      // outra classe: bloqueado mesmo chamando direto
      zera((p.cls + 1) % 6); P.en = 200; lancaMagia(p.id); if (P.en !== 200 || P.scd[p.id] || ents.sv.length || ents.pr.length) falhas.push(p.id + ' em outra classe');
    }
    r.tabela = falhas.length === 0;
    // estados
    const usa = (id, dist, seg) => { const p = PODERES.find(q => q.id === id); zera(p.cls); const e = alvo(dist); lancaMagia(id); roda(seg); return e; };
    let e = usa('elem_ice_lance', 28, .5); r.lentidao40 = e.lento === .4 && e.lenT === 2.5;
    e = usa('frost_shard', 28, .5); r.lentidao20 = e.lento === .2;
    e = usa('frost_blizzard', 28, .5); r.lentidao50 = e.lento === .5;
    e = usa('elem_stone_prison', 28, .5); r.prisao = e.preso === 2.5;
    { const x = e.x; for (let i = 0; i < 60; i++) updEnemies(1 / 60); r.presoParado = Math.abs(e.x - x) < 1; for (let i = 0; i < 120; i++) updEnemies(1 / 60); r.presoSolta = !(e.preso > 0) && !(e.rooted > 0); }
    e = usa('frost_wave', 28, .1); r.congela15 = e.freeze === 1.5; e = usa('frost_prison', 28, .1); r.congela3 = e.freeze === 3; e = usa('frost_winter_ult', 28, 1); r.congela35 = e.freeze === 3.5;
    e = usa('elem_fire_burst', 28, .5); r.queima = e.burn > 0;
    e = usa('light_pulse', 20, .1); r.cega = e.cego === 1.5 && e.kx > 0;
    zera(2); { const at = alvo(-40); P.aim = 0; const d0 = at.hp; SPF.frost_wave(); r.coneSoFrente = at.hp === d0; }
    zera(0); { const l = [alvo(24), alvo(48), alvo(72)]; P.aim = 0; lancaMagia('elem_ice_lance'); roda(1); r.perfura = l.every(q => q.hp < 1e6); }
    zera(2); { alvo(24); lancaMagia('frost_lance'); let n = 0; roda(.5, () => { n = Math.max(n, ents.pr.filter(q => q.r === 3).length); }); r.fragmentos = n === 2; }
    zera(5); { const q = alvo(30); const x0 = q.x; ents.sv.length = 0; const c = alvo(60); const dx = c.x; lancaMagia('void_rift'); roda(.6); r.puxa = Math.abs(c.x - x0) < Math.abs(dx - x0) - 5; }
    // suporte
    zera(4); P.hp = 1; lancaMagia('light_heal'); r.cura2 = P.hp === 3; P.hp = 1; lancaMagia('light_aurora_ult'); P.scd = {}; r.semEnergiaUlt = P.hp === 1; P.en = 90; ents.pr.push({ x: P.x + 20, y: P.y, vx: 0, vy: 0, r: 3, life: 3, dmg: 1, team: 'e', kind: 'orb', hit: new Set() }); lancaMagia('light_aurora_ult'); r.curaUlt = P.hp === Math.min(P.mhp, 7); r.limpaTiros = ents.pr.every(q => q.life <= 0);
    zera(4); { lancaMagia('light_shield'); const h = P.hp, a = P.armor; for (let i = 0; i < 4; i++) { P.inv = 0; hurtP(1); } r.escudo4 = P.hp === h && P.armor === a && !P.buff.some(q => q.id === 'escudo'); P.inv = 0; hurtP(1); r.escudoAcaba = P.armor === a - 1; }
    zera(4); { lancaMagia('light_blessing'); const q = alvo(20); hitEnemy(q, 10, { crit: false }); r.bencao20 = Math.abs(1e6 - q.hp - 12) < 1e-6; tickBuffs(6.1); r.bencaoAcaba = !P.buff.length; }
    zera(4); { P.hp = 1; lancaMagia('light_circle'); let c = 0; roda(6.3, () => { if (P.circ > 0) c++; }); r.circulo = P.hp === 4 && c > 300; }
    zera(5); { lancaMagia('void_stealth'); r.oculto = oculto(); const q = alvo(20); lancaMagia('void_slash'); r.furtivo60 = Math.abs(1e6 - q.hp - 38 * 1.6 * wdmg('fogo') / WD_.fogo.dmg) < .1 && !oculto(); }
    zera(3); { P.hp = 1; for (let i = 0; i < 5; i++) { P.scd = {}; P.en = 100; alvo(28); lancaMagia('dark_spectral'); } r.rouboVida = P.hp > 1; }
    zera(3); { const x = P.x; lancaMagia('dark_step'); r.passo = Math.abs(P.x - x - 51) < 4 && P.inv > 0; P.x = WD.w * T - T - 8; P.y = 60; P.scd = {}; lancaMagia('dark_step'); r.passoParede = P.x < WD.w * T - T; }
    zera(5); { const x = P.x; lancaMagia('void_blink'); r.teleporte = P.x - x > 55; P.x = WD.w * T - T - 7; P.y = 60; P.scd = {}; P.en = 100; lancaMagia('void_blink'); r.teleporteSemEspaco = P.en === 100 && !(P.scd.void_blink > 0) && P.x < WD.w * T - T; }
    zera(5); { lancaMagia('void_echo'); const q = alvo(12); q.hp = 1e6; roda(.05); r.ecoTocado = q.hp < 1e6 && !ents.sv.some(v => v.k === 'eco'); }
    zera(0); { const q = alvo(28, 0, 'boss'); lancaMagia('elem_stone_prison'); roda(.6); r.chefeNaoPrende = q.hp < 1e6 && !(q.preso > 0); }
    // aviso no solo antes do dano
    zera(1); { const q = alvo(28); lancaMagia('ember_pillar'); roda(.3); const av = ents.sv.some(v => v.k === 'aviso'); r.avisoAntes = av && q.hp === 1e6; roda(.4); r.danoDepois = q.hp < 1e6; }
    // teclas: a tecla antes do 1 alterna; numerico direto; sem alternar, o numero troca a arma
    const tecla = (...c) => { for (const k in KP) delete KP[k]; for (const k of c) KP[k] = true; updPlayer(1 / 60); for (const k in KP) delete KP[k]; };
    zera(0); G.modoP = false; tecla('Digit1'); r.numeroArma = !(P.scd.elem_projectile > 0); tecla('Backquote'); tecla('Digit1'); r.numeroPoder = P.scd.elem_projectile > 0; tecla('Backquote'); r.alternaDesliga = !G.modoP; tecla('Numpad3'); r.numerico = P.scd.elem_ice_lance > 0;
    // HUD: clique no espaco, recarga e falta de energia desenham
    zera(0); { const U = 1 / HS; click = { x: (226 + 19 + 8) / U, y: (HUH - 48 - 19 + 8) / U }; drawHUD(); r.cliqueEspaco = click === null && G.podClick === 2; click = null; updPlayer(1 / 60); r.cliqueLanca = P.scd.elem_fire_burst > 0; P.en = 0; drawHUD(); }
    // grimorio e professores
    for (let s = 0; s < 6; s++) { zera(s); G.modal = 'grim'; for (let i = 0; i < magiasDe().length; i++) { G.sel = i; drawGrim(); } G.modal = null; for (let i = 0; i < 20; i++) { proxMagia(); if (!podeMagia(SPELLS[P.sp].id)) r.cClasse = false; } }
    r.grimorioCabe = KSK.every((_, s) => 26 + Math.ceil(magiasDe(s).length / 2) * (magiasDe(s).length > 12 ? 22 : 24) <= 188);
    r.escolas = PODERES.every(p => schoolOf(p.id));
    // desenho de todos os efeitos em andamento
    for (const p of PODERES) { zera(p.cls); P.en = 200; alvo(28); lancaMagia(p.id); for (let i = 0; i < 40; i++) { updProj(1 / 30); updSpells(1 / 30); updFx(1 / 30); if (i % 4 === 0) { drawWorld(); drawHUD(); } } }
    r.semErroDesenho = window.__err.length === 0; r.erros = window.__err.slice(0, 3);
    return { r, falhas };
  }, ESP);
  await b.close();
  const { erros, ...r } = out.r; const ruins = Object.keys(r).filter(k => !r[k]);
  console.log(JSON.stringify({ ok: !ruins.length && !errs.length, ruins, falhas: out.falhas, erros, pageErrors: errs.slice(0, 3), total: Object.keys(r).length }));
  process.exit(ruins.length || errs.length ? 1 : 0);
})();
