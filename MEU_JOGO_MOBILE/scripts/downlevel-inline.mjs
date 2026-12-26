// Converte o script inline do index.html para ES2017 (WebViews Android antigas não
// aceitam ?? e ?. e falham a carga inteira do jogo). Mesma lógica, sintaxe mais antiga.
import { readFileSync, writeFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

const file = new URL('../www/index.html', import.meta.url).pathname;
const html = readFileSync(file, 'utf8');
let count = 0;
const out = html.replace(/(<script(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/g, (_, open, code, close) => {
  if (!code.trim()) return _;
  count++;
  const { code: js } = transformSync(code, { target: 'es2017', loader: 'js' });
  return open + '\n' + js + close;
});
writeFileSync(file, out);
console.log('scripts inline convertidos para es2017:', count);
