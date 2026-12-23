// Etapa 11: vilas na area nova, aldeoes com placeholder de arte, comercio e nivel
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    const vils = hubWorld.npcs.filter(n => n.vil);
    out.vilas = hubWorld.villages.length;
    out.aldeoes = vils.length;
    // todos em chao livre, fora do hub, sem agua
    out.emChaoLivre = vils.every(n => { const tx = Math.floor(n.x / T), ty = Math.floor(n.y / T); return hubWorld.tiles[ty * hubWorld.w + tx] === 0 && !(tx < HW && ty < HH) });
    // alcance a partir do inicio do jogador (flood por tiles livres)
    const w = hubWorld, seen = new Uint8Array(w.w * w.h), q = [[Math.floor(368 / T), Math.floor(238 / T)]];
    seen[q[0][1] * w.w + q[0][0]] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w.w || ny >= w.h) continue; const i = ny * w.w + nx; if (seen[i]) continue; const t = w.tiles[i]; if (t === 1 || t === 4) continue; seen[i] = 1; q.push([nx, ny]) } }
    out.alcancaveis = vils.every(n => seen[Math.floor(n.y / T) * w.w + Math.floor(n.x / T)] === 1);
    // comercio: Comerciante vende cristais (MATV 15) com nivel 1 -> 2 x 15 = 30 moedas
    const com = vils.find(n => n.prof === 'COMERCIANTE');
    SAVE.coins = 0; SAVE.mats = { cristal: 2 }; SAVE.vil = {};
    openVillager(com);
    const choice = G.dlg.choices.find(c => c.l.startsWith('VENDER'));
    choice.f();
    out.moedasVenda = SAVE.coins;
    out.xp = SAVE.vil[com.id].exp;
    out.matsZerados = Object.keys(SAVE.mats).length === 0;
    G.dlg = null;
    // ferreiro abre a reforja (mesmo fluxo do Dorn)
    const fer = vils.find(n => n.prof === 'FERREIRO');
    openVillager(fer);
    const rf = G.dlg.choices.find(c => c.l === 'REFORJAR ARMAS'); rf.f();
    out.reforja = !!(G.forge && G.modal === 'inv');
    G.forge = false; G.modal = null; G.dlg = null;
    return out;
  });
  await p.waitForTimeout(300); // desenha alguns quadros com placeholder
  console.log(JSON.stringify({ ...r, pageErrors: errs.length }));
  const ok = r.vilas === 3 && r.aldeoes === 15 && r.emChaoLivre && r.alcancaveis && r.moedasVenda === 30 && r.xp === 15 && r.matsZerados && r.reforja && errs.length === 0;
  await b.close(); process.exit(ok ? 0 : 1);
})();
