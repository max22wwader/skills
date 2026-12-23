const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(900);
  await p.evaluate(() => startGame()); await p.waitForTimeout(500);
  console.log(JSON.stringify(await p.evaluate(() => {
    const flood = () => { const w = hubWorld, seen = new Uint8Array(w.w * w.h), q = [[P.x / T | 0, P.y / T | 0]]; seen[q[0][1] * w.w + q[0][0]] = 1; let n = 0;
      while (q.length) { const [x, y] = q.pop(); n++; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w.w || ny >= w.h) continue; const i = ny * w.w + nx; if (seen[i]) continue; const t = w.tiles[i]; if (t === 1 || t === 4) continue; seen[i] = 1; q.push([nx, ny]) } }
      return { alcancaveis: n, leste: seen[100 * w.w + 300] === 1, sul: seen[200 * w.w + 50] === 1, canto: seen[260 * w.w + 430] === 1 } };
    const r = flood();
    return { ...r, dim: [hubWorld.w, hubWorld.h] };
  })));
  await b.close();
})();
