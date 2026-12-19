#!/usr/bin/env node
'use strict';
// Gera web3d/aethelgard3d.html: protótipo 3D jogável em arquivo único (three.js + motor + banco embutidos; sem CDN, sem texturas).
// Uso: npm run build-web3d
// three.js: web3d/vendor/three.min.js é um bundle tree-shaken (esbuild) de web3d/vendor/three-entry.js (união dos exports do jogo e de web3d/lib: Bone, Skeleton, SkinnedMesh, ...).
//   Regenerar (fora do repositório; three NÃO é dependência do package.json):
//   mkdir /tmp/t3 && cd /tmp/t3 && npm i three esbuild --no-save && cp <repo>/web3d/vendor/three-entry.js .
//   ./node_modules/.bin/esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --target=es2019 --legal-comments=none --outfile=<repo>/web3d/vendor/three.min.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'web3d');
const bundlePath = path.join(root, 'defold', 'custom', 'aethelgard-db.json');
execFileSync(process.execPath, [path.join(__dirname, 'export-bundle.js'), bundlePath], { stdio: 'ignore' });
const mods = ['statuses', 'equipment', 'position', 'summons', 'combat', 'crafting', 'progression', 'survival', 'inventory', 'inventoryUi', 'spellbookUi', 'economy', 'reputation', 'quests', 'questJournal', 'save', 'storage', 'encyclopedia', 'worldMap',
  'animation', 'camera', 'input', 'device', 'quality', 'environment', 'character', 'wind', 'targeting'];
// Bibliotecas de web3d/lib (scripts clássicos UMD, na ordem de dependência): criaturas com esqueleto + capa de tecido e vegetação viva.
const libs = ['creature-math', 'cloth-math', 'creature-species', 'creature-rig', 'creature-mesh', 'creature', 'cloth-cape',
  'foliage-util', 'foliage-wind', 'foliage-grass', 'foliage-flowers', 'foliage-tree', 'foliage-particles', 'foliage-index'];
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');

let js = 'window.AETH_BUNDLE=' + fs.readFileSync(bundlePath, 'utf8') + ';\n';
js += '(function(){var defs={},cache={};function require(n){n=n.replace("./","");if(cache[n])return cache[n].exports;var m={exports:{}};cache[n]=m;defs[n](m,m.exports,require);return m.exports;}\nwindow.require=require;\n';
for (const m of mods) js += `defs[${JSON.stringify(m)}]=function(module,exports,require){\n${fs.readFileSync(path.join(root, 'src', m + '.js'), 'utf8')}\n};\n`;
js += '})();\n';
for (const n of libs) js += `/* lib:${n} */\n;` + fs.readFileSync(path.join(dir, 'lib', n + '.js'), 'utf8') + '\n';
js += fs.readFileSync(path.join(dir, 'main3d.js'), 'utf8');

const three = '/* AETH3D_THREE_BUNDLE */\n' + fs.readFileSync(path.join(dir, 'vendor', 'three.min.js'), 'utf8');
const tpl = fs.readFileSync(path.join(dir, 'template.html'), 'utf8');
const html = tpl.replace('/*__THREE__*/', () => safe(three)).replace('/*__BUNDLE__*/', () => safe(js));
const out = path.join(dir, 'aethelgard3d.html');
fs.writeFileSync(out, html);
console.log(`Gerado: ${out} (${Buffer.byteLength(html)} bytes)`);
