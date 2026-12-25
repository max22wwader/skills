// Gera docs/ARMAS.md com o catalogo, as chances e as magias por classe lidos do proprio jogo. Uso: node scripts/gerar-armas.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage();
  await p.goto('file://' + path.join(R, 'web2d', 'aetherion_soulknight.html')); await p.waitForFunction(() => SAVE_READY);
  const md = await p.evaluate(() => {
    const o = ['# Armas, loot e classes', '', 'Arquivo gerado por `node scripts/gerar-armas.js`; não editar à mão.', '',
      '## Chance de arma por origem', '', '| Origem | Chance |', '|---|---|', `| Monstro comum | ${LOOT.monstro * 100}% |`, `| Baú comum e baú da sala do chefe | ${LOOT.bau * 100}% |`, `| Chefe | ${LOOT.chefe * 100}% (e 35% de uma segunda) |`, `| Baú secreto e sala do tesouro | ${LOOT.secreta * 100}% |`, '',
      'Animal pacífico (cervo) não entrega arma. Arma já possuída (bolsa, baú ou caída no chão) tem chance 0; sem arma elegível, nada é entregue.', '',
      '## Raridade e nível', '', '| Raridade | Peso | Multiplicador |', '|---|---|---|', ...[0, 1, 2, 3, 4].map(i => `| ${RARN[i]} | ${RARW[i]} | ${RARM[i].toFixed(2)} |`), '', '| Nível | Peso |', '|---|---|', ...NVW.map((v, i) => `| ${i + 1} | ${v} |`), '',
      'Nível máximo sorteado pelo nível do personagem: 1–2 → 1; 3–5 → 2; 6–8 → 3; 9–11 → 4; 12 ou mais → 5. Na masmorra vale também o andar + 1; chefes somam 1. Origem com 100% sobe o limite só quando não sobra arma elegível.', '',
      '## Magias por classe', '', '| Classe | Arma inicial | Escolas | Magias | F / R |', '|---|---|---|---|---|',
      ...CLS.map((c, s) => `| ${KSK[s].name} | ${WD_[c.ini].n} | ${c.esc.join(', ')} | ${magiasDe(s).map(i => SPELLS[i].n).join(', ')} | ${c.sk.map(k => SPELLS.find(q => q.id === k).n).join(' / ')} |`), ''];
    CLS.forEach((c, s) => { o.push('## ' + KSK[s].name + ' — ' + c.tipo, '', '| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |', '|---|---|---|---|---|---|---|');
      for (const k of WORDER) { const w = WD_[k]; if (w.cls === s) o.push(`| \`${k}\` | ${w.n} | ${RARN[w.rar]} | ${w.nv} | ${w.dmg} | ${w.els && w.els.length > 1 ? 'os quatro' : ELPT[w.els && s === 0 ? w.els[0] : w.elem]} | ${k === c.ini ? 'inicial' : w.chefe ? 'chefe: ' + REALMS.find(r => r.id === w.chefe).n : w.bio.join(', ')} |`); } o.push(''); });
    o.push('## Armas anteriores ao sistema', '', 'Não são mais sorteadas nem vendidas. Continuam nos saves antigos e funcionam para os personagens que já existiam, quando a escola da classe permite.', '', WORDER.filter(k => WD_[k].cls === undefined).map(k => WD_[k].n).join(', ') + '.', '');
    return o.join('\n');
  });
  fs.writeFileSync(path.join(R, 'docs', 'ARMAS.md'), md); console.log('armas:', (md.match(/^\| `/gm) || []).length); await b.close();
})();
