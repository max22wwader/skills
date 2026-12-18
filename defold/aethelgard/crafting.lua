-- Inventário, receitas (incl. reforja de relíquia) e consumíveis. Porta de src/crafting.js.
local U = require("aethelgard.util")
local St = require("aethelgard.statuses")
local Eq = require("aethelgard.equipment")
local M = {}

function M.qty(char, id) return (char.inventory or {})[id] or 0 end
function M.add(char, id, n) char.inventory = char.inventory or {}; char.inventory[id] = M.qty(char, id) + n end
local function take(char, id, n)
  char.inventory[id] = char.inventory[id] - n
  if char.inventory[id] <= 0 then char.inventory[id] = nil end
end
local function ownsRelic(char, id)
  if M.qty(char, id) > 0 then return true end
  for _, v in pairs(char.equipment or {}) do if v == id then return true end end
  return false
end
local function repIndex(data, level)
  for i, v in ipairs(data.raw.factions.reputation_scale) do if v == level then return i - 1 end end
  return -1
end

function M.requiredReputation(data, recipe)
  if not recipe.faction_id then return nil end
  local f = data.maps.factions[recipe.faction_id]
  for _, b in ipairs((f and f.benefits) or {}) do
    if b.recipe_id == recipe.id then return b.min_reputation end
  end
  return nil
end

function M.canCraft(data, char, recipeId)
  local r = data.maps.recipes[recipeId]
  if not r then return { ok = false, reason = "receita_inexistente" } end
  local need = M.requiredReputation(data, r)
  if need and repIndex(data, (char.factionReputation or {})[r.faction_id]) < repIndex(data, need) then return { ok = false, reason = "reputacao_insuficiente" } end
  if r.output.relic_id and (char.reforged or {})[r.output.relic_id] then return { ok = false, reason = "ja_reforjada" } end
  if (char.copper or 0) < (r.fee_copper or 0) then return { ok = false, reason = "cobre_insuficiente" } end
  for _, g in ipairs(r.ingredients) do
    if U.startsWith(g.item_id, "RELIC_") then
      if not ownsRelic(char, g.item_id) then return { ok = false, reason = "falta:" .. g.item_id } end
    elseif M.qty(char, g.item_id) < g.qty then
      return { ok = false, reason = "falta:" .. g.item_id }
    end
  end
  return { ok = true }
end

function M.craft(data, char, recipeId)
  local chk = M.canCraft(data, char, recipeId)
  if not chk.ok then return chk end
  local r = data.maps.recipes[recipeId]
  char.copper = (char.copper or 0) - (r.fee_copper or 0)
  for _, g in ipairs(r.ingredients) do
    if not U.startsWith(g.item_id, "RELIC_") then take(char, g.item_id, g.qty) end
  end
  if r.output.relic_id then
    char.reforged = char.reforged or {}
    char.reforged[r.output.relic_id] = true
    return { ok = true, reforged = r.output.relic_id }
  end
  M.add(char, r.output.item_id, r.output.qty)
  return { ok = true, produced = { item_id = r.output.item_id, qty = r.output.qty } }
end

function M.useItem(data, char, itemId, now)
  now = now or 0
  local it = data.maps.items[itemId]
  if not it or not it.effect then return { ok = false, reason = "sem_efeito" } end
  if M.qty(char, itemId) < 1 then return { ok = false, reason = "sem_item" } end
  local e = it.effect
  local healMult = 1
  if char.equipment then healMult = Eq.combatStats(data, char).potionHealMultiplier end
  local out = { ok = true }
  if e.restore_hp then
    local mult = 1
    if it.type == "potion" then mult = healMult end
    local amount = U.round(e.restore_hp * mult)
    local before = char.hp
    char.hp = math.min(char.stats.hp, char.hp + amount)
    out.healed = char.hp - before
  end
  if e.restore_mana then
    local b = char.mana
    char.mana = math.min(char.stats.mana, char.mana + e.restore_mana)
    out.mana = char.mana - b
  end
  if e.thirst_restore_percent then char.hydration = math.min(1, U.nz(char.hydration, 1) + e.thirst_restore_percent) end
  if e.hunger_restore_percent then char.satiety = math.min(1, (char.satiety or 0) + e.hunger_restore_percent) end
  if e.hp_regen_per_sec then St.addStatus(char, "food_regen", { expires = now + 600, regenFlatPerSec = e.hp_regen_per_sec }) end
  if e.night_vision_seconds then St.addStatus(char, "night_vision", { expires = now + e.night_vision_seconds }) end
  if e.cure and char.statuses then char.statuses[e.cure] = nil end
  take(char, itemId, 1)
  return out
end

return M
