// Gera web2d/arsenal.js: catalogo novo de armas (92 = 81 de familia + 6 iniciais + 5 reliquias).
// Uso: node scripts/gerar_arsenal.js
// Deterministico. Confere os IDs contra web2d/armas_arte.js e falha se algo nao bater.
'use strict';
const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const SAIDA = path.join(RAIZ, 'web2d', 'arsenal.js');
const ARTE = path.join(RAIZ, 'web2d', 'armas_arte.js');

// ---- familias: atributos-base (cd, dmg, range, arc), tipo de motor, categoria de animacao
const FAM = {
  adaga:   { n: 'Adaga',         cd: .24, dmg: 7.5, range: 24, arc: 1.8, type: 'melee', cat: 'adaga' },
  arco:    { n: 'Arco',          cd: .40, dmg: 12,  type: 'arrow', cat: 'arco' },
  besta:   { n: 'Besta',         cd: .62, dmg: 19,  type: 'arrow', cat: 'arco' },
  cetro:   { n: 'Cetro',         cd: .40, dmg: 10,  cat: 'cajado' },
  escudo:  { n: 'Escudo',        cd: .50, dmg: 13,  range: 24, arc: 2.4, type: 'melee', cat: 'espada' },
  espada:  { n: 'Espada',        cd: .42, dmg: 13,  range: 34, arc: 2.6, type: 'melee', cat: 'espada' },
  espadao: { n: 'Espadao',       cd: .62, dmg: 19,  range: 40, arc: 3.0, type: 'melee', cat: 'espada' },
  foice:   { n: 'Foice',         cd: .58, dmg: 16.5, range: 42, arc: 3.6, type: 'melee', cat: 'espada' },
  grimorio:{ n: 'Grimorio',      cd: .55, dmg: 4,   type: 'book', cat: 'especial' },
  lanca:   { n: 'Lanca',         cd: .46, dmg: 14,  range: 50, arc: .7, type: 'melee', cat: 'lanca', thrust: 1 },
  machado: { n: 'Machado',       cd: .70, dmg: 21,  range: 32, arc: 3.2, type: 'melee', cat: 'machado', quake: 1 },
  duplo:   { n: 'Machado Duplo', cd: .36, dmg: 11,  range: 30, arc: 3.0, type: 'melee', cat: 'espada' },
  martelo: { n: 'Martelo',       cd: .80, dmg: 24,  range: 30, arc: 2.6, type: 'melee', cat: 'machado', quake: 1 },
  cajado:  { n: 'Cajado',        cd: .40, dmg: 10,  cat: 'cajado' },
};
// linhas (materia / estilo) de cada familia; cajado: so as 3 que nao sao iniciais
const LINHAS = {
  adaga: ['aco', 'osso', 'veneno', 'gelo', 'sombra', 'luz'],
  arco: ['madeira', 'natureza', 'gelo', 'sombra', 'raio', 'luz'],
  besta: ['madeira', 'bronze', 'gelo', 'fogo', 'sombra', 'luz'],
  cajado: ['madeira', 'vazio', 'luz'],
  cetro: ['madeira', 'natureza', 'fogo', 'gelo', 'vazio', 'luz'],
  escudo: ['madeira', 'bronze', 'fogo', 'gelo', 'vazio', 'luz'],
  espada: ['aco', 'bronze', 'fogo', 'gelo', 'vazio', 'luz'],
  espadao: ['aco', 'serrilhado', 'fogo', 'gelo', 'vazio', 'luz'],
  foice: ['ferro', 'osso', 'sombra', 'gelo', 'fogo', 'luz'],
  grimorio: ['comum', 'natureza', 'fogo', 'gelo', 'vazio', 'luz'],
  lanca: ['ferro', 'bronze', 'agua', 'gelo', 'fogo', 'luz'],
  machado: ['aco', 'tribal', 'sombra', 'fogo', 'gelo', 'luz'],
  duplo: ['aco', 'tribal', 'sombra', 'fogo', 'gelo', 'luz'],
  martelo: ['aco', 'bronze', 'pedra', 'fogo', 'gelo', 'luz'],
};
// classe dona: 0 Tecedor, 1 Brasa, 2 Geada, 3 Kael, 4 Aurora, 5 Vazio
const DONO = (fam, lin) => {
  if (lin === 'fogo') return 1;
  if (lin === 'gelo') return 2;
  if (lin === 'luz') return 4;
  if (lin === 'vazio') return 5;
  if (lin === 'sombra') return 3;
  const k = fam + '_' + lin;
  const VAZIO = ['adaga_osso', 'adaga_aco', 'besta_madeira', 'besta_bronze', 'lanca_ferro', 'foice_ferro', 'foice_osso', 'escudo_madeira'];
  const KAEL = ['espada_aco', 'espada_bronze', 'espadao_aco', 'espadao_serrilhado', 'machado_aco', 'machado_tribal', 'duplo_aco', 'duplo_tribal', 'martelo_aco', 'escudo_bronze'];
  const TECEDOR = ['arco_madeira', 'arco_natureza', 'arco_raio', 'cajado_madeira', 'cetro_madeira', 'cetro_natureza', 'grimorio_comum', 'grimorio_natureza', 'lanca_bronze', 'lanca_agua', 'martelo_bronze', 'martelo_pedra', 'adaga_veneno'];
  if (VAZIO.includes(k)) return 5;
  if (KAEL.includes(k)) return 3;
  if (TECEDOR.includes(k)) return 0;
  return -1;
};
// elemento do cadastro (motor)
const ELEM = { sombra: 'dark', vazio: 'arcane', luz: 'light', gelo: 'ice', fogo: 'fire', natureza: 'poison', veneno: 'poison', agua: 'water', raio: 'elec' };
const EPI = {
  aco: 'de Aço', osso: 'de Osso', veneno: 'Peçonhenta', gelo: 'de Gelo', sombra: 'Sombria', luz: 'da Luz',
  madeira: 'de Madeira', natureza: 'Natural', raio: 'do Raio', fogo: 'Ígnea', vazio: 'do Vazio', bronze: 'de Bronze',
  ferro: 'de Ferro', agua: 'das Marés', pedra: 'de Pedra', tribal: 'Tribal', serrilhado: 'Serrilhada', comum: 'Comum',
};
// tipo de motor do cajado e do cetro por classe dona
const TIPO_MAGICO = {
  0: { type: 'elem', els: ['fire', 'water', 'earth', 'wind'], elem: 'fire' },
  1: { type: 'proj' }, 2: { type: 'shards' }, 3: { type: 'dark' }, 4: { type: 'luz' }, 5: { type: 'orb' },
};

