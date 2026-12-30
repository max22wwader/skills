// Etapa 44: loot, armas, raridades, niveis e restricao de magias por classe (14 cenarios da especificacao).
const { chromium } = require('playwright');
const path = require('path');
const BIO12 = ['floresta', 'planicie', 'montanha', 'deserto', 'tundra', 'pantano', 'encantada', 'praia', 'lago', 'selva', 'vulcanica', 'masmorra'];
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
const abre = async (b, save) => {
  const cx = await b.newContext(), pg = await cx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  if (save) await pg.addInitScript(s => { if (!localStorage.getItem('aetherion2d_save_v1')) localStorage.setItem('aetherion2d_save_v1', s); }, JSON.stringify(save));
  await pg.goto(URL); await pg.waitForFunction(() => SAVE_READY); await pg.evaluate(b => { window.BIO12 = b; }, BIO12); await pg.evaluate(() => startGame()); await pg.waitForFunction(() => P && !G.fade, null, { timeout: 60000 });
  return { cx, pg, errs };
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const out = {}, num = {}, erros = [];
  // ---- jogo novo
  let { cx, pg, errs } = await abre(b);
  Object.assign(out, await pg.evaluate(() => {
    const r = {}; G.paused = true;
    // 7. cada personagem novo comeca com uma unica arma, a da classe, e so com magias permitidas
    const ini = ['cajado_elemental', 'fogo', 'gelo', 'espada_obscura', 'cetro_aurora', 'adaga_vazio'];
    r.umaArmaInicial = Object.keys(SAVE.weapons).join() === ini[0] && owned().join() === ini[0];
    for (let s = 0; s < 6; s++) { SAVE.weapons = {}; SAVE.wstash = {}; SAVE.ini = {}; equipChar(s); r['inicial_' + CLS[s].id] = Object.keys(SAVE.weapons).join() === ini[s] && curW() === ini[s] && SAVE.ini[s] === 1; }
    const esc = [['fire', 'water', 'earth', 'air'], ['fire'], ['ice', 'water'], ['darkness'], ['healing', 'protection', 'light', 'support'], ['void', 'teleportation', 'stealth', 'mobility']];
    r.escolas = SPELLS.every(m => m.esc && m.tipo && KSK.every((_, s) => podeMagia(m.id, s) === (m.poder ? m.cls === s : esc[s].includes(m.esc))));
    // catalogo: ids unicos, uma classe por arma, 25 combinacoes de nivel x raridade
    const cat = WORDER.filter(k => WD_[k].cls !== undefined);
    r.catalogo = new Set(WORDER).size === WORDER.length && cat.length === 92 && cat.every(k => SP['i_' + k] && SP['w_' + k] && WD_[k].nv >= 1 && WD_[k].nv <= 5 && WD_[k].rar <= 5 && WD_[k].dmg > 0);
    r.multiplicador = RARM.slice(0, 5).join() === '1,1.15,1.35,1.65,2' && cat.filter(k => WD_[k].base).every(k => Math.abs(WD_[k].dmg - WD_[k].base * RARM[WD_[k].rar]) < .06);
    return r;
  }));
  const est = await pg.evaluate(() => {
    const r = {}, N = 3000, perto = (v, a) => Math.abs(v - a) < .03;
    const limpa = () => { ents.dr.length = 0; ents.pa.length = 0; ents.fx.length = 0; ents.dy.length = 0; ents.tx.length = 0; ents.ch.length = 0; };
    const zera = s => { SAVE.skin = s; SAVE.cx[s] = 29 * 25; SAVE.weapons = {}; SAVE.wstash = {}; garanteInicial(); };
    const wp = () => ents.dr.filter(d => d.kind === 'wpn');
    const mata = t => { limpa(); const e = mkEnemy(t, P.x, P.y); killEnemy(e); return wp(); };
    // posicao de cada bioma no mundo
    const pos = {}, w = hubWorld; for (let i = 0; i < w.biome.length; i++) { const n = BIOMAS[w.biome[i]]; if (n && !pos[n]) pos[n] = [i % w.w * T + 8, Math.floor(i / w.w) * T + 8]; }
    zera(0); [P.x, P.y] = pos.floresta;
    // 1. monstro comum 1% (mundo aberto e masmorra); animal pacifico nunca
    let n = 0; for (let i = 0; i < N; i++) n += mata('goblin').length > 0; r.monstro = n / N; // LOOT.monstro = 1%
    n = 0; for (let i = 0; i < 500; i++) n += mata('cervo').length; r.cervo = n;
    // 2 e 4. bau comum 25%, bau secreto e sala do tesouro 100%
    const bau = o => { let q = 0; for (let i = 0; i < 1500; i++) { limpa(); ents.ch.push(Object.assign({ x: P.x, y: P.y, open: false }, o)); updChests(.016); q += wp().length > 0; } return q / 1500; };
    r.bauComum = bau({ rare: false }); r.bauSecreto = bau({ rare: true, sid: 'teste' }); r.bauSala = bau({ rare: true }); r.bauChefe = bau({ rare: true, andar: true });
    delete SAVE.found.teste;
    // 3. chefe 100% em cada reino, com arma propria do reino na tabela
    D = { floor: 6, rooms: [], cur: 0 }; G.world = 'dungeon'; r.chefe = {}; let proprias = 0, chefeOk = true;
    REALMS.forEach((re, i) => { G.realm = i; let q = 0; for (let j = 0; j < 300; j++) { const l = mata('boss'); q += l.length > 0; if (new Set(l.map(d => d.m)).size !== l.length) chefeOk = false; for (const d of l) { if (WD_[d.m].chefe) { proprias++; if (WD_[d.m].chefe !== re.id) chefeOk = false; } } } r.chefe[re.id] = q / 300; });
    r.chefeProprias = proprias > 0 && chefeOk; G.world = 'hub'; D = null; G.realm = 0; limpa();
    // 5. arma possuida (bolsa ou bau) nunca sai de novo; 6. sem elegiveis nao sai nada
    zera(3); const cat = WORDER.filter(k => WD_[k].cls === 3 && WD_[k].bio); cat.slice(0, 20).forEach(k => SAVE.weapons[k] = 0); cat.slice(20, 30).forEach(k => SAVE.wstash[k] = 0);
    let rep = 0, outra = 0; for (let i = 0; i < 4000; i++) { const id = rollWeapon({ bio: BIO12[i % 12] }); if (!id) continue; if (hasW(id)) rep++; if (WD_[id].cls !== 3) outra++; } // o saque traz armas de todas as classes; quem nao e da classe pega, mas nao equipa
    r.repetidas = rep; r.deOutraClasse = outra;
    WORDER.filter(k => WD_[k].bio).forEach(k => { if (!hasW(k)) SAVE.weapons[k] = 0; }); let vazio = 0; for (let i = 0; i < 300; i++) vazio += mata('goblin').length; for (const s of [true, false]) { limpa(); ents.ch.push({ x: P.x, y: P.y, rare: s, open: false }); updChests(.016); vazio += wp().length; } r.semElegiveis = vazio;
    // coleta ate esgotar: nenhuma duplicata convertida em moedas
    zera(1); limpa(); let col = 0, dup = 0; for (const bio of BIO12) for (let i = 0; i < 40; i++) { const id = rollWeapon({ bio, sempre: true }); if (!id) break; const antes = Object.keys(SAVE.weapons).length, moe = SAVE.coins; gotWeapon(id); const mais = Object.keys(SAVE.weapons).length - antes; if (mais !== 1 || SAVE.coins !== moe) dup++; else if (WD_[id].cls === 1) col++; } r.coletadas = col; r.duplicadas = dup;
    // 11 e 12. distribuicao com os 25 pares disponiveis
    zera(0); const L = armasElegiveis({}).filter(k => !WD_[k].chefe), M = 40000, ra = [0, 0, 0, 0, 0], nv = [0, 0, 0, 0, 0]; for (let i = 0; i < M; i++) { const q = WD_[sorteiaArma(L)]; ra[q.rar]++; nv[q.nv - 1]++; }
    r.raridade = ra.map(v => +(v / M * 100).toFixed(1)); r.nivel = nv.map(v => +(v / M * 100).toFixed(1));
    const pres = [...new Set(L.map(k => WD_[k].rar))], soma = pres.reduce((a, i) => a + RARW[i], 0); r.raridadeEsperada = [0, 1, 2, 3, 4].map(i => pres.includes(i) ? +(RARW[i] / soma * 100).toFixed(1) : 0);
    r.pesos = RARW.slice(0, 5).join() === '50,25,15,8,2' && NVW.join() === '40,27,18,10,5';
    // 13. tabela de cada bioma, usando a posicao real no mundo aberto; iniciante nao recebe arma de fim de jogo
    r.biomas = {}; let ini = 0;
    for (const bio in pos) { zera(0); limpa(); let ok = biomaLoot(...pos[bio]) === bio, vi = new Set(); for (let i = 0; i < 600; i++) { const id = rollWeapon({ x: pos[bio][0], y: pos[bio][1] }); if (!id || !WD_[id].bio.includes(bio) || WD_[id].nv > 5) ok = false; else vi.add(id); } r.biomas[bio] = ok && vi.size >= 1; SAVE.cx[0] = 0; for (let i = 0; i < 200; i++) { const id = rollWeapon({ x: pos[bio][0], y: pos[bio][1] }); if (id && WD_[id].nv > 1) ini++; } }
    r.qtdBiomas = Object.keys(pos).length; r.iniciante = ini;
    r.ok = Math.abs(r.monstro - .01) < .008 && r.cervo === 0 && Math.abs(r.bauComum - .25) < .05 && r.bauSecreto === 1 && r.bauSala === 1 && Math.abs(r.bauChefe - .25) < .05 && Object.values(r.chefe).every(v => v === 1) && r.chefeProprias && !rep && outra > 0 && !vazio && !dup && col >= 5 && r.pesos
      && r.raridade.every((v, i) => Math.abs(v - r.raridadeEsperada[i]) < 1.5) && Object.values(r.biomas).every(Boolean) && r.qtdBiomas === 11 && ini === 0;
    limpa(); return r;
  });
  out.sorteios = est.ok; Object.assign(num, est);
  // nivel condicionado a uma raridade com os 5 niveis presentes: 40/27/18/10/5
  const nivel = await pg.evaluate(() => { const L = WORDER.filter(k => WD_[k].cls === 0 && WD_[k].rar === 0 && WD_[k].nv !== undefined); const c = [0, 0, 0, 0, 0], M = 40000; for (let i = 0; i < M; i++) c[WD_[sorteiaArma(L)].nv - 1]++; const pres = [...new Set(L.map(k => WD_[k].nv))], soma = pres.reduce((a, n) => a + NVW[n - 1], 0); return { med: c.map(v => +(v / M * 100).toFixed(1)), esp: [1, 2, 3, 4, 5].map(n => pres.includes(n) ? +(NVW[n - 1] / soma * 100).toFixed(1) : 0) }; });
  num.nivelPorRaridade = nivel; out.niveis = nivel.med.every((v, i) => Math.abs(v - nivel.esp[i]) < 1.5);
  // 9 e 10. arma e magia incompativeis barradas no motor
  Object.assign(out, await pg.evaluate(() => {
    const r = {}; G.world = 'dungeon'; G.realm = 0; D = { floor: 1, rooms: [], cur: 0 };
    const nada = () => ents.pr.length + ents.sv.length + ents.al.length;
    r.equiparIncompativel = r.magiaIncompativel = r.magiaPermitida = r.atalhos = r.receberIncompativel = true;
    for (let s = 0; s < 6; s++) {
      SAVE.weapons = {}; SAVE.wstash = {}; SAVE.herd = {}; SAVE.hcls = {}; SAVE.skin = s; P = newPlayer(P.x, P.y); ents.en.length = 0;
      const outra = WORDER.find(k => WD_[k].cls === (s + 1) % 6), minha = curW();
      SAVE.weapons[outra] = 0; if (equipaArma(outra) !== false || curW() !== minha || bolsa().includes(outra)) r.equiparIncompativel = false;
      const nova = WORDER.find(k => WD_[k].cls === (s + 2) % 6); if (gotWeapon(nova) !== true || !bolsa().includes(nova) || owned().includes(nova) || equipaArma(nova) !== false || curW() !== minha || SHOPW().some(k => WD_[k].cls !== s) || !SHOPW().length) r.receberIncompativel = false;
      ents.en.push(Object.assign(mkEnemy('golem', P.x + 40, P.y), { hp: 1e6, mhp: 1e6 }));
      SPELLS.forEach((m, i) => {
        for (const k of ['pr', 'sv', 'al', 'fx']) ents[k].length = 0; P.scd = {}; P.cd1 = P.cd2 = 0; P.buff = []; P.en = P.men = 200; P.hp = P.mhp - 1; P.sp = i; SAVE.mag = {}; const vida = ents.en[0].hp;
        castSpell(); const usou = P.en < 200 || P.hp < P.mhp - 1 || nada() > 0 || ents.en[0].hp < vida;
        if (podeMagia(m.id)) { if (!usou || magXp(m.id) !== 1) { r.magiaPermitida = false; r['falhou_' + m.id] = false; } } else if (usou || magXp(m.id)) r.magiaIncompativel = false;
      });
      if (!podeMagia('mare')) { P.cd1 = 0; P.en = 200; ents.pr.length = 0; skillWater(); if (ents.pr.length || P.en < 200) r.magiaIncompativel = false; }
      if (!podeMagia('rel')) { P.cd2 = 0; P.en = 200; skillArcane(); if (P.en < 200) r.magiaIncompativel = false; }
      for (const i of [0, 1]) { P.scd = {}; P.cd1 = P.cd2 = 0; P.en = 200; if (!podeMagia(CLS[s].sk[i])) r.atalhos = false; usaAtalho(i); if (P.en === 200) r.atalhos = false; }
      // C e grimorio percorrem so as magias da classe
      for (let i = 0; i < 12; i++) { proxMagia(); if (!podeMagia(SPELLS[P.sp].id)) r.atalhos = false; }
    }
    // ataques de todas as armas novas e efeitos especiais rodam
    r.ataques = true;
    for (const k of WORDER.filter(k => WD_[k].cls !== undefined)) { SAVE.skin = WD_[k].cls; SAVE.weapons = { [k]: 0 }; P.cur = 0; P.nt = 0; P.dashT = 0; for (let i = 0; i < 6; i++) { P.en = 200; P.cd = 0; for (const q of ['pr', 'fx', 'sv']) ents[q].length = 0; const v = ents.en[0].hp; if (!fire() || (!ents.pr.length && !ents.fx.length && ents.en[0].hp === v)) { r.ataques = false; r['arma_' + k] = false; break; } } }
    // cartao, bolsa, grimorio, bau e personagens desenham sem erro
    G.world = 'hub'; D = null; SAVE.skin = 0; SAVE.weapons = {}; P = newPlayer(P.x, P.y); G.paused = false;
    window.__err = null; for (const k of WORDER) { G.loot = [{ id: k, t: 5 }]; drawLoot(); } G.loot = [];
    for (const m of ['inv', 'grim', 'bau', 'chars', 'shop']) { G.modal = m; G.sel = 0; G.csel = 0; drawInv(); } G.modal = null;
    let id; do id = rollWeapon({ bio: 'planicie', sempre: true }); while (WD_[id].cls !== SAVE.skin); gotWeapon(id); r.cartao = G.loot.length === 1 && G.loot[0].id === id; r.armaNaMao = curW() === 'cajado_elemental';
    r.furtivo = (() => { addBuff('oculto', 'OCULTO', 5, '#fff'); const o = oculto(); P.en = 100; P.cd = 0; fire(); return o && !oculto(); })();
    return r;
  }));
  // 14. persistencia: salvar, recarregar
  const antes = await pg.evaluate(() => { SAVE.weapons[owned()[1]] = 3; save(); return JSON.stringify([SAVE.weapons, SAVE.ini, SAVE.lootv]); });
  await pg.waitForTimeout(400); await pg.reload(); await pg.waitForFunction(() => SAVE_READY);
  out.persistencia = antes === await pg.evaluate(() => JSON.stringify([SAVE.weapons, SAVE.ini, SAVE.lootv]));
  erros.push(...errs, await pg.evaluate(() => window.__err || null)); await cx.close();
  // ---- 8. save antigo: tudo preservado
  const velho = { coins: 777, weapons: { tocha: 2, fogo: 4, espada: 1, gelo: 3, adaga: 0 }, wstash: { arcano: 2 }, potions: { hp: 3, en: 2 }, best: 2, kills: 80, skin: 0, unl: { 0: 1, 1: 1, 2: 1, 3: 1 }, cx: { 0: 60, 3: 20 }, mag: { fenda: 50, lanca: 25 }, _t: 1000 };
  ({ cx, pg, errs } = await abre(b, velho));
  Object.assign(out, await pg.evaluate(v => {
    const r = {}; G.paused = true;
    r.antigoArmas = SAVE.weapons.fogo === 4 && !('tocha' in SAVE.weapons) && SAVE.legado.tocha.q === 2 && SAVE.legado.espada.q === 1 && SAVE.legado.adaga.q === 0 && SAVE.weapons.gelo === 3 && !('gelo' in SAVE.legado) && SAVE.legado.arcano.q === 2 && SAVE.arsv === 2;
    r.antigoProgresso = SAVE.coins >= 777 && SAVE.kills === 80 && SAVE.cx[0] === 60 && SAVE.cx[3] === 20 && SAVE.mag.fenda === 50 && level() === 3;
    r.antigoEquipa = equipaArma('fogo') && curW() === 'fogo'; // Tecedor segue com fogo e fisicas
    r.antigoTrava = equipaArma('gelo') === false && bolsa().includes('gelo'); // gelo fica guardado, sem uso
    equipChar(3); r.kaelAntigo = owned().join() === 'espada_obscura'; // a adaga (fisica) serve: nao precisa de arma inicial
    equipChar(4); r.novoNoSaveAntigo = owned().join() === 'cetro_aurora' && bolsa().join() === 'cetro_aurora';
    return r;
  }, velho));
  erros.push(...errs, await pg.evaluate(() => window.__err || null)); await cx.close(); await b.close();
  const er = erros.filter(Boolean), ok = Object.values(out).every(v => v === true) && !er.length;
  console.log(JSON.stringify({ ok, ...out, num, erros: er })); process.exit(ok ? 0 : 1);
})();
