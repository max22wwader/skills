-- Sobrevivência. Porta de src/survival.js. Barras 0..100; taxas provisórias (docs/STATUS.md).
local M = {}

M.RATES = {
  hungerPerSec = 0.02, thirstPerSec = 0.03, effortExtra = 1,
  tempShiftPerSec = 0.2, tempTarget = { temperate = 50, cold = 20, hot = 80 }, tempExtremeLow = 10, tempExtremeHigh = 90,
  oxygenDrainPerSec = 2, oxygenRegenPerSec = 10,
  staminaDrainPerSec = 5, staminaRegenPerSec = 3, hpRegenPerSec = 0.1, manaRegenPerSec = 0.2,
  hpDrainDrowningPerSec = 5, hpDrainExtremeTempPerSec = 0.5,
  zeroBarRegenMultiplier = 0.5,
}
local R = M.RATES
local STEP = 1

local function clamp(v, lo, hi) return math.max(lo, math.min(hi, v)) end

function M.createSurvival(opts)
  opts = opts or {}
  local maxHp = opts.maxHp or 100
  local maxMana = opts.maxMana or 100
  return { hp = maxHp, maxHp = maxHp, mana = maxMana, maxMana = maxMana, stamina = 100, hunger = 100, thirst = 100,
    temperature = 50, oxygen = 100, buffs = {}, dead = false }
end

function M.getPenalties(state)
  local zeros = (state.hunger <= 0 and 1 or 0) + (state.thirst <= 0 and 1 or 0)
  return {
    starving = state.hunger <= 0,
    dehydrated = state.thirst <= 0,
    drowning = state.oxygen <= 0,
    hypothermia = state.temperature <= R.tempExtremeLow,
    overheating = state.temperature >= R.tempExtremeHigh,
    regenMultiplier = R.zeroBarRegenMultiplier ^ zeros,
  }
end

local function sign(x) if x > 0 then return 1 elseif x < 0 then return -1 end return 0 end

function M.tickSurvival(state, deltaSeconds, env)
  env = env or {}
  if type(deltaSeconds) ~= "number" or deltaSeconds ~= deltaSeconds or deltaSeconds == math.huge or deltaSeconds < 0 then return state end
  local effort = clamp(env.effort or 0, 0, 1)
  local target
  if env.warm then target = R.tempTarget.temperate
  else
    target = env.climate ~= nil and R.tempTarget[env.climate] or nil
    if target == nil then target = R.tempTarget.temperate end
  end
  local left = deltaSeconds
  while left > 1e-9 and not state.dead do
    local dt = math.min(STEP, left)
    left = left - dt
    local pen = M.getPenalties(state)
    local drain = 1 + effort * R.effortExtra
    state.hunger = clamp(state.hunger - R.hungerPerSec * drain * dt, 0, 100)
    state.thirst = clamp(state.thirst - R.thirstPerSec * drain * dt, 0, 100)
    local shift = math.min(math.abs(target - state.temperature), R.tempShiftPerSec * dt)
    state.temperature = clamp(state.temperature + sign(target - state.temperature) * shift, 0, 100)
    state.oxygen = clamp(state.oxygen + (env.underwater and -R.oxygenDrainPerSec or R.oxygenRegenPerSec) * dt, 0, 100)
    if effort > 0 then state.stamina = clamp(state.stamina - R.staminaDrainPerSec * effort * dt, 0, 100)
    else state.stamina = clamp(state.stamina + R.staminaRegenPerSec * pen.regenMultiplier * dt, 0, 100) end
    local hpDelta = R.hpRegenPerSec * pen.regenMultiplier * dt
    for _, b in ipairs(state.buffs) do
      local t = math.min(dt, b.remaining)
      hpDelta = hpDelta + (b.hpRegenPerSec or 0) * t
      b.remaining = b.remaining - t
    end
    local kept = {}
    for _, b in ipairs(state.buffs) do
      if b.remaining > 1e-9 then kept[#kept + 1] = b end
    end
    state.buffs = kept
    if pen.drowning then hpDelta = hpDelta - R.hpDrainDrowningPerSec * dt end
    if pen.hypothermia or pen.overheating then hpDelta = hpDelta - R.hpDrainExtremeTempPerSec * dt end
    state.hp = clamp(state.hp + hpDelta, 0, state.maxHp)
    state.mana = clamp(state.mana + R.manaRegenPerSec * dt, 0, state.maxMana)
    if state.hp <= 0 then state.dead = true end
  end
  return state
end

local function truthy(v) return v ~= nil and v ~= false and v ~= 0 end

function M.consumeFoodOrPotion(state, itemId, db)
  if state.dead then return { ok = false, reason = "morto" } end
  local it = db.maps.items[itemId]
  if not it then return { ok = false, reason = "item_inexistente" } end
  local e = it.effect
  if not e then return { ok = false, reason = "sem_efeito" } end
  local applied = {}
  if truthy(e.restore_hp) then local b = state.hp; state.hp = math.min(state.maxHp, state.hp + e.restore_hp); applied.hp = state.hp - b end
  if truthy(e.restore_mana) then local b = state.mana; state.mana = math.min(state.maxMana, state.mana + e.restore_mana); applied.mana = state.mana - b end
  if truthy(e.hunger_restore_percent) then local b = state.hunger; state.hunger = math.min(100, state.hunger + e.hunger_restore_percent * 100); applied.hunger = state.hunger - b end
  if truthy(e.thirst_restore_percent) then local b = state.thirst; state.thirst = math.min(100, state.thirst + e.thirst_restore_percent * 100); applied.thirst = state.thirst - b end
  if truthy(e.hp_regen_per_sec) then
    state.buffs[#state.buffs + 1] = { source = itemId, hpRegenPerSec = e.hp_regen_per_sec, remaining = 600 }
    applied.hpRegenPerSec = e.hp_regen_per_sec
  end
  if next(applied) == nil then return { ok = false, reason = "sem_efeito_de_sobrevivencia" } end
  return { ok = true, applied = applied }
end

return M
