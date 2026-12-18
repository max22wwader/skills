#!/usr/bin/env node
'use strict';
// Gera um único JSON indexado por ID para importar em engines (Godot/Unity).
// Uso: npm run export-bundle [caminho-de-saida ...]   (padrão: dist/aethelgard-db.json)
// Ao gravar o bundle do Defold (defold/custom/aethelgard-db.json), a cópia da Unity (unity/Assets/Aethelgard/Resources/) é gravada junto.
const fs = require('fs');
const path = require('path');
const { loadData } = require('../src/dataLoader');

const { raw, maps, errors, counts } = loadData();
if (errors.length) {
  console.error('Banco inválido; exportação cancelada:\n' + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
const TABLES = ['elements', 'currencies', 'items', 'relics', 'spells', 'monsters', 'recipes', 'factions', 'regions', 'deities', 'quests', 'endings', 'biomes', 'fauna', 'npcs', 'structures', 'magic_constructions'];
const bundle = { format_version: 1, counts, tables: {}, meta: {} };
for (const t of TABLES) bundle.tables[t] = Object.fromEntries(maps[t] || []);
bundle.tables.mastery_grades = Object.fromEntries(raw.spells.mastery_grades.map((g) => [String(g.grade), g]));
bundle.meta = {
  multiplier_scale: raw.elements.multiplier_scale, matrix: raw.elements.matrix, reactions: raw.elements.reactions,
  reaction_window_seconds: raw.elements.reaction_window_seconds, combat: raw.elements.combat,
  reputation_scale: raw.factions.reputation_scale, weapon_classes: raw.items.weapon_classes, quality_levels: raw.items.quality_levels,
  spell_categories: raw.spells.categories || [],
  services: Object.fromEntries(raw.recipes.services.map((s) => [s.id, s])),
  // Mundo vivo (PROVISÓRIO): vocabulários de fauna/NPCs/estruturas.
  world: {
    fauna_behaviors: raw.fauna.behaviors, fauna_habits: raw.fauna.habits, fauna_effects: raw.fauna.effects_vocabulary,
    npc_roles: raw.npcs.roles, npc_routine_slots: raw.npcs.routine_slots,
    structure_kinds: raw.structures.kinds, magic_construction_types: raw.structures.magic_construction_types,
  },
};
const root = path.join(__dirname, '..');
const DEFOLD = path.join(root, 'defold', 'custom', 'aethelgard-db.json');
const UNITY = path.join(root, 'unity', 'Assets', 'Aethelgard', 'Resources', 'aethelgard-db.json');
const outs = process.argv.slice(2).map((p) => path.resolve(p));
if (!outs.length) outs.push(path.join(root, 'dist', 'aethelgard-db.json'));
if (outs.includes(DEFOLD) && !outs.includes(UNITY)) outs.push(UNITY);
const json = JSON.stringify(bundle);
for (const out of outs) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, json);
  console.log(`Bundle gerado: ${out} (${fs.statSync(out).size} bytes)`);
}
