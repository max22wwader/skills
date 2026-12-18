-- Efeitos de status das reações elementais. Porta de src/statuses.js. Tempo em segundos (now).
-- Diferença de nome: o campo JS `until` vira `expires` (palavra reservada em Lua).
local U = require("aethelgard.util")
local M = {}

function M.addStatus(entity, name, props)
  entity.statuses = entity.statuses or {}
  local s = U.shallowCopy(props)
  if s.debuff == nil then s.debuff = false end
  entity.statuses[name] = s
  return s
end

function M.getStatus(entity, name, now)
  local s = (entity.statuses or {})[name]
  if s and s.expires > now then return s end
  return nil
end

function M.cleanseDebuffs(entity)
  local n = 0
  for k, s in pairs(entity.statuses or {}) do
    if s.debuff then entity.statuses[k] = nil; n = n + 1 end
  end
  return n
end

function M.isStealthed(e, now) return M.getStatus(e, "stealth", now) ~= nil end
function M.breakStealth(e)
  if e.statuses and e.statuses.stealth then e.statuses.stealth = nil; return true end
  return false
end
function M.isImmobilized(e, now) return M.getStatus(e, "frozen", now) ~= nil end
function M.canDodge(e, now) return not M.isImmobilized(e, now) and not M.getStatus(e, "mud_locked", now) end
function M.canHitAtRange(e, now) return not M.getStatus(e, "blinded", now) end

function M.moveSpeedMultiplier(e, now)
  if M.isImmobilized(e, now) then return 0 end
  local s = M.getStatus(e, "slowed", now)
  if s then return 1 - s.slowPercent end
  return 1
end

function M.armorShredMultiplier(e, now)
  local s = M.getStatus(e, "armor_shred", now)
  if s then return 1 - s.armorShred end
  return 1
end

function M.magicDefenseMultiplier(e, now)
  local s = M.getStatus(e, "corrupted", now)
  if s then return 1 - s.magicDefenseReduction end
  return 1
end

-- Avança o tempo: regeneração, sangramento e remoção de status expirados.
function M.tick(entity, now, dt)
  dt = dt or 1
  local max = (entity.stats and entity.stats.hp) or entity.hp
  for k, s in pairs(entity.statuses or {}) do
    if s.expires <= now then
      entity.statuses[k] = nil
    else
      if s.regenPercentPerSec then entity.hp = math.min(max, entity.hp + U.round(max * s.regenPercentPerSec * dt)) end
      if s.regenFlatPerSec then entity.hp = math.min(max, entity.hp + U.round(s.regenFlatPerSec * dt)) end
      if s.dotPerSec then entity.hp = entity.hp - U.round(s.dotPerSec * dt) end
    end
  end
end

-- ctx: { caster, target, now, damage, allies = {}, nearby = {} }
function M.applyReactionEffects(reaction, ctx)
  if not reaction then return {} end
  local caster, target, now = ctx.caster, ctx.target, ctx.now
  local damage, allies, nearby = ctx.damage or 0, ctx.allies or {}, ctx.nearby or {}
  local untilT = now + (reaction.duration_seconds or 0)
  local out = {}
  local eff = reaction.effect
  if eff == "area_shock" then
    -- Vizinhos com posição só são atingidos dentro do raio; sem posição, comportamento antigo (todos).
    local hit = {}
    for _, o in ipairs(nearby) do
      if not (o.pos and target.pos) or math.sqrt((o.pos.x - target.pos.x) ^ 2 + (o.pos.y - target.pos.y) ^ 2) <= (reaction.radius_m or math.huge) then hit[#hit + 1] = o end
    end
    M.addStatus(target, "shocked", { expires = untilT, debuff = true })
    for _, t in ipairs(hit) do M.addStatus(t, "shocked", { expires = untilT, debuff = true }) end
    out[#out + 1] = { type = "area_shock", radius_m = reaction.radius_m, targets = 1 + #hit }
  elseif eff == "freeze" then
    M.addStatus(target, "frozen", { expires = untilT, debuff = true, shatterAvailable = true, shatterBonus = reaction.shatter_bonus })
    out[#out + 1] = { type = "freeze", seconds = reaction.duration_seconds }
  elseif eff == "area_fire" then
    out[#out + 1] = { type = "area_fire", knockback = reaction.knockback and true or false }
  elseif eff == "slow" then
    M.addStatus(target, "slowed", { expires = untilT, debuff = true, slowPercent = reaction.slow_percent })
    M.addStatus(target, "mud_locked", { expires = untilT, debuff = true })
    out[#out + 1] = { type = "slow", slowPercent = reaction.slow_percent }
  elseif eff == "blind" then
    M.addStatus(target, "blinded", { expires = untilT, debuff = true })
    out[#out + 1] = { type = "blind", seconds = reaction.duration_seconds }
  elseif eff == "overgrowth" then
    M.addStatus(caster, "regen", { expires = untilT, regenPercentPerSec = reaction.ally_hp_regen_percent_per_sec })
    for _, a in ipairs(allies) do M.addStatus(a, "regen", { expires = untilT, regenPercentPerSec = reaction.ally_hp_regen_percent_per_sec }) end
    out[#out + 1] = { type = "overgrowth", allies = #allies + 1 }
  elseif eff == "purify" then
    local removed = M.cleanseDebuffs(caster)
    for _, a in ipairs(allies) do removed = removed + M.cleanseDebuffs(a) end
    out[#out + 1] = { type = "purify", removed = removed }
  elseif eff == "corrupt" then
    M.addStatus(target, "corrupted", { expires = untilT, debuff = true, magicDefenseReduction = reaction.magic_defense_reduction })
    local leech = U.round(damage * (reaction.mana_leech_percent or 0))
    local cap = math.huge
    if caster.stats and caster.stats.mana ~= nil then cap = caster.stats.mana end
    caster.mana = math.min(cap, (caster.mana or 0) + leech)
    out[#out + 1] = { type = "corrupt", manaLeeched = leech }
  elseif eff == "shatter_resonance" then
    M.addStatus(target, "armor_shred", { expires = untilT, debuff = true, armorShred = reaction.armor_shred })
    out[#out + 1] = { type = "armor_shred", percent = reaction.armor_shred }
  elseif eff == "stellar_collapse" then
    out[#out + 1] = { type = "pull" }
  elseif eff == "dimension_drain" then
    M.addStatus(target, "silenced", { expires = untilT, debuff = true })
    local burned = 0
    if target.mana ~= nil and target.stats and target.stats.mana and target.stats.mana ~= 0 then
      burned = math.min(target.mana, U.round(target.stats.mana * (reaction.mana_burn_percent or 0)))
      target.mana = target.mana - burned
    end
    out[#out + 1] = { type = "dimension_drain", manaBurned = burned }
  elseif eff == "nightmare" then
    M.addStatus(target, "blinded", { expires = untilT, debuff = true })
    out[#out + 1] = { type = "fear_or_blind", seconds = reaction.duration_seconds }
  end
  return out
end

return M
