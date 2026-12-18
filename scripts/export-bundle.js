#!/usr/bin/env node
'use strict';
// Gera um único JSON indexado por ID para importar em engines (Godot/Unity).
// Uso: npm run export-bundle [caminho-de-saida]   (padrão: dist/aethelgard-db.json)
const fs = require('fs');
const path = require('path');
const { loadData } = require('../src/dataLoader');

const { raw, maps, errors, counts } = loadData();
if (errors.length) {
  console.error('Banco inválido; exportação cancelada:\n' + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
const TABLES = ['elements', 'currencies', 'items', 'relics', 'spells', 'monsters', 'recipes', 'factions', 'regions', 'deities', 'quests', 'endings'];
const bundle = { format_version: 1, counts, tables: {}, meta: {} };
for (const t of TABLES) bundle.tables[t] = Object.fromEntries(maps[t] || []);
bundle.tables.mastery_grades = Object.fromEntries(raw.spells.mastery_grades.map((g) => [String(g.grade), g]));
bundle.meta = {
  multiplier_scale: raw.elements.multiplier_scale, matrix: raw.elements.matrix, reactions: raw.elements.reactions,
  reaction_window_seconds: raw.elements.reaction_window_seconds, combat: raw.elements.combat,
  reputation_scale: raw.factions.reputation_scale, weapon_classes: raw.items.weapon_classes, quality_levels: raw.items.quality_levels,
  spell_categories: raw.spells.categories || [],
  services: Object.fromEntries(raw.recipes.services.map((s) => [s.id, s])),
};
const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist', 'aethelgard-db.json'));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(bundle));
console.log(`Bundle gerado: ${out} (${fs.statSync(out).size} bytes)`);
