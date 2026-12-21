-- Protótipo de combate (lógica pura). Porta de src/combat.js; fórmulas e valores vêm do banco (elements.json).
-- bruto = base * maestria * elemento * reação * (crit ? 1.5 : 1); final = elem == 0 ? 0 : max(1, round(bruto - defesa * 0.5))
local U = require("aethelgard.util")
local St = require("aethelgard.statuses")
local Eq = require("aethelgard.equipment")
local Pos = require("aethelgard.position")
local Sm = require("aethelgard.summons")
local M = { statuses = St, equipment = Eq }

local DEFAULT_SCALE = { weak = 1.5, neutral = 1.0, resist = 0.5, immune = 0.0 }

function M.cfg(data)
  local e = data.raw.elements
  local c = e.combat or {}
  return {
    reactionWindowSeconds = e.reaction_window_seconds or 5,
    critChance = U.nz(c.crit_chance, 0.10),
    critMultiplier = U.nz(c.crit_multiplier, 1.5),
    defenseFactor = U.nz(c.defense_factor, 0.5),
    minDamage = U.nz(c.min_damage, 1),
  }
end

local function baseElementMultiplier(attackElement, target, scale)
  local zones = target.weak_zones
  if zones and zones.exposed_nature and zones.exposed_nature[attackElement] ~= nil then
    local exposed = zones.exposed_nature[attackElement]
    local shell = U.nz((zones.earth_carapace or {})[attackElement], scale.neutral)
    if target.state and target.state.carapaceBroken then return exposed end
    return (exposed + shell) / 2
  end
  local e = target.elements or {}
  if U.contains(e.immune_to, attackElement) then return scale.immune end
  local weak = U.contains(e.weak_to, attackElement)
  local resist = U.contains(e.resistant_to, attackElement)
  if weak and resist then return scale.neutral end
  if weak then return scale.weak end
  if resist then return scale.resist end
  return scale.neutral
end

function M.elementMultiplier(attackElement, target, scale, data)
  scale = scale or DEFAULT_SCALE
  local m = baseElementMultiplier(attackElement, target, scale)
  local res
  if data and target.equipment then res = Eq.combatStats(data, target).resistances else res = target.resistances or {} end
  return m * (1 - math.min(1, res[attackElement] or 0))
end

function M.matrixMultiplier(elementsData, attackElement, defendElement)
  local row = (elementsData.matrix or {})[attackElement] or {}
  return U.nz(row[defendElement], elementsData.multiplier_scale.neutral)
end

local function masteryGrade(data, grade)
  for _, g in ipairs(data.raw.spells.mastery_grades) do if g.grade == grade then return g end end
  error("Grau de maestria inválido: " .. tostring(grade))
end

function M.spellCost(data, spell, masteryLevel)
  local g = masteryGrade(data, masteryLevel or 1)
  if spell.cost_type == "hp_percent" then return { type = "hp_percent", amount = spell.cost } end
  return { type = "mana", amount = math.ceil(spell.cost * (1 - g.mana_cost_reduction)) }
end

function M.spellCooldown(data, spell, masteryLevel)
  return spell.cooldown_seconds * (1 - masteryGrade(data, masteryLevel or 1).cooldown_reduction)
end

function M.findReaction(data, target, element, now)
  local window = M.cfg(data).reactionWindowSeconds
  local auras = target.auras or {}
  for _, reaction in ipairs(data.raw.elements.reactions) do
    local a, b = reaction.elements[1], reaction.elements[2]
    local other
    if element == a then other = b elseif element == b then other = a end
    if other and auras[other] ~= nil and now - auras[other] <= window then
      return { reaction = reaction, consumed = other }
    end
  end
  return nil
end

function M.applyElement(data, target, element, now)
  target.auras = target.auras or {}
  local hit = M.findReaction(data, target, element, now)
  if hit then
    target.auras[hit.consumed] = nil
    return hit.reaction
  end
  target.auras[element] = now
  return nil
end

