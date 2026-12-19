-- Equipamentos e relíquias: requisitos, atributos, resistências, bônus e maldições. Porta de src/equipment.js.
local U = require("aethelgard.util")
local M = {}

local function isRelic(it) return it ~= nil and U.startsWith(it.id, "RELIC_") end
local function curseOf(it) if isRelic(it) then return it.curse end return nil end

function M.itemOf(data, id)
  return data.maps.items[id] or data.maps.relics[id]
end

function M.canEquip(data, char, id)
  local it = M.itemOf(data, id)
  if not it then return { ok = false, reason = "item_inexistente" } end
  local req = it.requirements or {}
  if req.level and (char.level or 1) < req.level then return { ok = false, reason = "nivel_insuficiente" } end
  for _, a in ipairs(U.sortedKeys(req.attributes)) do
    if ((char.attributes or {})[a] or 0) < req.attributes[a] then return { ok = false, reason = "atributo_insuficiente:" .. a } end
  end
  local rep = req.reputation
  if rep and rep.deity_id and (char.deityReputation or {})[rep.deity_id] ~= rep.state then return { ok = false, reason = "reputacao_divina" } end
  if rep and rep.faction_id and (char.factionReputation or {})[rep.faction_id] ~= rep.state then return { ok = false, reason = "reputacao_faccao" } end
  return { ok = true }
end

function M.equip(data, char, id)
  local chk = M.canEquip(data, char, id)
  if not chk.ok then return chk end
  local it = M.itemOf(data, id)
  if not it.slot then return { ok = false, reason = "sem_slot" } end
  char.equipment = char.equipment or {}
  char.equipment[it.slot] = id
  return { ok = true, slot = it.slot }
end

