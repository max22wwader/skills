#!/usr/bin/env node
'use strict';
// Gera web/aethelgard.html: arquivo único (banco + motor + interface) que roda em qualquer navegador, sem GPU/servidor.
// Uso: npm run build-web
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const bundlePath = path.join(root, 'defold', 'custom', 'aethelgard-db.json');
execFileSync('node', [path.join(__dirname, 'export-bundle.js'), bundlePath], { stdio: 'ignore' });
const mods = ['statuses', 'equipment', 'position', 'summons', 'combat', 'crafting', 'progression', 'survival', 'inventory', 'economy', 'reputation', 'quests', 'save', 'storage', 'encyclopedia'];
let js = 'window.AETH_BUNDLE=' + fs.readFileSync(bundlePath, 'utf8') + ';\n';
js += '(function(){var defs={},cache={};function require(n){n=n.replace("./","");if(cache[n])return cache[n].exports;var m={exports:{}};cache[n]=m;defs[n](m,m.exports,require);return m.exports;}\nwindow.require=require;\n';
for (const m of mods) js += `defs[${JSON.stringify(m)}]=function(module,exports,require){\n${fs.readFileSync(path.join(root, 'src', m + '.js'), 'utf8')}\n};\n`;
js += '})();\n' + fs.readFileSync(path.join(root, 'web', 'main.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'web', 'app.template.html'), 'utf8').replace('/*__BUNDLE__*/', () => js.replace(/<\/script/gi, '<\\/script'));
const out = path.join(root, 'web', 'aethelgard.html');
fs.writeFileSync(out, html);
console.log(`Gerado: ${out} (${html.length} bytes)`);
