// Gera docs/ARMAS.md (catalogo do arsenal, personagens e compatibilidade) lido do proprio jogo.
// Uso: node scripts/gerar-armas.js [--html jogo.html] [--saida ARMAS.md] [--icones pasta]
// Nao grava nada (codigo 1) se o catalogo do jogo nao seguir o formato do arsenal de 92 armas.
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..');
const TOTAL = 92;
const n = v => String(v).replace('.', ',');
const pct = v => n(+(v * 100).toFixed(1)) + '%';
const cel = v => String(v).replace(/\|/g, '\\|');

// roda dentro da pagina: so le as tabelas do jogo
function coleta() {
  const s0 = SAVE.skin, loja = CLS.map((c, s) => { SAVE.skin = s; const l = SHOPW(); SAVE.skin = s0; return l; });
  const arte = window.ARMAS_ARTE || {};
  return {
    armas: WORDER.map(id => { const w = WD_[id]; return { id, n: w.n, cls: w.cls, fam: w.fam, nv: w.nv, rar: w.rar, elem: w.elem, els: w.els, dmg: w.dmg, cd: w.cd, cost: w.cost || 0, bio: w.bio, chefe: w.chefe, evo: w.evo, evoOf: w.evoOf, arte: !!arte[id], usa: CLS.map((c, s) => s).filter(s => usavel(id, s)) }; }),
    soltas: Object.keys(WD_).filter(k => !WORDER.includes(k)),
    classes: CLS.map((c, s) => ({ nome: KSK[s].name, tipo: c.tipo, ini: c.ini, esc: c.esc, loja: loja[s], poderes: SPELLS.filter(q => podeMagia(q.id, s)).map(q => ({ n: q.n, poder: !!q.poder, sup: q.tipo === 'suprema' })) })),
    loot: LOOT, rarn: RARN, rarw: RARW, elpt: ELPT, reinos: REALMS.map(r => [r.id, r.n]),
  };
}

const pasta = d => new Set(fs.existsSync(d) ? fs.readdirSync(d) : []);
const origemEvo = (d, w) => w.evoOf || (d.armas.find(o => o.evo === w.id) || {}).id;

// problemas que impedem gerar o documento
function confere(d, icones) {
  const e = [], ids = d.armas.map(w => w.id), tem = new Set(ids);
  if (ids.length !== TOTAL) e.push(`${ids.length} armas no jogo; o arsenal tem ${TOTAL}`);
  if (tem.size !== ids.length) e.push('IDs repetidos em WORDER');
  if (d.soltas.length) e.push('em WD_ mas fora de WORDER: ' + d.soltas.join(', '));
  for (const w of d.armas) {
    const f = [];
    if (!d.classes[w.cls]) f.push('sem classe'); if (!w.fam) f.push('sem família');
    if (!(w.nv >= 1 && w.nv <= 5)) f.push('nível fora de 1 a 5'); if (!(w.rar >= 0 && w.rar <= 5)) f.push('raridade fora de 0 a 5');
    if (!(w.dmg > 0) || !(w.cd > 0)) f.push('sem dano ou cadência');
    if (!w.arte) f.push('sem arte em ARMAS_ARTE'); if (!icones.has(w.id + '.png')) f.push('sem ícone');
    if (w.usa.join() !== String(w.cls)) f.push('usável por ' + (w.usa.length ? 'classes ' + w.usa.join('/') : 'ninguém'));
    if (w.evo && !tem.has(w.evo)) f.push('evolui para arma inexistente ' + w.evo);
    if (!origem(d, w).length) f.push('sem origem');
    if (f.length) e.push(w.id + ': ' + f.join('; '));
  }
  d.classes.forEach(c => { if (!tem.has(c.ini)) e.push(`${c.nome}: arma inicial ${c.ini} não existe`); });
  return e;
}

function origem(d, w) {
  const o = [], c = d.classes[w.cls], ev = origemEvo(d, w);
  if (c && c.ini === w.id) o.push('inicial');
  if (ev) o.push('evolução de `' + ev + '` no ferreiro');
  if (w.bio && w.bio.length) o.push('monstros, baús e Vesper');
  if (w.chefe) o.push('chefe: ' + (d.reinos.find(r => r[0] === w.chefe) || [, w.chefe])[1]);
  if (c && c.loja.includes(w.id)) o.push('loja');
  return o;
}

