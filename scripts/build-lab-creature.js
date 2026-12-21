#!/usr/bin/env node
'use strict';
// Gera web3d/lab/creature-lab.html: laboratório (arquivo único) de animais com esqueleto e capa de tecido.
// Embute web3d/vendor/three-lab2.min.js + web3d/lib/*.js + recorte de data/fauna.json e data/monsters.json. Uso: node scripts/build-lab-creature.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const web = path.join(root, 'web3d');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const libs = ['creature-math', 'cloth-math', 'creature-species', 'creature-rig', 'creature-mesh', 'creature', 'cloth-cape'];
const lib = libs.map((n) => '/* ' + n + ' */\n' + fs.readFileSync(path.join(web, 'lib', n + '.js'), 'utf8')).join('\n');
const three = fs.readFileSync(path.join(web, 'vendor', 'three-lab2.min.js'), 'utf8');
const fauna = JSON.parse(fs.readFileSync(path.join(root, 'data', 'fauna.json'), 'utf8')).fauna.map((f) => ({ id: f.id, name: f.name, speed: f.speed }));
const monsters = JSON.parse(fs.readFileSync(path.join(root, 'data', 'monsters.json'), 'utf8')).monsters.map((m) => ({ id: m.id, name: m.name, stats: { speed: m.stats.speed } }));
const tpl = fs.readFileSync(path.join(web, 'lab', 'creature-lab.template.html'), 'utf8');
const html = tpl
  .replace('/*__THREE__*/', () => safe(three))
  .replace('/*__DATA__*/', () => safe(JSON.stringify({ fauna, monsters })))
  .replace('/*__LIBS__*/', () => safe(lib))
  .replace('/*__LAB__*/', () => safe(fs.readFileSync(path.join(web, 'lab', 'creature-lab.js'), 'utf8')));
const out = path.join(web, 'lab', 'creature-lab.html');
fs.writeFileSync(out, html);
console.log(`Gerado: ${out} (${Buffer.byteLength(html)} bytes)`);