// ---- niveis e raridades por ordem dentro da classe (padrao do desenho)
const NV = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5];
const RAR = [0, 1, 2, 0, 1, 2, 1, 2, 3, 1, 2, 3, 2, 3, 4, 4];
const RARM = [1, 1.15, 1.35, 1.65, 2, 2];
const nvBase = n => 1 + .1 * (n - 1);

// ---- biomas: nivel maximo e vizinhos (mesmo clima)
const BIOMAS = {
  planicie: { max: 2 }, floresta: { max: 2 }, praia: { max: 3 }, lago: { max: 3 }, pantano: { max: 3 },
  selva: { max: 4 }, montanha: { max: 4 }, deserto: { max: 4 }, tundra: { max: 5 }, encantada: { max: 5 },
  vulcanica: { max: 5 }, masmorra: { max: 5 },
};
const BIO_ORDEM = Object.keys(BIOMAS);
// chefes de reino para armas de alta raridade (5 por classe, ciclo)
const REINOS = ['gelo', 'selva', 'deserto', 'masmorra', 'trama'];

// ---- iniciais e reliquias (ids existentes no jogo)
const INICIAIS = [
  { id: 'cajado_elemental', n: 'Cajado Elemental', cls: 0, cost: 3, cd: .32, dmg: 10, type: 'elem', els: ['fire', 'water', 'earth', 'wind'], elem: 'fire', cat: 'cajado', nv: 1, rar: 0, price: 60, desc: 'ALTERNA FOGO, AGUA, TERRA E AR', evo: 'reliquia_tecedor' },
  { id: 'fogo', n: 'Espada de Fogo', cls: 1, cost: 3, cd: .3, dmg: 11, type: 'melee', range: 34, arc: 2.6, elem: 'fire', cat: 'espada', nv: 1, rar: 0, price: 60, desc: 'ATAQUE CORPO A CORPO', evo: 'reliquia_brasa' },
  { id: 'gelo', n: 'Cajado de Gelo', cls: 2, cost: 4, cd: .55, dmg: 8, type: 'shards', elem: 'ice', cat: 'cajado', nv: 1, rar: 0, price: 60, desc: 'CRISTAIS CONGELANTES', evo: 'reliquia_geada' },
  { id: 'espada_obscura', n: 'Espada Obscura', cls: 3, cd: .42, dmg: 13, type: 'melee', range: 34, arc: 2.6, elem: 'dark', cat: 'espada', nv: 1, rar: 0, price: 60, desc: 'CORTE SOMBRIO QUE ABSORVE ENERGIA', trail: '#8a4ad8', evo: 'reliquia_kael' },
  { id: 'cetro_aurora', n: 'Cetro da Aurora', cls: 4, cost: 2, cd: .34, dmg: 10, type: 'luz', elem: 'light', cat: 'cetro', nv: 1, rar: 0, price: 60, desc: 'RAIO DE LUZ PERFURANTE', evo: 'arma_cajado_luz' },
  { id: 'adaga_vazio', n: 'Adaga do Vazio', cls: 5, cd: .24, dmg: 7.5, type: 'melee', range: 24, arc: 1.8, elem: 'arcane', cat: 'adaga', nv: 1, rar: 0, price: 60, desc: 'GOLPES RAPIDOS DO VAZIO', trail: '#c084fc', evo: 'reliquia_vazio' },
];
const RELIQUIAS = [
  { id: 'reliquia_tecedor', n: 'Relicario do Tecedor', cls: 0, cd: .32, dmg: 14, type: 'elem', els: ['fire', 'water', 'earth', 'wind'], elem: 'fire', cat: 'cajado', nv: 5, rar: 5, evoOf: 'cajado_elemental', desc: 'OS QUATRO ELEMENTOS EM UM SO CAJADO' },
  { id: 'reliquia_brasa', n: 'Reliquia de Brasa', cls: 1, cd: .3, dmg: 16, type: 'proj', elem: 'fire', cat: 'cajado', nv: 5, rar: 5, evoOf: 'fogo', desc: 'O FOGO QUE NUNCA SE APAGA' },
  { id: 'reliquia_geada', n: 'Reliquia de Geada', cls: 2, cd: .55, dmg: 12, type: 'shards', elem: 'ice', cat: 'cajado', nv: 5, rar: 5, evoOf: 'gelo', desc: 'O INVERNO ETERNO EM CRISTAL' },
  { id: 'reliquia_kael', n: 'Reliquia de Kael', cls: 3, cd: .42, dmg: 20, type: 'melee', range: 36, arc: 2.8, elem: 'dark', cat: 'espada', nv: 5, rar: 5, evoOf: 'espada_obscura', trail: '#8a4ad8', desc: 'A LAMINA QUE DEVORA A LUZ' },
  { id: 'reliquia_vazio', n: 'Reliquia do Vazio', cls: 5, cd: .24, dmg: 11, type: 'melee', range: 26, arc: 1.9, elem: 'arcane', cat: 'adaga', nv: 5, rar: 5, evoOf: 'adaga_vazio', trail: '#c084fc', desc: 'O NADA AFIADO EM ADAGA' },
];

