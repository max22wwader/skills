// Poderes dos cinco chefes, medidos no jogo ao vivo. Grava docs/registro/CHEFE.md. Uso: node scripts/registro/chefe.js
const path = require('path'), fs = require('fs'); const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); const p = await b.newPage();
  await p.goto('file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(1000);
  await p.evaluate(() => startGame()); await p.waitForTimeout(700); await p.evaluate(() => startRun(0)); await p.waitForTimeout(1200);
  const c = await p.evaluate(() => { sfx = () => {}; updPlay = () => {}; const o = [];
    for (const rk of ['trama', 'gelo', 'selva', 'deserto', 'masmorra']) for (const [id, n, min, f] of CPOD[rk]) for (const ph of [...new Set([min, 2])]) {
      ents.hz = []; ents.en = []; const e = mkEnemy('boss', 208, 110); e.rk = rk; e.ph = ph; P.x = 290; P.y = 150; const d = f(e, ph, 1 - .09 * ph);
      const tipos = {}; for (const h of ents.hz) { const t = h.k === 'zona' ? h.f : h.k; tipos[t] = (tipos[t] || 0) + 1; }
      o.push({ rk, n, min, ph, d, tipos, aviso: Math.min(...ents.hz.map(h => h.pre)), dano: Math.max(...ents.hz.map(h => h.dm)) }); }
    return { o, hp: ED.boss.hp, dmg: ED.boss.dmg, nomes: BOSSN }; });
  const v = x => (Math.round(x * 100) / 100).toString().replace('.', ',');
  const NT = { linha: 'faixa', circ: 'circulo', anel: 'anel', setor: 'cone', xadrez: 'piso alternado', tudo: 'sala inteira com 2 abrigos', corpo: 'corpo movel', muro: 'muro com passagem', cerco: 'cerco com saida', raio: 'raio giratorio' };
  const L = ['# Poderes dos chefes', '', 'Gerado por `scripts/registro/chefe.js` a partir do jogo (`CPOD`). Nao editar a mao.', '',
    `Todos: ${c.hp} PV de base, contato ${c.dmg}. Fase 2 abaixo de 50% e furia abaixo de 25%. Cada fase estreia um poder novo. O jogador fica 0,9 s invencivel apos cada dano.`, ''];
  let at = ''; for (const r of c.o) { if (r.rk !== at) { at = r.rk; L.push(`## ${c.nomes[at]} (${at})`, '', '| Poder | Aparece | Fase medida | Aviso minimo | Dano maximo | Duracao | Pecas |', '|---|---|---|---|---|---|---|'); }
    L.push(`| ${r.n} | fase ${r.min + 1} | ${r.ph + 1} | ${v(r.aviso)} s | ${r.dano} | ${v(r.d)} s | ${Object.entries(r.tipos).map(([k, n]) => n + ' ' + NT[k]).join(', ')} |`);
    const nx = c.o[c.o.indexOf(r) + 1]; if (!nx || nx.rk !== at) L.push(''); }
  fs.writeFileSync(path.join(ROOT, 'docs', 'registro', 'CHEFE.md'), L.join('\n')); console.log('ok chefe'); await b.close();
})().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
