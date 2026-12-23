// Mede tamanhos reais (px) de jogador, NPCs e monstros no jogo e grava docs/registro/TAMANHOS.md.
// Uso: node scripts/registro/tamanhos.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const pick = a => Array.isArray(a) ? pick(a[0]) : a;
    const sz = f => f ? [f.width, f.height] : null;
    const npcs = (WD.npcs || []).filter(n => !n.nod).map(n => ({ id: n.id, nome: n.n, sz: sz(pick(SP[n.spr])) }));
    const mons = Object.keys(ED).map(k => {
      const sf = sheetFrames('mon_' + k);
      return { k, fonte: sf ? 'sheet mon_' + k : 'SP.' + ED[k].spr, sz: sz(sf ? sf[0] : pick(SP[ED[k].spr])) };
    });
    return { kael: sz(pick(SP.kael)), npcs, mons, MON_H };
  });
  const L = ['# Tamanhos reais no jogo', '', 'Gerado por `scripts/registro/tamanhos.js`. Não editar à mão.', '',
    `- Jogador (Kael): ${r.kael[0]}×${r.kael[1]} px, desenhado sem escala.`,
    `- Monstros e chefe: altura fixa de ${r.MON_H} px (\`MON_H\`); largura proporcional ao sprite. Sprite nativo listado abaixo.`,
    '- NPCs: desenhados sem escala, pés na linha y+6.', '',
    '## Jogador e NPCs', '', '| Id | Nome | Largura × altura (px) |', '|---|---|---|',
    `| kael | Kael (jogador) | ${r.kael.join('×')} |`,
    ...r.npcs.map(n => `| ${n.id} | ${n.nome} | ${n.sz ? n.sz.join('×') : '-'} |`), '',
    '## Monstros (sprite nativo; escala para altura de ' + r.MON_H + ' px)', '', '| Tipo | Fonte | Nativo (px) | Escala |', '|---|---|---|---|',
    ...r.mons.map(m => `| ${m.k} | ${m.fonte} | ${m.sz ? m.sz.join('×') : '-'} | ${m.sz ? (r.MON_H / m.sz[1]).toFixed(2) : '-'} |`), ''];
  fs.writeFileSync(path.join(ROOT, 'docs', 'registro', 'TAMANHOS.md'), L.join('\n'), 'utf-8');
  console.log('ok', r.npcs.length, 'npcs', r.mons.length, 'monstros');
  await b.close();
})();
