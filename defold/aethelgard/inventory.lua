-- Inventário com slots, pilhas e peso. Porta de src/inventory.js.
-- inv = { maxWeight, maxSlots, slots = { { itemId, qty }, ... } }
local M = {}

M.DEFAULT_WEIGHT = 1
M.DEFAULT_MAX_STACK = 99

local function isInt(n) return type(n) == "number" and n == math.floor(n) end

function M.createInventory(maxWeight, maxSlots)
  return { maxWeight = maxWeight or 100, maxSlots = maxSlots or 30, slots = {} }
end

function M.lookup(db, itemId)
  local m = db.maps
  return (m.items and m.items[itemId]) or (m.relics and m.relics[itemId]) or nil
end

local function isCurrency(db, id) return db.maps.currencies ~= nil and db.maps.currencies[id] ~= nil end
local function isUnique(def) return def ~= nil and def.unique_per_server == true end
local function isStackable(def) return def ~= nil and def.stackable == true and not isUnique(def) end
local function weightOf(def)
  if def and type(def.weight) == "number" and def.weight >= 0 then return def.weight end
  return M.DEFAULT_WEIGHT
end
local function maxStackOf(def)
  if not isStackable(def) then return 1 end
  if isInt(def.max_stack) and def.max_stack > 0 then return def.max_stack end
  return M.DEFAULT_MAX_STACK
end

function M.getItemCount(inv, itemId)
  local n = 0
  for _, s in ipairs(inv.slots) do if s.itemId == itemId then n = n + s.qty end end
  return n
end

function M.hasItem(inv, itemId, qty) return M.getItemCount(inv, itemId) >= (qty or 1) end

function M.getTotalWeight(inv, db)
  local w = 0
  for _, s in ipairs(inv.slots) do w = w + weightOf(M.lookup(db, s.itemId)) * s.qty end
  return w
end

local function slotsNeeded(inv, itemId, qty, max)
  local room = 0
  for _, s in ipairs(inv.slots) do if s.itemId == itemId then room = room + (max - s.qty) end end
  local rest = math.max(0, qty - room)
  return math.ceil(rest / max)
end

-- Tudo ou nada: se não couber (peso/slots), nada é alterado.
function M.addItem(inv, itemId, qty, db)
  if not isInt(qty) or qty <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  if isCurrency(db, itemId) then return { ok = false, reason = "moeda_vai_para_carteira" } end
  local def = M.lookup(db, itemId)
  if not def then return { ok = false, reason = "item_inexistente" } end
  if isUnique(def) and (qty > 1 or M.getItemCount(inv, itemId) > 0) then return { ok = false, reason = "item_unico" } end
  if M.getTotalWeight(inv, db) + weightOf(def) * qty > inv.maxWeight then return { ok = false, reason = "peso_excedido" } end
  local max = maxStackOf(def)
  if #inv.slots + slotsNeeded(inv, itemId, qty, max) > inv.maxSlots then return { ok = false, reason = "sem_espaco" } end
  local rest = qty
  for _, s in ipairs(inv.slots) do
    if rest == 0 then break end
    if s.itemId == itemId and s.qty < max then
      local n = math.min(rest, max - s.qty); s.qty = s.qty + n; rest = rest - n
    end
  end
  while rest > 0 do
    local n = math.min(rest, max)
    inv.slots[#inv.slots + 1] = { itemId = itemId, qty = n }
    rest = rest - n
  end
  return { ok = true, added = qty }
end

-- Tudo ou nada. Retira das últimas pilhas primeiro.
function M.removeItem(inv, itemId, qty)
  if not isInt(qty) or qty <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  if M.getItemCount(inv, itemId) < qty then return { ok = false, reason = "quantidade_insuficiente" } end
  local rest = qty
  local i = #inv.slots
  while i >= 1 and rest > 0 do
    local s = inv.slots[i]
    if s.itemId == itemId then
      local n = math.min(rest, s.qty)
      s.qty = s.qty - n; rest = rest - n
      if s.qty == 0 then table.remove(inv.slots, i) end
    end
    i = i - 1
  end
  return { ok = true, removed = qty }
end

return M
