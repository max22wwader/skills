'use strict';
// Monta desktop/jogo a partir de web2d (fonte unica do jogo, nunca alterada aqui) e injeta a camada desktop.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const web = path.resolve(__dirname, '../../web2d'), camada = path.resolve(__dirname, '../camada'), out = path.resolve(__dirname, '../jogo');
let html = fs.readFileSync(path.join(web, 'aetherion_soulknight.html'), 'utf8').replace(/\r\n/g, '\n');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
if (!scripts.length) throw new Error('nenhum script de arte encontrado no HTML do jogo');
// impressao digital do jogo em web2d: aparece nas opcoes e e conferida pelos testes
const h = crypto.createHash('sha256'); for (const a of ['aetherion_soulknight.html', ...scripts]) h.update(fs.readFileSync(path.join(web, a)));
const build = h.digest('hex');
const uma = (busca, novo) => { if (html.split(busca).length !== 2) throw new Error('ponto de injecao ausente ou repetido: ' + busca); html = html.replace(busca, () => novo); };
uma(`<script src="${scripts[0]}"></script>`, `<script>window.BUILD='${build}'</script>\n<script src="antes.js"></script>\n<script src="${scripts[0]}"></script>`);
uma('</body>', '<script src="depois.js"></script>\n</body>');
uma('PODE FECHAR ESTA ABA', 'SALVANDO E FECHANDO');
uma(html.match(/const TOQUE=.*/)[0], 'const TOQUE=false; // PC: mantem as dicas de teclado mesmo com tela de toque');
html = html.replace(/<title>.*?<\/title>/, '<title>Aetherion Soulknight</title>');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
fs.writeFileSync(path.join(out, 'index.html'), html);
// a CSP so aceita os scripts embutidos que existiam na montagem (por hash); codigo injetado depois nao roda
const embutidos = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
fs.writeFileSync(path.join(out, 'csp.json'), JSON.stringify(embutidos));
for (const s of scripts) { if (path.basename(s) !== s) throw new Error('caminho inesperado: ' + s); fs.copyFileSync(path.join(web, s), path.join(out, s)); }
for (const s of ['antes.js', 'depois.js']) fs.copyFileSync(path.join(camada, s), path.join(out, s));
console.log('jogo montado:', scripts.length + 3, 'arquivos');