local function equipped(data, char)
  local out = {}
  for _, slot in ipairs(U.sortedKeys(char.equipment)) do
    local it = M.itemOf(data, char.equipment[slot])
    if it then out[#out + 1] = it end
  end
  return out
end

function M.combatStats(data, char)
  local base = char.stats or {}
  local out = {
    hp = base.hp, mana = base.mana, attack = base.attack or 0, defense = base.defense or 0, magic = base.magic or 0, speed = base.speed or 0,
    speedMultiplier = 1, resistances = {}, manaCostReduction = 0, staminaCostMultiplier = 1,
    potionHealMultiplier = 1, blessingsBlocked = false, damageBonus = {}, attributeBonuses = {},
  }
  local mana = {}
  for _, it in ipairs(equipped(data, char)) do
    local s = it.stats or {}
    out.attack = out.attack + (s.attack or 0)
    out.defense = out.defense + (s.defense or 0)
    out.magic = out.magic + (s.magic or 0)
    if s.speed then out.speed = out.speed + s.speed end
    if s.speed_percent then out.speedMultiplier = out.speedMultiplier * (1 + s.speed_percent) end
    local sp = it.special or {}
    if sp.speed_percent then out.speedMultiplier = out.speedMultiplier * (1 + sp.speed_percent) end
    local res = {}
    for k, v in pairs(it.resistances or {}) do res[k] = v end
    for k, v in pairs(sp.resistances or {}) do res[k] = v end
    for e, v in pairs(res) do out.resistances[e] = (out.resistances[e] or 0) + v end
    mana[#mana + 1] = math.max(s.mana_cost_reduction or 0, sp.mana_cost_reduction or 0)
    for e, v in pairs(sp.damage_bonus or {}) do out.damageBonus[e] = (out.damageBonus[e] or 0) + v end
    for _, a in ipairs({ "intelligence", "wisdom", "spirit" }) do
      if s[a] then out.attributeBonuses[a] = (out.attributeBonuses[a] or 0) + s[a] end
    end
    local c = curseOf(it)
    if c then
      if c.speed_percent then out.speedMultiplier = out.speedMultiplier * (1 + c.speed_percent) end
      if c.swim_dodge_stamina_multiplier then out.staminaCostMultiplier = out.staminaCostMultiplier * c.swim_dodge_stamina_multiplier end
      if c.potion_heal_percent then out.potionHealMultiplier = out.potionHealMultiplier * (1 + c.potion_heal_percent) end
      if c.effect == "block_light_blessings_and_potion_heal_penalty" then out.blessingsBlocked = true end
    end
  end
  local total = 0
  for _, v in ipairs(mana) do total = total + v end
  out.manaCostReduction = total
  for k, v in pairs(out.resistances) do out.resistances[k] = math.min(1, v) end
  return out
end

local function weapon(data, char)
  local id = (char.equipment or {}).main_hand
  if id then return M.itemOf(data, id) end
  return nil
end

function M.attackProfile(data, char, target, opts)
  opts = opts or {}
  local environment = opts.environment or "open"
  local element = opts.element
  local w = weapon(data, char)
  local el = element or "ELEM_PHYSICAL"
  if not element and w then
    local alt = (w.special or {}).alternates_elements
    if alt then
      char.attackCount = (char.attackCount or 0) + 1
      el = alt[(char.attackCount - 1) % #alt + 1]
    elseif isRelic(w) and w.elements and #w.elements > 0 then el = w.elements[1]
    elseif w.element then el = w.element end
  end
  local damageMult, ignoreDef = 1, 0
  local sp = (w and w.special) or {}
  if sp.damage_bonus_vs_corrupted and target and target.statuses and target.statuses.corrupted then damageMult = damageMult * (1 + sp.damage_bonus_vs_corrupted) end
  for e, v in pairs(sp.ignore_defense_percent or {}) do
    if U.contains((target.elements or {}).primary, e) then ignoreDef = math.max(ignoreDef, v) end
  end
  if sp.damage_bonus_vs_dimensional and U.contains(target and target.tags, "dimensional") then damageMult = damageMult * (1 + sp.damage_bonus_vs_dimensional) end
  local vs = sp.damage_bonus_vs
  if vs and target then
    local hit = false
    for _, s in ipairs(vs.statuses or {}) do if target.statuses and target.statuses[s] then hit = true end end
    for _, e in ipairs(vs.elements or {}) do if U.contains((target.elements or {}).primary, e) then hit = true end end
    if hit then damageMult = damageMult * (1 + vs.value) end
  end
  local c = curseOf(w)
  if c and c.effect == "damage_penalty_in_caves_or_underwater" then
    local h = char.hydration
    if h == nil then h = 1 end
    if h <= c.requires_hydration_above then return { blocked = "hidratacao_insuficiente", element = el } end
    if environment == "cave" or environment == "underwater" then damageMult = damageMult * (1 + c.damage_percent) end
  end
  return { element = el, damageMult = damageMult, ignoreDefensePercent = ignoreDef, bleedChance = sp.bleed_bonus or 0, damageType = w and w.damage_type or nil }
end

function M.attackRange(data, char)
  local w = weapon(data, char)
  local cls = w and w.weapon_class
  local info = cls and (data.raw.items.weapon_classes or {})[cls] or { range_m = 1.0 }
  return info.range_m * (1 + (((w and w.special) or {}).range_bonus or 0))
end

function M.damageBonusFor(data, char, element)
  return 1 + (M.combatStats(data, char).damageBonus[element] or 0)
end

function M.tickCurses(data, char, dtSeconds)
  char.curseState = char.curseState or { drained = 0 }
  for _, it in ipairs(equipped(data, char)) do
    local c = curseOf(it)
    if c and c.effect == "drain_max_vitality_per_hour" then
      local factor = ((char.reforged or {})[it.id]) and 0.5 or 1
      local loss = (dtSeconds / 3600) * c.value * factor
      char.curseState.drained = char.curseState.drained + loss
      char.attributes.vitality = math.max(0, (char.attributes.vitality or 0) - loss)
    end
  end
end

-- rng() em [0,1). Bloqueia 1 magia aleatória por 1 hora.
function M.onDeath(data, char, now, rng)
  rng = rng or math.random
  for _, it in ipairs(equipped(data, char)) do
    local c = curseOf(it)
    if c and c.effect == "block_random_spell_on_death" then
      local pick = data.spellIds[math.floor(rng() * #data.spellIds) + 1]
      char.blockedSpells = char.blockedSpells or {}
      char.blockedSpells[pick] = now + c.duration_seconds
      return pick
    end
  end
  return nil
end

return M
