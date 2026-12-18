-- Reexecuta os cenários de defold/tests/golden.json (gerado por `node scripts/gen-golden.js` a partir do motor JS)
-- e exige resultados idênticos. Uso (na raiz do repo): lua defold/tests/run.lua [golden.json] [bundle.json]
package.path = "./defold/?.lua;./defold/tests/?.lua;" .. package.path
local json = require("json")
local Db = require("aethelgard.db")
local Combat = require("aethelgard.combat")
local St = require("aethelgard.statuses")
local Eq = require("aethelgard.equipment")
local Cr = require("aethelgard.crafting")
local Inv = require("aethelgard.inventory")
local Eco = require("aethelgard.economy")
local Prog = require("aethelgard.progression")
local Sv = require("aethelgard.survival")
local Sm = require("aethelgard.summons")

local function readAll(p) local f = assert(io.open(p, "rb")); local s = f:read("*a"); f:close(); return s end
local goldenPath = arg[1] or "defold/tests/golden.json"
local bundlePath = arg[2] or "defold/custom/aethelgard-db.json"
local data = Db.fromBundle(json.decode(readAll(bundlePath)))
local golden = json.decode(readAll(goldenPath))

local function clone(v)
  if type(v) ~= "table" then return v end
  local o = {}
  for k, x in pairs(v) do o[k] = clone(x) end
  return o
