#!/usr/bin/env node
'use strict';
// Gera web3d/lab/foliage-lab.html: laboratorio de vegetacao viva em arquivo unico (three-lab + web3d/lib/foliage-*.js + lab embutidos).
// Uso: node scripts/build-lab-foliage.js    (three-lab.min.js: ver cabecalho de web3d/vendor/three-lab-entry.js)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'web3d');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const libs = ['foliage-util', 'foliage-wind', 'foliage-grass', 'foliage-flowers', 'foliage-tree', 'foliage-particles', 'foliage-index'];
const lib = libs.map((n) => fs.readFileSync(path.join(dir, 'lib', n + '.js'), 'utf8')).join('\n;\n');
const three = fs.readFileSync(path.join(dir, 'vendor', 'three-lab.min.js'), 'utf8');
const lab = fs.readFileSync(path.join(dir, 'lab', 'foliage-lab.js'), 'utf8');
const tpl = fs.readFileSync(path.join(dir, 'lab', 'foliage-lab.template.html'), 'utf8');
const html = tpl.replace('/*__THREE__*/', () => safe(three)).replace('/*__LIB__*/', () => safe(lib)).replace('/*__LAB__*/', () => safe(lab));
const out = path.join(dir, 'lab', 'foliage-lab.html');
fs.writeFileSync(out, html);
console.log(`Gerado: ${out} (${Buffer.byteLength(html)} bytes)`);
