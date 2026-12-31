'use strict';
// Configuracoes e saves do usuario: validacao e gravacao atomica. Sem dependencia do Electron (testavel em Node).
const fs = require('fs'), path = require('path');

const RESOLUCOES = [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]];
const OPCOES = {
  modo: ['janela', 'semBordas', 'telaCheia'],
  tamanho: ['auto', ...RESOLUCOES.map(r => r.join('x'))],
  escala: ['preencher', 'proporcional', 'inteira'],
  filtro: ['nitido', 'suave'],
  fps: [0, 30, 60, 120],
  pausarSemFoco: [true, false],
  mostrarFps: [false, true],
  sensibilidade: [1, 2, 3, 4, 5],
};
const PADRAO = {
  modo: 'janela', tamanho: 'auto', escala: 'preencher', filtro: 'nitido', fps: 0,
  pausarSemFoco: true, mostrarFps: false, sensibilidade: 3, teclas: {}, janela: null,
};
const TECLA = /^[A-Za-z0-9]{1,24}$/;
const LIMITE_SAVE = 8 * 1024 * 1024;
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);

function validar(bruto) {
  const c = { ...PADRAO, teclas: {} };
  if (!objeto(bruto)) return c;
  for (const k in OPCOES) if (OPCOES[k].includes(bruto[k])) c[k] = bruto[k];
  if (objeto(bruto.teclas)) {
    const pares = Object.entries(bruto.teclas).slice(0, 80);
    const valido = pares.every(([a, b]) => TECLA.test(a) && typeof b === 'string' && TECLA.test(b));
    // duas acoes na mesma tecla deixariam uma delas inacessivel
    if (valido && new Set(pares.map(p => p[1])).size === pares.length) c.teclas = Object.fromEntries(pares);
  }
  const j = bruto.janela;
  if (objeto(j) && ['x', 'y', 'width', 'height'].every(k => Number.isInteger(j[k])) && j.width >= 320 && j.height >= 180)
    c.janela = { x: j.x, y: j.y, width: j.width, height: j.height, max: j.max === true };
  return c;
}

function gravarAtomico(arq, texto) {
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  const tmp = arq + '.tmp', fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, texto); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, arq);
}
function lerConfig(arq) {
  try { return validar(JSON.parse(fs.readFileSync(arq, 'utf8'))); } catch { return validar(null); }
}

function saveValido(texto) {
  if (typeof texto !== 'string' || !texto || texto.length > LIMITE_SAVE) return false;
  // __proto__ num save so existe se alguem o adulterou
  try { const s = JSON.parse(texto, (k, v) => { if (k === '__proto__') throw new Error('save adulterado'); return v; }); return objeto(s) && Number.isFinite(s.coins) && objeto(s.weapons); } catch { return false; }
}
function lerTexto(arq) { try { return fs.statSync(arq).size > LIMITE_SAVE * 4 ? null : fs.readFileSync(arq, 'utf8'); } catch { return null; } }
// Uma copia por dia, as 7 mais recentes: protege tambem de um save valido porem estragado.
const copias = arq => { const d = path.join(path.dirname(arq), 'copias'); try { return fs.readdirSync(d).filter(n => /^save-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse().map(n => path.join(d, n)); } catch { return []; } };
function copiaDiaria(arq, texto, dia = new Date().toISOString().slice(0, 10)) {
  const alvo = path.join(path.dirname(arq), 'copias', `save-${dia}.json`);
  if (fs.existsSync(alvo)) return;
  gravarAtomico(alvo, texto); for (const velha of copias(arq).slice(7)) fs.unlinkSync(velha);
}
function gravarSave(arq, texto) {
  if (!saveValido(texto)) return false;
  const anterior = lerTexto(arq);
  if (anterior === texto) return true;
  if (anterior && saveValido(anterior)) { gravarAtomico(arq + '.bak', anterior); try { copiaDiaria(arq, anterior); } catch {} } // falha na copia extra nao impede salvar
  else if (anterior) gravarAtomico(arq + '.corrompido', anterior);
  gravarAtomico(arq, texto);
  return true;
}
function lerSave(arq) {
  for (const a of [arq, arq + '.bak', ...copias(arq)]) { const t = lerTexto(a); if (saveValido(t)) return t; }
  return null;
}

function saveMaisNovo(arqs) {
  return arqs.map(lerSave).filter(Boolean).sort((a, b) => (JSON.parse(b)._t || 0) - (JSON.parse(a)._t || 0))[0] || null;
}

// Tamanho do conteudo (em DIP) para um monitor. `area` = area util, `fator` = densidade de pixels.
function tamanhoJanela(tamanho, area, fator = 1) {
  const maxW = area.width - 16, maxH = area.height - 48; // bordas e barra de titulo
  const cabe = ([w, h]) => w / fator <= maxW && h / fator <= maxH;
  let r = RESOLUCOES.find(q => q.join('x') === tamanho);
  if (!r || !cabe(r)) r = RESOLUCOES.filter(cabe).pop();
  if (r) return { width: Math.round(r[0] / fator), height: Math.round(r[1] / fator) };
  const s = Math.min(maxW / 16, maxH / 9);
  return { width: Math.floor(s * 16), height: Math.floor(s * 9) };
}
const resolucoesPara = (area, fator = 1) => RESOLUCOES
  .filter(([w, h]) => w / fator <= area.width - 16 && h / fator <= area.height - 48).map(r => r.join('x'));
// A posicao salva so vale se um pedaco util da janela ainda aparece em algum monitor.
function visivel(j, areas) {
  return areas.some(a => Math.min(j.x + j.width, a.x + a.width) - Math.max(j.x, a.x) >= 160 &&
    j.y >= a.y - 8 && j.y <= a.y + a.height - 60);
}
// Caminho pedido pela pagina -> arquivo dentro de `raiz`, ou null.
function resolverArquivo(raiz, pathname) {
  let p; try { p = decodeURIComponent(pathname); } catch { return null; }
  if (p.includes('\0') || p.includes('\\') || p.includes(':')) return null;
  const alvo = path.resolve(raiz, '.' + path.posix.normalize('/' + p));
  return alvo.startsWith(path.resolve(raiz) + path.sep) ? alvo : null;
}

module.exports = { OPCOES, PADRAO, validar, gravarAtomico, lerConfig, saveValido, lerTexto, gravarSave, copiaDiaria, lerSave, saveMaisNovo, tamanhoJanela, resolucoesPara, visivel, resolverArquivo };
