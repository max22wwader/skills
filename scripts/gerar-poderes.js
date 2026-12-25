// Gera docs/PODERES.md (ficha tecnica dos 36 poderes e inventario das magias antigas) a partir do jogo.
// Uso: node scripts/gerar-poderes.js [saida.json]
const fs = require('fs'), path = require('path');
const raiz = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'web2d/aetherion_soulknight.html'), 'utf8');
const pega = (nome, fim) => { const i = html.indexOf('const ' + nome + '='); const j = html.indexOf(fim, i); if (i < 0 || j < 0) throw new Error(nome); return eval('(' + html.slice(i + nome.length + 7, j + fim.length - 1) + ')'); };
const PODERES = pega('PODERES', '}];'), FICHA = pega('FICHA', "]};"), SPELLS = pega('SPELLS', '}];');
global.window = {}; eval(fs.readFileSync(path.join(raiz, 'web2d/poderes_arte.js'), 'utf8'));
const A = window.PODERES_ARTE;
const PJ = [['Tecedor de Elementos', 'Elementos (fogo, água/gelo, terra e ar)', 'tecedor_elementos'], ['Portador da Brasa', 'Piromancia', 'portador_brasa'], ['Vigia da Geada', 'Gelo e água', 'vigia_geada'], ['Kael Varnen', 'Trevas', 'kael_varnen'], ['Guardião da Aurora', 'Luz sagrada', 'guardiao_aurora'], ['Caminhante do Vazio', 'Vazio dimensional', 'caminhante_vazio']];
const proj = new Set(fs.readdirSync(path.join(raiz, 'assets/skills')).filter(d => !d.includes('.')).flatMap(d => { const q = path.join(raiz, 'assets/skills', d, 'projectiles'); return fs.existsSync(q) ? fs.readdirSync(q).map(f => f.slice(0, -4)) : []; }));
const n = v => String(v).replace('.', ',');
const area = ([f, , r]) => f === 'linha' ? 'linha de ' + Math.round(r * 6.3) + ' px' : f === 'cone' ? 'cone de ' + Math.round(r * 57.3) + '°' : 'raio de ' + r + ' px';
let o = '# Poderes dos seis personagens\n\nGerado por `node scripts/gerar-poderes.js`; não editar à mão. Medidas em pixels de tela. Dano com arma e personagem no nível 1. "Alvo" = inimigo mais próximo ou ponto à frente.\n\nArte em `assets/skills/<personagem>/{icons,projectiles,effects,animations}/<ID>.png`, recortada das folhas do autor por `scripts/fatiar_poderes.py`. Fases da animação: surgimento, ciclo, impacto e fim; a conjuração usa a arma do personagem (`animations/conjuracao.png`).\n';
PJ.forEach(([nome, escola, dir], c) => {
  o += `\n## ${nome}\n\nEscola: ${escola}. Pasta: \`assets/skills/${dir}/\`.\n\n| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const p of PODERES.filter(p => p.cls === c)) { const f = FICHA[p.id], q = A[p.id].fases; o += `| ${p.n} | \`${p.id}\` | ${p.tipo} | ${p.cost} | ${n(p.cd)} s | ${f[0] === 'eu' ? 'em si' : f[0] === 'alvo' ? 'alvo' : f[1] + ' px'} | ${area(f)} | ${f[3] ? n(f[3]) + ' s' : 'imediata'} | ${f[4].toLowerCase()} | ${p.d.toLowerCase()} | ${proj.has(p.id) ? 'projectiles' : 'effects'} | ${q.surge[1]}+${q.ciclo[1]}+${q.impacto[1]}+${q.fim[1]} |\n`; }
});
o += '\n## Magias anteriores (mantidas sem mudança)\n\n| Nome | ID | Tipo | Custo | Recarga | Descrição |\n|---|---|---|---|---|---|\n';
for (const s of SPELLS) o += `| ${s.n} | \`${s.id}\` | ${s.tipo || 'ataque'} | ${s.id === 'pacto' ? '1 vida' : s.cost} | ${n(s.cd || 0)} s | ${(s.d || '').toLowerCase()} |\n`;
fs.writeFileSync(path.join(raiz, 'docs/PODERES.md'), o);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(PODERES.map(p => ({ ...p, f: FICHA[p.id], dir: PJ[p.cls][2], pj: PJ[p.cls][0], esc: PJ[p.cls][1] }))));
console.log(PODERES.length, SPELLS.length);
