// Gera um unico HTML com a arte embutida, para testar fora do repositorio.
// Uso: node scripts/empacotar_jogo.js <saida.html>
const fs = require('fs'), path = require('path');
const dir = path.resolve(__dirname, '..', 'web2d');
let html = fs.readFileSync(path.join(dir, 'aetherion_soulknight.html'), 'utf8');
for (const arq of ['monstros_biomas.js', 'cenario_biomas.js', 'personagens.js', 'casas_vilas.js', 'poderes_arte.js', 'armas_arte.js', 'arsenal.js']) {
  const tag = `<script src="${arq}"></script>`;
  if (html.split(tag).length !== 2) throw new Error('tag nao encontrada: ' + arq);
  const js = fs.readFileSync(path.join(dir, arq), 'utf8');
  html = html.replace(tag, () => '<script>\n' + js + '</script>');
}
fs.writeFileSync(process.argv[2], html);
