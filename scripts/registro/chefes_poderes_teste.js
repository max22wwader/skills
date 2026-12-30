// Poderes dos chefes: cada golpe avisa antes de ferir, sempre existe um caminho de fuga andando, tudo termina e nada sobra.
// Uso: node scripts/registro/chefes_poderes_teste.js
const path = require('path'); const { chromium } = require('playwright');
const HTML = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
const RK = ['trama', 'gelo', 'selva', 'deserto', 'masmorra'];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); let falhas = 0; const nomes = new Set(); let total = 0;
  const res = await Promise.all(RK.map(async (rk, ri) => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const er = []; p.on('pageerror', e => er.push(e.message));
    await p.goto(HTML); await p.waitForFunction(() => typeof startGame === 'function'); await p.waitForTimeout(900);
    await p.evaluate(() => startGame()); await p.waitForTimeout(700); await p.evaluate(i => startRun(i), ri); await p.waitForTimeout(1200);
    const r = await p.evaluate(rk => {
      G.floor = realm().floors; D = makeDungeon(G.floor); enterRoom(D.rooms.findIndex(q => q.type === 'boss')); updPlay = () => {}; sfx = () => {};
      const out = []; const DT = 1 / 60, C = 8, NX = (RW - 2) * T / C, NY = (RH - 2) * T / C;
      let fere = false, conta = 0, sonda = false; const oh = hurtP; hurtP = () => { if (sonda) fere = true; else conta++; };
      // celulas onde o jogador cabe (parede e pilares)
      const cabe = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) cabe.push(!blocked(T + i * C + 4, T + j * C + 4, 5, 'p'));
      const roda = (id, fase, px, py, bx, by) => {
        ents.en = []; ents.sp = []; ents.hz = []; ents.pr = []; ents.tx = []; ents.fx = [];
        const e = mkEnemy('boss', bx, by); e.intro = 0; e.disse = 1; e.ph = e.novo = fase; e.hp = e.mhp * [.9, .4, .2][fase]; e.atk = 0; e.force = id; ents.en.push(e);
        P.x = px; P.y = py; P.hp = P.mhp; P.dashT = 0; conta = 0;
        const usado = new Set(), antes = []; let np = 0, t = 0, tFim = null, minAviso = 9, vivo = new Set([Math.floor((py - T) / C) * NX + Math.floor((px - T) / C)]), minViva = 1e9, visto = new Map();
        while (t < 14) {
          e.hp = e.mhp * [.9, .4, .2][fase]; P.x = px; P.y = py; P.inv = 0; e.dm = 0;
          updEnemies(DT); P.x = px; P.y = py; updHazards(DT); updProj(DT); updFx(DT); ents.pa = []; t += DT;
          for (const h of ents.hz) { if (!visto.has(h)) { visto.set(h, h.t); if (h.k !== 'root') minAviso = Math.min(minAviso, h.pre); } }
          if (Math.round(t * 60) % 3 === 0) {
            const vv = new Set(vivo), passo = Math.round(t * 60) % (e.pux && id === 'sorvedouro' ? 12 : 6) === 0;
            // 2 passos diagonais a cada 5: a velocidade fica igual (78 px/s) em qualquer direcao
            const dg = passo && (np++ % 5) % 2 === 1; if (dg) for (const c of vivo) { const i = c % NX, j = (c / NX) | 0; for (const u of [-1, 1]) for (const w of [-1, 1]) if (i + u >= 0 && i + u < NX && j + w >= 0 && j + w < NY) vv.add(c + u + w * NX); }
            if (passo) for (const c of vivo) { const i = c % NX, j = (c / NX) | 0; if (i > 0) vv.add(c - 1); if (i < NX - 1) vv.add(c + 1); if (j > 0) vv.add(c - NX); if (j < NY - 1) vv.add(c + NX); }
            const nv = new Set(); sonda = true; const rn = Math.random; Math.random = () => .999; const n0 = ents.hz.length;
            for (const c of vv) { if (!cabe[c]) continue; P.x = T + (c % NX) * C + 4; P.y = T + ((c / NX) | 0) * C + 4; fere = false;
              if (ents.pr.some(q => q.team === 'e' && Math.hypot(q.x - P.x, q.y - P.y + 4) < q.r + 6)) continue;
              const gh = ents.hz; updHazards(0); ents.hz = gh; if (!fere) nv.add(c); }
            Math.random = rn; sonda = false; P.x = px; P.y = py; vivo = nv; if (t > .5) minViva = Math.min(minViva, vivo.size); ents.pa = [];
          }
          if (e.st) usado.add(e.st); if (!e.st && usado.size && tFim === null) { tFim = t; e.atk = 99; }
          if (tFim !== null && !ents.hz.length) break;
        }
        return { tFim, limpo: !ents.hz.length, minAviso: +minAviso.toFixed(2), rota: minViva, dano: conta, preso: e.air || !!e.co || !!e.mo, pecas: visto.size, fora: e.x < T || e.x > (RW - 1) * T || e.y < T || e.y > (RH - 1) * T };
      };
      const POS = [[290, 150, 210, 110], [80, 170, 208, 90], [208, 190, 208, 120], [330, 60, 150, 140]];
      for (const [id, nome, min] of CPOD[rk]) for (let f = min; f < 3; f++) { const rs = POS.map(q => roda(id, f, ...q));
        out.push({ id, nome, f, dur: Math.max(...rs.map(r => r.tFim || 99)), limpo: rs.every(r => r.limpo && r.tFim && !r.preso && !r.fora), aviso: Math.min(...rs.map(r => r.minAviso)), rota: Math.min(...rs.map(r => r.rota)), acerta: rs.some(r => r.dano > 0), pecas: Math.max(...rs.map(r => r.pecas)) }); }
      // luta de verdade: fases na ordem, poder novo estreia ao mudar de fase, nada fica depois da morte
      hurtP = oh; const L = { fases: [], estreia: true, usados: {} }; ents.en = []; ents.hz = []; ents.pr = []; const e = mkEnemy('boss', 208, 110); e.intro = 0; ents.en.push(e); P.x = 300; P.y = 160;
      for (let i = 0; i < 60 * 90; i++) { P.hp = P.mhp; P.inv = 9; const fr = i < 1800 ? .9 : i < 3600 ? .4 : .2; e.hp = e.mhp * fr; const ph0 = e.ph; updEnemies(DT); updHazards(DT); updProj(DT); updFx(DT); ents.pa = [];
        if (e.ph !== ph0) { L.fases.push(e.ph); L.novo = true; } if (e.st) { if (L.novo) { L.novo = false; if (CPOD[rk].find(q => q[0] === e.st)[2] !== e.ph) L.estreia = false; } L.usados[e.st] = 1; } }
      killEnemy(e); L.sobra = ents.hz.length; L.usados = Object.keys(L.usados).length; L.erros = (window.__err || []).length;
      return { out, L };
    }, rk);
    await p.close(); return { rk, r, er };
  }));
  for (const { rk, r, er } of res) {
    for (const o of r.out) { total++; nomes.add(o.nome); const ok = o.limpo && o.aviso >= .55 && o.rota > 0 && o.dur < 9 && o.pecas > 0; if (!ok) falhas++; console.log((ok ? 'ok   ' : 'FALHA'), rk, o.nome, 'fase', o.f + 1, 'aviso', o.aviso, 'rota', o.rota, 'dur', o.dur.toFixed(1), 'pecas', o.pecas, o.acerta ? '' : '(parado nao leva dano)'); }
    const ok = r.L.fases.join() === '1,2' && r.L.estreia && r.L.usados === 5 && r.L.sobra === 0 && !r.L.erros && !er.length; if (!ok) falhas++;
    console.log(ok ? 'ok   ' : 'FALHA', rk, 'luta completa', JSON.stringify(r.L), er.slice(0, 2));
  }
  if (nomes.size !== 25) { falhas++; console.log('FALHA nomes repetidos', nomes.size); }
  console.log(falhas ? 'RESULTADO: ' + falhas + ' falhas' : 'RESULTADO: OK, ' + nomes.size + ' poderes, ' + total + ' combinacoes'); await b.close(); process.exit(falhas ? 1 : 0);
})();
