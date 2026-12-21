'use strict';
// Modelo 3D de Kael (puro, sem renderização): valida um arquivo .glb escolhido pelo jogador antes de ele ser lido pelo GLTFLoader.
// Não há modelo embutido: sem arquivo carregado, Kael continua sendo o personagem procedural de blocos.
const GLB_MAGIC = 0x46546c67; // "glTF" lido em little-endian
const GLB_MAX_BYTES = 25 * 1024 * 1024; // limite do protótipo: 25 MB

// file: { name, size, header } onde header é um ArrayBuffer com pelo menos os 12 primeiros bytes do arquivo.
function checkGlbFile(file) {
  if (!file || typeof file.name !== 'string') return { ok: false, reason: 'Arquivo inválido.' };
  if (!/\.glb$/i.test(file.name)) return { ok: false, reason: 'Escolha um arquivo .glb (modelo binário glTF).' };
  if (!(file.size > 0)) return { ok: false, reason: 'O arquivo está vazio.' };
  if (file.size > GLB_MAX_BYTES) return { ok: false, reason: 'Arquivo maior que 25 MB. Reduza o modelo antes de carregar.' };
  if (!file.header || file.header.byteLength < 12) return { ok: false, reason: 'Não foi possível ler o cabeçalho do arquivo.' };
  const dv = new DataView(file.header);
  if (dv.getUint32(0, true) !== GLB_MAGIC) return { ok: false, reason: 'O arquivo não é um glTF binário válido.' };
  const version = dv.getUint32(4, true);
  if (version !== 2) return { ok: false, reason: 'Versão glTF não suportada (use glTF 2.0).' };
  const declared = dv.getUint32(8, true);
  if (declared !== file.size) return { ok: false, reason: 'O tamanho do arquivo não bate com o cabeçalho glTF (arquivo incompleto?).' };
  return { ok: true };
}

// Texto de status mostrado no painel Personagem. state: { source: 'procedural' | 'glb', name?: string }.
function kaelModelStatus(state) {
  if (state && state.source === 'glb' && state.name) return { text: 'Modelo carregado: ' + state.name, active: 'glb' };
  return { text: 'Modelo de blocos (procedural). Você pode carregar um .glb.', active: 'procedural' };
}

module.exports = { GLB_MAGIC, GLB_MAX_BYTES, checkGlbFile, kaelModelStatus };