-- args: base, masteryMult, elemMult, reactionMult, defense, rng, forceCrit
function M.computeDamage(data, a)
  local c = M.cfg(data)
  local elemMult = U.nz(a.elemMult, 1)
  if elemMult == 0 then return { damage = 0, isCrit = false } end
  local isCrit
  if a.forceCrit ~= nil then isCrit = a.forceCrit else isCrit = (a.rng or math.random)() < c.critChance end
  local raw = a.base * U.nz(a.masteryMult, 1) * elemMult * U.nz(a.reactionMult, 1) * (isCrit and c.critMultiplier or 1)
  return { damage = math.max(c.minDamage, U.round(raw - U.nz(a.defense, 0) * c.defenseFactor)), isCrit = isCrit }
end

function M.reactionMultiplier(reaction, target)
  if not reaction then return 1 end
  local m = reaction.damage_multiplier
  local b = reaction.bonus_vs_tags
  if b then
    for _, t in ipairs(target.tags or {}) do
      if U.contains(b.tags, t) then m = m * b.damage_multiplier; break end
    end
  end
  return m
end

local function takeShatter(target, now)
  local f = St.getStatus(target, "frozen", now)
  if f and f.shatterAvailable then
    f.shatterAvailable = false
    return 1 + f.shatterBonus
  end
  return 1
end
M.takeShatter = takeShatter

local function targetDefense(data, target)
  if target.equipment then return Eq.combatStats(data, target).defense end
  return target.stats.defense
end

-- opts: element, now, rng, damageType, allies, nearby, ranged, environment, distance
function M.physicalAttack(data, attacker, target, opts)
  opts = opts or {}
  local now = opts.now or 0
  local allies, nearby = opts.allies or {}, opts.nearby or {}
  local elementGiven = opts.element ~= nil
  local element = opts.element or "ELEM_PHYSICAL"
  local ranged = opts.ranged
  local function miss(extra)
    local r = { damage = 0, isCrit = false, effects = {} }
    for k, v in pairs(extra) do r[k] = v end
    return r
  end
  if ranged and not St.canHitAtRange(attacker, now) then return miss({ missed = true, reason = "cegado" }) end
  if ranged and not St.canHitAtRange(target, now) then return miss({ missed = true, reason = "alvo_cego" }) end
  if opts.distance ~= nil and attacker.equipment and opts.distance > Eq.attackRange(data, attacker) then return miss({ outOfRange = true }) end
  local prof
  if attacker.equipment then
    prof = Eq.attackProfile(data, attacker, target, { environment = opts.environment or "open", element = elementGiven and element or nil })
  else
    prof = { element = element, damageMult = 1, ignoreDefensePercent = 0 }
  end
  if prof.blocked then return miss({ blocked = prof.blocked }) end
  element = prof.element
  local att = attacker.equipment and Eq.combatStats(data, attacker) or attacker.stats
  local tdef = targetDefense(data, target) * (1 - prof.ignoreDefensePercent) * St.armorShredMultiplier(target, now)
  local mult = M.elementMultiplier(element, target, data.raw.elements.multiplier_scale, data)
  local reaction = nil
  if element ~= "ELEM_PHYSICAL" then reaction = M.applyElement(data, target, element, now) end
  local dtype = opts.damageType or prof.damageType
  local shatter = 1
  if dtype == "blunt" or element == "ELEM_EARTH" then shatter = takeShatter(target, now) end
  local sc = data.raw.elements.multiplier_scale
  local typeMult = 1
  if dtype and U.contains(target.weak_to_damage_types, dtype) then typeMult = sc.weak
  elseif dtype and U.contains(target.resistant_to_damage_types, dtype) then typeMult = sc.resist end
  local bonus = attacker.equipment and Eq.damageBonusFor(data, attacker, element) or 1
  local rngf = opts.rng or attacker.rng
  local r = M.computeDamage(data, {
    base = att.attack, elemMult = mult,
    reactionMult = M.reactionMultiplier(reaction, target) * shatter * typeMult * prof.damageMult * bonus,
    defense = tdef, rng = rngf,
  })
  target.hp = target.hp - r.damage
  local effects = St.applyReactionEffects(reaction, { caster = attacker, target = target, now = now, damage = r.damage, allies = allies, nearby = nearby })
  local propagated = M.propagateReaction(data, reaction, target, nearby, { caster = attacker, now = now, damage = r.damage })
  local bleeding = false
  if (prof.bleedChance or 0) > 0 and r.damage > 0 and (rngf or math.random)() < prof.bleedChance then
    local b = data.raw.elements.combat.bleed
    St.addStatus(target, "bleeding", { expires = now + b.duration_seconds, debuff = true, dotPerSec = math.max(1, U.round(r.damage * b.dps_percent_of_hit)) })
    bleeding = true
  end
  if r.damage > 0 then St.breakStealth(attacker) end
  return { damage = r.damage, isCrit = r.isCrit, elementMultiplier = mult, reaction = reaction, effects = effects, bleeding = bleeding, propagated = propagated }
