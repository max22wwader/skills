-- Invocações (Convocar Sombra, Legião do Abismo). Porta de src/summons.js.
-- owner.summons = { {id, spellId, name, hp, maxHp, attack, element, attackInterval, expiresAt, nextActionAt, createdAt, source} }
local U = require("aethelgard.util")
local M = {}

M.DEFAULTS = { attackInterval = 2, statPercent = 0.4, hpPercentOfCaster = 0.25, attackPercentOfMagic = 0.5, maxActive = 1, count = 1 }
local D = M.DEFAULTS

-- a || b do JS (0, nil e false caem no padrão).
local function orv(a, b) if a == nil or a == false or a == 0 then return b end return a end

local function filterList(list, pred)
  local o = {}
  for _, s in ipairs(list or {}) do if pred(s) then o[#o + 1] = s end end
  return o
end

function M.active(owner, now)
  return filterList(owner.summons, function(s) return s.hp > 0 and s.expiresAt > now end)
end

function M.recordDefeat(owner, monsterId)
  local d = {}
  for _, x in ipairs(owner.defeated or {}) do d[#d + 1] = x end
  d[#d + 1] = monsterId
  while #d > 5 do table.remove(d, 1) end
  owner.defeated = d
end

function M.lastDefeated(data, owner)
  local list = owner.defeated or {}
  local id = list[#list]
  if id then return data.maps.monsters[id] or nil end
  return nil
end

function M.canSummon(data, owner, effect)
  return effect.source ~= "defeated_creature" or M.lastDefeated(data, owner) ~= nil
end

function M.summon(data, caster, spell, effect, now, magic)
  local duration = orv(effect.duration, 30)
  local count = orv(effect.count, D.count)
  local interval = orv(effect.attack_interval, D.attackInterval)
  local created = {}
  caster.summons = filterList(caster.summons, function(s) return s.hp > 0 and s.expiresAt > now end)
  for _ = 1, count do
    local name, hp, attack, element
    if effect.source == "defeated_creature" then
      local m = M.lastDefeated(data, caster)
      local pct = orv(effect.stat_percent, D.statPercent)
      name = "Sombra de " .. m.name
      hp = math.max(1, U.round(m.stats.hp * pct))
      attack = math.max(1, U.round(math.max(m.stats.attack or 0, m.stats.magic or 0) * pct))
      element = (m.elements and m.elements.primary and m.elements.primary[1]) or "ELEM_PHYSICAL"
    else
      name = "Sombra do Abismo"
      hp = math.max(1, U.round(caster.stats.hp * orv(effect.hp_percent_of_caster, D.hpPercentOfCaster)))
      attack = math.max(1, U.round(magic * orv(effect.attack_percent_of_magic, D.attackPercentOfMagic)))
      element = orv(effect.element, spell.school)
    end
    caster.summonSeq = (caster.summonSeq or 0) + 1
    local s = { id = spell.id .. "#" .. caster.summonSeq, spellId = spell.id, name = name, hp = hp, maxHp = hp, attack = attack,
      element = element, attackInterval = interval, expiresAt = now + duration, nextActionAt = now + interval,
      createdAt = caster.summonSeq, source = effect.source }
    caster.summons[#caster.summons + 1] = s
    created[#created + 1] = s.id
  end
  local max = orv(effect.max_active, D.maxActive)
  local function countOf()
    local n = 0
    for _, s in ipairs(caster.summons) do if s.spellId == spell.id then n = n + 1 end end
    return n
  end
  local dismissed = 0
  while countOf() > max do
    for i, s in ipairs(caster.summons) do
      if s.spellId == spell.id then table.remove(caster.summons, i); break end
    end
    dismissed = dismissed + 1
  end
  return { created = created, dismissed = dismissed, active = countOf() }
end

-- Cada invocação ativa ataca o alvo a cada `attackInterval` s (nos instantes agendados, mesmo que `now` salte).
function M.tickSummons(data, owner, target, now)
  local C = require("aethelgard.combat")
  local Eq = require("aethelgard.equipment")
  local log = {}
  for _, s in ipairs(filterList(owner.summons, function(x) return x.hp > 0 end)) do
    while target.hp > 0 and s.nextActionAt <= now and s.nextActionAt < s.expiresAt do
      local mult = C.elementMultiplier(s.element, target, data.raw.elements.multiplier_scale, data)
      local defense = target.equipment and Eq.combatStats(data, target).defense or target.stats.defense
      local r = C.computeDamage(data, { base = s.attack, elemMult = mult, defense = defense, rng = owner.rng })
      target.hp = target.hp - r.damage
      log[#log + 1] = { summon = s.id, damage = r.damage, isCrit = r.isCrit, at = s.nextActionAt }
      s.nextActionAt = s.nextActionAt + s.attackInterval
    end
  end
  owner.summons = filterList(owner.summons, function(s) return s.hp > 0 and s.expiresAt > now end)
  return log
end

function M.hitSummon(owner, id, damage)
  local s
  for _, x in ipairs(owner.summons or {}) do if x.id == id then s = x; break end end
  if not s then return { ok = false, reason = "invocacao_inexistente" } end
  s.hp = math.max(0, s.hp - damage)
  if s.hp == 0 then owner.summons = filterList(owner.summons, function(x) return x ~= s end) end
  return { ok = true, hp = s.hp, dead = s.hp == 0 }
end

-- Quem o monstro ataca: o dono ou uma de suas invocações ativas (uniforme). Devolve { kind, id }.
function M.pickMonsterTarget(owner, now, rng)
  rng = rng or math.random
  local list = { { kind = "owner" } }
  for _, s in ipairs(M.active(owner, now)) do list[#list + 1] = { kind = "summon", id = s.id } end
  return list[math.min(#list - 1, math.floor(rng() * #list)) + 1]
end

return M