// ---- monta as armas de familia
const armas = [];
const porClasse = [[], [], [], [], [], []];
for (const fam of Object.keys(LINHAS)) {
  for (const lin of LINHAS[fam]) {
    const cls = DONO(fam, lin);
    if (cls < 0) throw new Error('sem classe: ' + fam + '_' + lin);
    if (fam === 'cajado' && ['madeira', 'vazio', 'luz'].indexOf(lin) < 0) continue;
    porClasse[cls].push({ fam, lin });
  }
}
const contaTotal = porClasse.reduce((s, l) => s + l.length, 0);
if (contaTotal !== 81) throw new Error('esperadas 81 armas de familia, achei ' + contaTotal);

porClasse.forEach((lista, cls) => {
  let chefes = 0;
  lista.forEach((it, i) => {
    const f = FAM[it.fam];
    const nv = NV[i % NV.length], rar = RAR[i % RAR.length];
    const id = 'arma_' + it.fam + '_' + it.lin;
    const magico = f.cat === 'cajado';
    const tm = magico ? TIPO_MAGICO[cls] : null;
    const elem = magico ? (tm.elem || ELEM[it.lin] || 'phys') : (ELEM[it.lin] || 'phys');
    const dano = Math.round(f.dmg * nvBase(nv) * RARM[rar] * 10) / 10;
    const w = {
      id, n: f.n + ' ' + EPI[it.lin], cls, fam: it.fam, nv, rar,
      type: magico ? tm.type : f.type, cat: f.cat, elem, cd: f.cd, dmg: dano,
      price: 0, cost: magico ? 3 + rar : 0,
    };
    if (f.range) { w.range = f.range; w.arc = f.arc; }
    if (f.quake) w.quake = 1;
    if (f.thrust) w.thrust = 1;
    if (tm && tm.els) w.els = tm.els;
    if (f.cat === 'espada' && it.fam === 'duplo') w.trail = '#e0b070';
    w.desc = (rar >= 3 ? 'ARMA RARA: ' : '') + (f.type === 'arrow' ? 'FLECHA PERFURANTE' : f.type === 'book' ? 'PAGINAS DE ' + (elem === 'phys' ? 'PODER BRUTO' : 'PODER ' + elem.toUpperCase()) : magico ? 'CANALIZA ' + (elem === 'phys' ? 'ENERGIA BRUTA' : elem.toUpperCase()) : 'ATAQUE CORPO A CORPO');
    if (nv <= 2 && rar <= 1) w.price = 80 + 60 * rar + 50 * (nv - 1);
    if (rar >= 3 && chefes < 5) { w.chefe = REINOS[chefes]; chefes++; }
    if (!w.chefe) {
      const cand = BIO_ORDEM.filter(b => BIOMAS[b].max >= nv);
      const k = Math.ceil(cand.length / 2), off = (cls * 3 + i) % cand.length;
      w.bio = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(j => cand[(off + j) % cand.length]).slice(0, Math.max(1, k));
    }
    armas.push(w);
  });
});

