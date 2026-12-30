// Percorre os 5 reinos, andar por andar, pelas portas: toda sala abre, toda onda termina, o portal aparece e a vitoria e registrada.
// Uso: node scripts/registro/jornada_teste.js
const path = require('path'); const { chromium } = require('playwright');
const HTML = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const res = await Promise.all([0, 1, 2, 3, 4].map(async i => {
    const p = await b.newPage(); const er = []; p.on('pageerror', e => er.push(e.message)); await p.goto(HTML); await p.waitForTimeout(1500); await p.evaluate(() => startGame()); await p.waitForTimeout(800);
    const r = await p.evaluate(async i => {
      const passo = updPlay, DT = 1 / 30; updPlay = () => {}; const sf = sfx; sfx = () => {}; const R = { salas: 0, andares: 0, chefes: 0, baus: 0, mortos: 0, falhas: [], seg: 0 };
      const roda = (cond, max, f) => { let t = 0; while (!cond() && t < max) { G.t += DT; P.hp = P.mhp; if (f) f(); passo(DT); t += DT; } R.seg += t; return cond(); };
      startRun(i); if (!roda(() => G.world === 'dungeon' && !G.fade, 5)) return { falhas: ['nao entrou'] };
      const luta = () => { P.cd9 = (P.cd9 || 0) - DT; if (P.cd9 > 0) return; P.cd9 = .12; const e = ents.en.filter(q => !q.dead && !q.air)[0]; if (e && !(e.intro > 0)) { hitEnemy(e, e.boss ? 24 : 14, { crit: false }); if (e.dead) R.mortos++; } };
      for (let fl = 1; fl <= realm().floors; fl++) {
        if (D.floor !== fl) { R.falhas.push('andar ' + fl + ' veio ' + D.floor); break; }
        // visita todas as salas; a do chefe por ultimo
        const chefe = D.rooms.find(q => q.type === 'boss').id, vis = new Set(); let ok = true;
        const vai = para => { const ant = { [D.cur]: null }, fila = [D.cur]; while (fila.length) { const a = fila.shift(); if (a === para) break; for (const d in D.rooms[a].doors) { const q = D.rooms[a].doors[d]; if (!(q in ant) && (q !== chefe || para === chefe)) { ant[q] = [a, d]; fila.push(q); } } }
          if (!(para in ant)) return false; const cam = []; for (let q = para; ant[q]; q = ant[q][0]) cam.unshift(ant[q]);
          for (const [, d] of cam) { const prox = D.rooms[D.cur].doors[d]; const de = D.cur; if (!roda(() => D.cur === prox && !G.fade, 4, () => { if (D.cur !== de || G.fade) return; P.x = d === 'w' ? 5 : d === 'e' ? RW * T - 5 : RW * T / 2; P.y = d === 'n' ? 5 : d === 's' ? RH * T - 5 : RH * T / 2; })) { R.falhas.push('porta ' + JSON.stringify([d, prox, D.cur, RM.type, RM.locked, Math.round(P.x), Math.round(P.y), !!G.dlg, !!G.modal, !!G.hist, !!G.over, !!G.dying, G.paused, P.dashT, P.kt])); return false; } P.x = RW * T / 2; P.y = RH * T / 2 + 30; if (!roda(() => !RM.locked, 120, luta)) { R.falhas.push('trancada ' + JSON.stringify([RM.type, RM.wavesLeft, ents.en.map(e => [e.type, e.x | 0, e.y | 0, e.hp | 0, e.st, !!e.air]), ents.sp.length])); return false; } if (!vis.has(D.cur)) { vis.add(D.cur); R.salas++; } } return true; };
        vis.add(D.cur); R.salas++;
        for (const q of D.rooms.map(q => q.id).filter(q => q !== chefe)) if (!vis.has(q) && !vai(q)) { if (Object.values(D.rooms[q].doors).every(z => z === chefe)) continue; R.falhas.push(`andar ${fl} sala ${q} (${D.rooms[q].type})`); ok = false; break; }
        if (ok && !vai(chefe)) { R.falhas.push(`andar ${fl} chefe`); ok = false; } if (!ok) break; R.chefes++;
        const bau = ents.ch.find(c => !c.portal && !c.open); if (bau) { P.x = bau.x; P.y = bau.y; if (roda(() => bau.open, 2)) R.baus++; else R.falhas.push('bau do chefe'); }
        const por = ents.ch.find(c => c.portal); if (!por) { R.falhas.push('sem portal'); break; } if (ents.hz.length) R.falhas.push('sobrou golpe do chefe'); P.x = por.x; P.y = por.y;
        if (!roda(() => G.over || (D.floor === fl + 1 && !G.fade), 5)) { R.falhas.push('portal nao levou'); break; } R.andares++;
      }
      R.vitoria = !!G.over && G.over.kind === 'win' && SAVE.cleared[realm().id] === 1; if (!R.vitoria) R.falhas.push('sem vitoria'); R.id = realm().id; R.esperado = realm().floors;
      sfx = sf; G.hist = null; backToHub(); if (!roda(() => G.world === 'hub' && !G.fade, 4)) R.falhas.push('nao voltou'); const e = window.__err || []; if (e.length) R.falhas.push(e[0].slice(0, 200)); R.seg = Math.round(R.seg); return R;
    }, i); await p.close(); return Object.assign(r, { er });
  }));
  let ruim = 0; for (const r of res) { const ok = !r.falhas.length && !r.er.length && r.andares === r.esperado; if (!ok) ruim++; console.log(ok ? 'ok   ' : 'FALHA', JSON.stringify(r)); }
  console.log(ruim ? 'RESULTADO: ' + ruim + ' falhas' : 'RESULTADO: OK'); await b.close(); process.exit(ruim ? 1 : 0);
})();
