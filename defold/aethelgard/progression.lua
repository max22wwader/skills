-- Progressão: níveis 1 a 10000 em 12 faixas e 10 atributos. Porta de src/progression.js.
local U = require("aethelgard.util")
local M = {}

M.MAX_LEVEL = 10000
M.POINTS_PER_LEVEL = 3
M.BASE_ATTRIBUTE = 5
M.ATTRIBUTES = { "strength", "vitality", "resistance", "agility", "dexterity", "intelligence", "wisdom", "perception", "spirit", "luck" }
M.TIERS = {
  { id = "iniciante", name = "Iniciante", min = 1, max = 10 },
  { id = "aprendiz", name = "Aprendiz", min = 11, max = 20 },
  { id = "experiente", name = "Experiente", min = 21, max = 35 },
  { id = "veterano", name = "Veterano", min = 36, max = 50 },
  { id = "especialista", name = "Especialista", min = 51, max = 65 },
  { id = "mestre", name = "Mestre", min = 66, max = 80 },
  { id = "lendario", name = "Lendário", min = 81, max = 95 },
  { id = "mitico", name = "Mítico", min = 96, max = 100 },
  { id = "ascendente", name = "Ascendente", min = 101, max = 500 },
  { id = "celestial", name = "Celestial", min = 501, max = 2000 },
  { id = "primordial", name = "Primordial", min = 2001, max = 5000 },
  { id = "arquimago", name = "Arquimago", min = 5001, max = 10000 },
}

M.RARITY_XP = { comum = 1, incomum = 1.5, raro = 2.5, elite = 4, raro_alfa = 5, elite_chefe = 8, chefe_mundial = 15, chefe_final = 25 }
function M.monsterXp(monsterLevel, rarity, heroLevel)
  local base = monsterLevel * U.nz(M.RARITY_XP[rarity], 1)
  local diff = heroLevel - monsterLevel
  local factor = 1
  if diff < 0 then factor = math.min(1.5, 1 - 0.1 * diff)
  elseif diff > 5 then factor = math.max(0.05, 1 - 0.1 * (diff - 5)) end
  return math.max(1, U.round(base * factor))
end

local function isInt(n) return type(n) == "number" and n == math.floor(n) and n ~= math.huge and n ~= -math.huge end
local function isFinite(n) return type(n) == "number" and n == n and n ~= math.huge and n ~= -math.huge end

function M.createProgression()
  local attrs = {}
  for _, a in ipairs(M.ATTRIBUTES) do attrs[a] = M.BASE_ATTRIBUTE end
  return { level = 1, xp = 0, attributePoints = 0, attributes = attrs }
end

function M.getLevelTier(level)
  if not isInt(level) then return nil end
  for _, t in ipairs(M.TIERS) do
    if level >= t.min and level <= t.max then return t end
  end
  return nil
end

function M.xpForNextLevel(level)
  if level >= M.MAX_LEVEL then return nil end
  return 100 * level
end

function M.addXp(character, amount)
  if not isFinite(amount) or amount <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  local startLevel = character.level
  if character.level >= M.MAX_LEVEL then return { ok = true, levelsGained = 0, level = character.level, capped = true } end
  character.xp = character.xp + amount
  while character.level < M.MAX_LEVEL and character.xp >= M.xpForNextLevel(character.level) do
    character.xp = character.xp - M.xpForNextLevel(character.level)
    character.level = character.level + 1
    character.attributePoints = character.attributePoints + M.POINTS_PER_LEVEL
  end
  local capped = character.level >= M.MAX_LEVEL
  if capped then character.xp = 0 end
  return { ok = true, levelsGained = character.level - startLevel, level = character.level, capped = capped }
end

function M.allocateAttributePoint(character, attrName, amount)
  if amount == nil then amount = 1 end
  if not U.contains(M.ATTRIBUTES, attrName) then return { ok = false, reason = "atributo_invalido" } end
  if not isInt(amount) or amount <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  if character.attributePoints < amount then return { ok = false, reason = "pontos_insuficientes" } end
  character.attributePoints = character.attributePoints - amount
  character.attributes[attrName] = character.attributes[attrName] + amount
  return { ok = true, attribute = attrName, value = character.attributes[attrName], pointsLeft = character.attributePoints }
end

return M