end

local function castHeal(data, caster, spell, g, allies, cost, cs)
  local amount = U.round((cs.magic + spell.base_power) * g.damage_multiplier)
  local cleanse, cleansePoison = false, false
  for _, e in ipairs(spell.effects or {}) do
    if e.type == "cleanse" and e.target == "curse" then cleanse = true end
    if e.type == "cleanse" and e.target == "poison" then cleansePoison = true end
  end
  local healed = {}
  local group = { caster }
  for _, a in ipairs(allies) do group[#group + 1] = a end
  for _, a in ipairs(group) do
    local before = a.hp
    a.hp = math.min(a.stats.hp, a.hp + amount)
    if cleanse then
      for k, s in pairs(a.statuses or {}) do if s.curse then a.statuses[k] = nil end end
    end
    if cleansePoison then
      for k, s in pairs(a.statuses or {}) do if s.poison or k == "poison" then a.statuses[k] = nil end end
    end
    healed[#healed + 1] = { target = a, amount = a.hp - before }
  end
  return { ok = true, cost = cost, damage = 0, healed = healed, effects = {}, cooldownUntil = caster.cooldowns[spell.id] }
end

local function hasEffect(spell, pred)
  for _, e in ipairs(spell.effects or {}) do if pred(e) then return true end end
  return false
end

-- caster: { stats = {magic, hp}, hp, mana, mastery = {ELEM_X = grau}, cooldowns = {} }
function M.castSpell(data, caster, spell, target, now, opts)
  now = now or 0
  opts = opts or {}
  local allies, nearby = opts.allies or {}, opts.nearby or {}
  local level = (caster.mastery and caster.mastery[spell.school]) or 1
  if level < spell.grade then return { ok = false, reason = "dominio_insuficiente" } end
  local cd = (caster.cooldowns or {})[spell.id]
  if cd and cd > now then return { ok = false, reason = "em_recarga" } end
  local blk = (caster.blockedSpells or {})[spell.id]
  if blk and blk > now then return { ok = false, reason = "magia_bloqueada" } end
  local cs = caster.equipment and Eq.combatStats(data, caster) or caster.stats
  local isHeal = hasEffect(spell, function(e) return e.type == "heal_allies" end)
  if caster.equipment and cs.blessingsBlocked and spell.school == "ELEM_LIGHT"
    and hasEffect(spell, function(e) return e.type == "heal_allies" or e.type == "cleanse" end) then
    return { ok = false, reason = "bencao_bloqueada" }
  end
  local summonEff
  for _, e in ipairs(spell.effects or {}) do if e.type == "summon" then summonEff = e; break end end
  if summonEff and not Sm.canSummon(data, caster, summonEff) then return { ok = false, reason = "sem_criatura_derrotada" } end
  local cost = M.spellCost(data, spell, level)
  if cost.type == "mana" and cs.manaCostReduction and cs.manaCostReduction ~= 0 then
    cost.amount = math.ceil(U.round(cost.amount * (1 - cs.manaCostReduction) * 1e6) / 1e6)
  end
  if cost.type == "mana" then
    if caster.mana < cost.amount then return { ok = false, reason = "mana_insuficiente" } end
  elseif caster.hp <= math.ceil(caster.stats.hp * cost.amount) then
    return { ok = false, reason = "hp_insuficiente" }
  end
  if cost.type == "mana" then caster.mana = caster.mana - cost.amount
  else caster.hp = caster.hp - math.ceil(caster.stats.hp * cost.amount) end
  caster.cooldowns = caster.cooldowns or {}
  caster.cooldowns[spell.id] = now + M.spellCooldown(data, spell, level)

  local g = masteryGrade(data, level)
  if isHeal then return castHeal(data, caster, spell, g, allies, cost, cs) end
  local mult = M.elementMultiplier(spell.school, target, data.raw.elements.multiplier_scale, data)
  local dealsDamage
  if spell.base_power ~= nil then
    dealsDamage = spell.base_power > 0 and not isHeal
  else
    dealsDamage = hasEffect(spell, function(e) return e.type:sub(1, 6) == "damage" or e.type == "dot" or e.type == "chain" end)
  end
  local spellBonus = 1
  local win = M.cfg(data).reactionWindowSeconds
  for _, e in ipairs(spell.effects or {}) do
    if e.bonus_vs_aura and e.bonus_value and target.auras and target.auras[e.bonus_vs_aura] ~= nil and now - target.auras[e.bonus_vs_aura] <= win then
      spellBonus = spellBonus * (1 + e.bonus_value)
    end
    if e.type == "bonus_vs_tags" then
      for _, t in ipairs(target.tags or {}) do
        if U.contains(e.tags or {}, t) then spellBonus = spellBonus * (1 + (e.value or 0)); break end
      end
    end
  end
  local reaction = M.applyElement(data, target, spell.school, now)
  local damage, isCrit = 0, false
  local hpBefore = target.hp
  if dealsDamage then
    local shatter = 1
    if spell.school == "ELEM_EARTH" then shatter = takeShatter(target, now) end
    local defense = targetDefense(data, target) * St.magicDefenseMultiplier(target, now) * St.armorShredMultiplier(target, now)
    local bonus = caster.equipment and Eq.damageBonusFor(data, caster, spell.school) or 1
    local r = M.computeDamage(data, {
      base = cs.magic + (spell.base_power or 0), masteryMult = g.damage_multiplier, elemMult = mult,
      reactionMult = M.reactionMultiplier(reaction, target) * shatter * spellBonus * bonus, defense = defense, rng = caster.rng,
    })
    damage, isCrit = r.damage, r.isCrit
    target.hp = target.hp - damage
  end
  local dealt = math.min(damage, math.max(0, hpBefore))
  for _, e in ipairs(spell.effects or {}) do
    if e.type == "dot" and e.duration and e.dps_percent_of_hit and damage > 0 then
      St.addStatus(target, "dot_" .. (e.damage_type or "generic"), { expires = now + e.duration, debuff = true, dotPerSec = math.max(1, U.round(damage * e.dps_percent_of_hit)) })
      break
    end
  end
  local lifesteal = nil
  for _, e in ipairs(spell.effects or {}) do
    if e.type == "lifesteal" and damage > 0 then
      local before = caster.hp
      caster.hp = math.min(caster.stats.hp, caster.hp + U.round(dealt * (e.value or 0)))
      lifesteal = caster.hp - before
      break
    end
  end
  -- Dano em área: inimigos próximos com posição dentro do raio em torno do alvo (só multiplicador elemental, sem reações).
  local aoe = {}
  local aoeEff
  for _, e in ipairs(spell.effects or {}) do
    if e.type == "damage_aoe" and e.radius and e.radius ~= 0 then aoeEff = e; break end
  end
  if aoeEff and dealsDamage and Pos.has(target) then
    for _, o in ipairs(nearby) do
      if not (o == target or not o.stats or o.hp <= 0 or not Pos.inRadius(target.pos, o, aoeEff.radius)) then
        local om = M.elementMultiplier(spell.school, o, data.raw.elements.multiplier_scale, data)
        local od = M.computeDamage(data, { base = cs.magic + (spell.base_power or 0), masteryMult = g.damage_multiplier, elemMult = om,
          defense = o.equipment and Eq.combatStats(data, o).defense or o.stats.defense, rng = caster.rng })
        o.hp = o.hp - od.damage
        aoe[#aoe + 1] = { target = o.id, damage = od.damage }
      end
    end
  end
  -- Posição: teletransportes e invocações.
  local teleport, summoned
  for _, e in ipairs(spell.effects or {}) do
    if e.type == "teleport" and e.position == "behind_target" then teleport = Pos.teleportBehind(caster, target, e.behind_distance) end
    if e.type == "teleport_or_range_boost" then
      local dest = opts.destination
      if not dest and Pos.has(caster) and Pos.has(target) then dest = Pos.retreatPoint(caster, target.pos, e.default_retreat) end
      if dest then teleport = Pos.blink(caster, dest, e.max_distance) else teleport = { ok = false, reason = "sem_posicao" } end
    end
    if e.type == "status" and e.status == "stealth" then St.addStatus(caster, "stealth", { expires = now + ((e.duration ~= nil and e.duration ~= 0) and e.duration or 3) }) end
    if e.type == "summon" then summoned = Sm.summon(data, caster, spell, e, now, cs.magic) end
  end
  if damage > 0 or #aoe > 0 then St.breakStealth(caster) end
  local effects = St.applyReactionEffects(reaction, { caster = caster, target = target, now = now, damage = damage, allies = allies, nearby = nearby })
  local propagated = M.propagateReaction(data, reaction, target, nearby, { caster = caster, now = now, damage = damage })
  return { ok = true, propagated = propagated, cost = cost, damage = damage, isCrit = isCrit, elementMultiplier = mult, reaction = reaction, effects = effects, lifesteal = lifesteal, aoe = aoe, teleport = teleport, summoned = summoned, cooldownUntil = caster.cooldowns[spell.id] }
end

-- Propagação de reação de área (paridade com src/combat.js).
function M.propagateReaction(data, reaction, origin, entities, opts)
  opts = opts or {}
  local now, damage = opts.now or 0, opts.damage or 0
  local out = {}
  if not reaction or not origin or not origin.pos then return out end
  local sp = (data.raw.elements.combat or {}).reaction_spread or {}
  local radius = reaction.radius_m or 0
  if not (radius > 0) then return out end
  local ratio, pullDist = U.nz(sp.damage_ratio, 0.5), U.nz(sp.pull_distance_m, 2)
  for _, e in ipairs(entities or {}) do
    if e ~= origin and e.pos and e.stats and e.hp > 0 then
      local d = math.sqrt((e.pos.x - origin.pos.x) ^ 2 + (e.pos.y - origin.pos.y) ^ 2)
      if d <= radius then
        local dmg = 0
        if damage > 0 then dmg = math.max(1, U.round(damage * ratio)) end
        e.hp = e.hp - dmg
        local fx = {}
        if reaction.effect ~= "area_shock" then
          for _, x in ipairs(St.applyReactionEffects(reaction, { caster = opts.caster, target = e, now = now, damage = dmg, allies = {}, nearby = {} })) do fx[#fx + 1] = x.type end
        end
        if reaction.effect == "area_fire" then e.auras = e.auras or {}; e.auras.ELEM_FIRE = now end
        local pulled = 0
        if reaction.effect == "stellar_collapse" and d > 0 then
          pulled = math.min(pullDist, d)
          local k = pulled / d
          e.pos = { x = e.pos.x + (origin.pos.x - e.pos.x) * k, y = e.pos.y + (origin.pos.y - e.pos.y) * k }
        end
        out[#out + 1] = { target = e.id, damage = dmg, pulled = pulled, effects = fx }
      end
    end
  end
  return out
end

function M.spawnMonster(data, monsterId)
  local m = data.maps.monsters[monsterId]
  if not m then error("Monstro inexistente: " .. monsterId) end
  local o = U.shallowCopy(m)
  o.hp = m.stats.hp
  o.auras = {}
  o.state = { carapaceBroken = false }
  return o
end

return M
