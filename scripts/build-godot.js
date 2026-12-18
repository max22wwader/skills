#!/usr/bin/env node
'use strict';
// Gera godot/aethelgard-core.js: banco + motor de regras num único arquivo JavaScript para a exportação Web do Godot 4 (JavaScriptBridge.eval; veja godot/WEB.md).
// Expõe `Aethelgard` no escopo global (window). Uso: npm run build-godot
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const bundlePath = path.join(root, 'defold', 'custom', 'aethelgard-db.json');
execFileSync('node', [path.join(__dirname, 'export-bundle.js'), bundlePath], { stdio: 'ignore' });
const mods = ['statuses', 'equipment', 'position', 'summons', 'combat', 'crafting', 'progression', 'survival', 'inventory', 'economy', 'reputation', 'quests', 'save', 'storage', 'encyclopedia', 'device', 'input', 'quality', 'loop', 'character', 'animation', 'camera', 'environment'];
let js = '// Gerado por scripts/build-godot.js. NÃO edite: rode `npm run build-godot`.\n';
js += '(function (root) {\nvar B = ' + fs.readFileSync(bundlePath, 'utf8') + ';\n';
js += 'var defs = {}, cache = {};\nfunction require(n) { n = n.replace("./", ""); if (cache[n]) return cache[n].exports; var m = { exports: {} }; cache[n] = m; defs[n](m, m.exports, require); return m.exports; }\n';
for (const m of mods) js += `defs[${JSON.stringify(m)}] = function (module, exports, require) {\n${fs.readFileSync(path.join(root, 'src', m + '.js'), 'utf8')}\n};\n`;
js += `var t = B.tables, meta = B.meta;
var asMap = function (o) { return new Map(Object.entries(o)); };
var data = {
  maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions), currencies: asMap(t.currencies), deities: asMap(t.deities), quests: asMap(t.quests), endings: asMap(t.endings), fauna: asMap(t.fauna), npcs: asMap(t.npcs), structures: asMap(t.structures), magic_constructions: asMap(t.magic_constructions), biomes: asMap(t.biomes) },
  raw: {
    elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
    spells: { categories: meta.spell_categories, mastery_grades: Object.keys(t.mastery_grades).sort().map(function (k) { return t.mastery_grades[k]; }) },
    items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }, recipes: { services: Object.keys(meta.services).map(function (k) { return meta.services[k]; }) }
  }
};
root.Aethelgard = { data: data, Combat: require('combat'), Statuses: require('statuses'), Equipment: require('equipment'), Position: require('position'), Summons: require('summons'), Crafting: require('crafting'), Progression: require('progression'), Survival: require('survival'), Inventory: require('inventory'), Economy: require('economy'), Reputation: require('reputation'), Quests: require('quests'), Save: require('save'), Storage: require('storage'), Encyclopedia: require('encyclopedia'), Device: require('device'), Input: require('input'), Quality: require('quality'), Loop: require('loop'), Character: require('character'), Animation: require('animation'), Camera: require('camera'), Environment: require('environment') };
})(typeof window !== 'undefined' ? window : globalThis);
`;
fs.mkdirSync(path.join(root, 'godot'), { recursive: true });
const out = path.join(root, 'godot', 'aethelgard-core.js');
fs.writeFileSync(out, js);
console.log(`Gerado: ${out} (${js.length} bytes)`);
