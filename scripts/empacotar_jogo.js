// Gera um unico HTML com a arte embutida, para testar fora do repositorio.
// Uso: node scripts/empacotar_jogo.js <saida.html>
const fs = require('fs'), path = require('path');
const dir = path.resolve(__dirname, '..', 'web2d');
const html = fs.readFileSync(path.join(dir, 'aetherion_soulknight.html'), 'utf8');
const tag = '<script src="monstros_biomas.js"></script>';
if (html.split(tag).length !== 2) throw new Error('tag do arquivo de monstros nao encontrada');
const js = fs.readFileSync(path.join(dir, 'monstros_biomas.js'), 'utf8');
fs.writeFileSync(process.argv[2], html.replace(tag, () => '<script>\n' + js + '</script>'));
