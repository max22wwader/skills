-- Monta o objeto `data` (mesmo formato de src/dataLoader.js) a partir do bundle gerado por `npm run export-bundle`.
local U = require("aethelgard.util")
local M = {}

function M.fromBundle(bundle)
  local t, meta = bundle.tables, bundle.meta
  local grades = {}
  for _, k in ipairs(U.sortedKeys(t.mastery_grades)) do grades[#grades + 1] = t.mastery_grades[k] end
  table.sort(grades, function(a, b) return a.grade < b.grade end)
  return {
    bundle = bundle,
    maps = {
      elements = t.elements, currencies = t.currencies, items = t.items, relics = t.relics, spells = t.spells, monsters = t.monsters,
      recipes = t.recipes, factions = t.factions, regions = t.regions, deities = t.deities, quests = t.quests,
    },
    raw = {
      elements = {
        multiplier_scale = meta.multiplier_scale, matrix = meta.matrix, reactions = meta.reactions,
        reaction_window_seconds = meta.reaction_window_seconds, combat = meta.combat,
      },
      spells = { mastery_grades = grades },
      items = { weapon_classes = meta.weapon_classes, quality_levels = meta.quality_levels },
      factions = { reputation_scale = meta.reputation_scale },
      recipes = { services = meta.services },
    },
    spellIds = U.sortedKeys(t.spells),
  }
end

-- Dentro do Defold: o bundle fica em custom_resources (ver game.project).
function M.loadDefold(path)
  local raw = sys.load_resource(path or "/custom/aethelgard-db.json")
  return M.fromBundle(json.decode(raw))
end

return M