// ---- iniciais / reliquias / evolucao
const todos = [...INICIAIS.map(i => ({ ...i })), ...armas, ...RELIQUIAS.map(r => ({ ...r }))];
const ids = new Set();
for (const w of todos) { if (ids.has(w.id)) throw new Error('id repetido ' + w.id); ids.add(w.id); }
if (todos.length !== 92) throw new Error('esperadas 92 armas, achei ' + todos.length);
const nomes = new Set();
for (const w of todos) { if (nomes.has(w.n)) throw new Error('nome repetido ' + w.n); nomes.add(w.n); }

// confere com a arte
const win = {};
new Function('window', fs.readFileSync(ARTE, 'utf8'))(win);
const faltam = todos.filter(w => !win.ARMAS_ARTE || !win.ARMAS_ARTE[w.id]).map(w => w.id);
if (faltam.length) throw new Error('sem arte: ' + faltam.join(', '));
const extras = Object.keys(win.ARMAS_ARTE).filter(k => !ids.has(k));
if (extras.length) throw new Error('arte sem arma: ' + extras.join(', '));

// ---- saida
const linhas = todos.map(w => {
  const o = {};
  for (const k of ['id', 'n', 'cls', 'fam', 'nv', 'rar', 'type', 'cat', 'elem', 'cd', 'dmg', 'range', 'arc', 'cost', 'price', 'desc', 'trail', 'quake', 'thrust', 'els', 'bio', 'chefe', 'evo', 'evoOf'])
    if (w[k] !== undefined && w[k] !== null) o[k] = w[k];
  if (o.cost === 0) delete o.cost;
  return '  ' + JSON.stringify(o);
});
const cab = '// GERADO por scripts/gerar_arsenal.js. Nao editar a mao: altere o gerador e rode de novo.\n' +
  '// 92 armas: 81 de familia (arma_<familia>_<linha>), 6 iniciais e 5 reliquias. Nivel fixo; raridade e identidade.\n';
fs.writeFileSync(SAIDA, cab + 'window.ARSENAL=[\n' + linhas.join(',\n') + '\n];\n');
console.log('ok', todos.length, 'armas ->', path.relative(RAIZ, SAIDA));