end
local function seqRng(seq) local i = 0; return function() local v = seq[i % #seq + 1]; i = i + 1; return v end end
local function sortedKeys(t) local k = {}; for n in pairs(t or {}) do k[#k + 1] = n end; table.sort(k); return k end

-- Normaliza o resultado do Lua para o formato do golden (sem nil, reaction -> id, healed -> quantidades).
local function norm(v, key)
  if v == nil then return nil end
  if type(v) == "table" then
    if key == "reaction" then return v.id end
    if key == "healed" then local a = {}; for i, h in ipairs(v) do a[i] = h.amount end; return a end
    local o = {}
    for k, x in pairs(v) do
      if k ~= "target" then local n = norm(x, k); if n ~= nil then o[k] = n end end
    end
    return o
  end
  return v
end

local function equal(a, b, path, errs)
  if type(a) == "number" and type(b) == "number" then
    if math.abs(a - b) > 1e-6 then errs[#errs + 1] = string.format("%s: lua=%s esperado=%s", path, a, b) end
    return
  end
  if type(a) ~= type(b) then errs[#errs + 1] = string.format("%s: tipo lua=%s esperado=%s (%s vs %s)", path, type(a), type(b), tostring(a), tostring(b)); return end
  if type(a) ~= "table" then
    if a ~= b then errs[#errs + 1] = string.format("%s: lua=%s esperado=%s", path, tostring(a), tostring(b)) end
    return
  end
  local seen = {}
  for k, v in pairs(a) do seen[k] = true; equal(v, b[k], path .. "." .. tostring(k), errs) end
  for k, v in pairs(b) do if not seen[k] then equal(nil, v, path .. "." .. tostring(k), errs) end end
end

local function runEco(sc)
  local inv = Inv.createInventory(sc.maxWeight, sc.maxSlots)
  local w = { copper = sc.copper }
  local out = {}
  for _, s in ipairs(sc.steps) do
    local r
    if s.op == "add" then r = Inv.addItem(inv, s.item, s.qty, data)
    elseif s.op == "remove" then r = Inv.removeItem(inv, s.item, s.qty)
    elseif s.op == "buy" then r = Eco.buyFromNpc(w, inv, s.item, s.qty, data, s.rep)
    elseif s.op == "sell" then r = Eco.sellToNpc(w, inv, s.item, s.qty, data, s.rep)
    elseif s.op == "tax" then r = { tax = Eco.calculateAuctionTax(s.amount, s.rep, data) }
    elseif s.op == "fmt" then r = { text = Eco.formatCurrency(s.amount) }
    elseif s.op == "toCopper" then r = { copper = Eco.toCopper(s.value) }
    else error("op desconhecida: " .. tostring(s.op)) end
    out[#out + 1] = norm({ r = r, snap = { slots = clone(inv.slots), weight = Inv.getTotalWeight(inv, data),
      has = Inv.hasItem(inv, s.item or "X", s.qty or 1), copper = w.copper } })
  end
  return out
end


local function runSurv(sc)
  local ch = Prog.createProgression()
  local st = Sv.createSurvival()
  local out = {}
  for _, s in ipairs(sc.steps) do
    local r
    if s.op == "newProg" then ch = Prog.createProgression(); r = {}
    elseif s.op == "setProg" then for k, v in pairs(s.fields) do ch[k] = clone(v) end; r = {}
    elseif s.op == "addXp" then r = Prog.addXp(ch, s.amount)
    elseif s.op == "alloc" then r = Prog.allocateAttributePoint(ch, s.attr, s.amount)
    elseif s.op == "tier" then r = { tier = Prog.getLevelTier(s.level) }
    elseif s.op == "monXp" then r = { xp = Prog.monsterXp(s.level, s.rarity, s.hero) }
    elseif s.op == "xpNext" then r = { xp = Prog.xpForNextLevel(s.level) }
    elseif s.op == "newSurv" then st = Sv.createSurvival(s.opts); r = {}
    elseif s.op == "setSurv" then for k, v in pairs(s.fields) do st[k] = clone(v) end; r = {}
    elseif s.op == "tick" then Sv.tickSurvival(st, s.dt, s.env); r = {}
    elseif s.op == "pen" then r = Sv.getPenalties(st)
    elseif s.op == "consume" then r = Sv.consumeFoodOrPotion(st, s.item, data)
    else error("op desconhecida: " .. tostring(s.op)) end
    out[#out + 1] = norm({ r = r, ch = clone(ch), st = clone(st) })
  end
  return out
end

local function runScenario(sc)
  if sc.kind == "eco" then return runEco(sc) end
  if sc.kind == "surv" then return runSurv(sc) end
  local caster = clone(sc.caster); caster.rng = seqRng(sc.rng)
  local target = Combat.spawnMonster(data, sc.target.monster)
  if sc.target.equipment then target.equipment = clone(sc.target.equipment) end
  if sc.target.carapaceBroken then target.state.carapaceBroken = true end
  if sc.target.hp ~= nil then target.hp = sc.target.hp end
  if sc.target.pos then target.pos = clone(sc.target.pos) end
  if sc.target.facing then target.facing = clone(sc.target.facing) end
  local allies, nearby = clone(sc.allies or {}), clone(sc.nearby or {})
  -- statuses vindos do JSON usam "until"; no Lua o campo é "expires"
  local function fix(e) for _, s in pairs(e.statuses or {}) do s.expires = s["until"]; s["until"] = nil end end
  fix(caster); for _, a in ipairs(allies) do fix(a) end
  local function who(w) if w == "target" then return target end return caster end
  local out = {}
  for _, s in ipairs(sc.steps) do
    local r
    if s.op == "cast" then r = Combat.castSpell(data, caster, data.maps.spells[s.spell], target, s.now, (function() local o = clone(s.opts or {}); o.allies = allies; o.nearby = nearby; return o end)())
    elseif s.op == "defeat" then Sm.recordDefeat(caster, s.monster); r = {}
    elseif s.op == "tickSummons" then r = Sm.tickSummons(data, caster, target, s.now)
    elseif s.op == "attack" then
      local o = clone(s.opts or {}); o.allies = allies; o.nearby = nearby
      r = Combat.physicalAttack(data, caster, target, o)
    elseif s.op == "equip" then r = Eq.equip(data, who(s.who), s.item)
    elseif s.op == "stats" then r = Eq.combatStats(data, who(s.who))
    elseif s.op == "tick" then St.tick(who(s.who), s.now, s.dt); r = {}
    elseif s.op == "tickCurses" then Eq.tickCurses(data, caster, s.dt); r = { vitality = caster.attributes.vitality, drained = caster.curseState.drained }
    elseif s.op == "onDeath" then r = { pick = Eq.onDeath(data, caster, s.now, caster.rng), blocked = caster.blockedSpells }
    elseif s.op == "canCraft" then r = Cr.canCraft(data, caster, s.recipe)
    elseif s.op == "craft" then r = Cr.craft(data, caster, s.recipe)
    elseif s.op == "use" then r = Cr.useItem(data, caster, s.item, s.now)
    else error("op desconhecida: " .. tostring(s.op)) end
    local c = { hp = caster.hp, mana = caster.mana }
    if s.op == "craft" or s.op == "use" then c.inv = caster.inventory; c.copper = caster.copper; c.hyd = caster.hydration end
    local a = {}; for i, x in ipairs(allies) do a[i] = x.hp end
    out[#out + 1] = norm({
      r = r,
      snap = { c = c, t = { hp = target.hp, st = sortedKeys(target.statuses), au = sortedKeys(target.auras) }, a = a,
        as = (function() local o = {}; for i, x in ipairs(allies) do o[i] = sortedKeys(x.statuses) end; return o end)(),
        cs = sortedKeys(caster.statuses),
        cp = caster.pos, tp = target.pos, sm = caster.summons,
        n = (function() local o = {}; for i, x in ipairs(nearby) do o[i] = x.hp end; return o end)(),
        np = (function() local o = {}; for i, x in ipairs(nearby) do o[i] = x.pos or 0 end; return o end)(),
        nst = (function() local o = {}; for i, x in ipairs(nearby) do o[i] = sortedKeys(x.statuses) end; return o end)(),
        nau = (function() local o = {}; for i, x in ipairs(nearby) do o[i] = sortedKeys(x.auras) end; return o end)() },
    })
  end
  return out
end

local fails, total = 0, 0
for _, sc in ipairs(golden.scenarios) do
  total = total + 1
  local ok, res = pcall(runScenario, sc)
  local errs = {}
  if not ok then errs[1] = "erro: " .. tostring(res)
  else
    for i, exp in ipairs(sc.expected) do equal(res[i], exp, sc.id .. "#" .. i, errs) end
  end
  if #errs > 0 then
    fails = fails + 1
    if fails <= 15 then
      print("FALHA " .. sc.id)
      for i = 1, math.min(3, #errs) do print("   " .. errs[i]) end
    end
  end
end
print(string.format("Lua: %d cenários, %d falhas", total, fails))
os.exit(fails == 0 and 0 or 1)