function monta(d, relIcones) {
  const nome = id => (d.armas.find(w => w.id === id) || { n: id }).n, da = s => d.armas.filter(w => w.cls === s);
  const fams = l => [...new Set(l.map(w => w.fam))].join(', ');
  const o = ['# Armas, classes e compatibilidade', '', 'Arquivo gerado por `node scripts/gerar-armas.js`; não editar à mão.', '',
    `${d.armas.length} armas, cada uma com desenho próprio e de uma só classe. Dano sem reforço e com personagem no nível 1.`, '',
    '## Personagens', '', '| Personagem | Arma inicial | Famílias | Armas | Escolas | Poderes | Magias anteriores |', '|---|---|---|---|---|---|---|'];
  d.classes.forEach((c, s) => {
    const p = c.poderes.filter(q => q.poder), a = c.poderes.filter(q => !q.poder);
    o.push(`| ${c.nome} | ${cel(nome(c.ini))} (\`${c.ini}\`) | ${fams(da(s))} | ${da(s).length} | ${c.esc.join(', ')} | ${p.map(q => cel(q.n) + (q.sup ? ' (suprema)' : '')).join(', ') || '-'} | ${a.map(q => cel(q.n)).join(', ') || '-'} |`);
  });
  o.push('', '## Regras de compatibilidade', '',
    '- Cada arma pertence a uma classe (`cls`); só ela equipa, recebe por sorteio e compra a arma.',
    '- Magias e poderes seguem o personagem e suas escolas, não a arma equipada.',
    '- O nível da arma é fixo no cadastro. O reforço do ferreiro (0 a 5) aparece à parte, como "+N".',
    '- O sorteio usa só armas da classe atual, do bioma e do nível liberado, nunca as já possuídas; sem arma elegível, não cai arma.',
    '- Arma de evolução sem bioma nem chefe só vem do ferreiro, a partir da arma indicada na coluna Origem.',
    '- Arma antiga de saves sem equivalente fica registrada em `SAVE.legado`; arma herdada de outra classe aparece travada na bolsa.', '',
    '## Chance de arma por origem', '', '| Origem | Chance |', '|---|---|',
    `| Monstro comum | ${pct(d.loot.monstro)} |`, `| Baú comum e baú da sala do chefe | ${pct(d.loot.bau)} |`, `| Chefe | ${pct(d.loot.chefe)} |`, `| Baú secreto e sala do tesouro | ${pct(d.loot.secreta)} |`, '',
    '| Raridade | Peso no sorteio | Armas |', '|---|---|---|', ...d.rarn.map((r, i) => `| ${r} | ${d.rarw[i] || 0} | ${d.armas.filter(w => w.rar === i).length} |`), '');
  d.classes.forEach((c, s) => {
    o.push(`## ${c.nome} — ${c.tipo}`, '', '| Ícone | Arma | ID | Família | Nível | Raridade | Elemento | Dano | Cadência | Custo | Biomas | Origem |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const w of da(s)) o.push(`| ![${cel(w.n)}](${relIcones}/${w.id}.png) | ${cel(w.n)} | \`${w.id}\` | ${w.fam} | ${w.nv} | ${d.rarn[w.rar]} | ${(w.els && w.els.length ? w.els : [w.elem]).map(e => d.elpt[e] || e).join(', ')} | ${n(w.dmg)} | ${n((1 / w.cd).toFixed(2))}/s | ${n(w.cost)} | ${(w.bio || []).join(', ') || '-'} | ${origem(d, w).join('; ')} |`);
    o.push('');
  });
  return o.join('\n');
}

async function le(html) {
  const { chromium } = require('playwright'), b = await chromium.launch({ args: ['--no-sandbox'] });
  try { const p = await b.newPage(); await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => SAVE_READY); return await p.evaluate(coleta); } finally { await b.close(); }
}

module.exports = { confere, monta };
if (require.main === module) (async () => {
  const op = (k, v) => { const i = process.argv.indexOf('--' + k); return i > 0 ? path.resolve(process.argv[i + 1]) : v; };
  const saida = op('saida', path.join(R, 'docs', 'ARMAS.md')), icones = op('icones', path.join(R, 'assets', 'weapons', 'icons'));
  const d = await le(op('html', path.join(R, 'web2d', 'aetherion_soulknight.html'))), e = confere(d, pasta(icones));
  if (e.length) { console.error(`${path.basename(saida)} não foi gerado, ${e.length} problema(s):\n- ` + e.slice(0, 15).join('\n- ')); process.exit(1); }
  fs.writeFileSync(saida, monta(d, path.relative(path.dirname(saida), icones).split(path.sep).join('/')));
  console.log('armas:', d.armas.length);
})().catch(e => { console.error(e); process.exit(1); });
