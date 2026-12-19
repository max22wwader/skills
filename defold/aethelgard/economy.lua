-- Economia em Cobre (100 C = 1 P, 10.000 C = 1 O). Porta de src/economy.js. wallet = { copper }.
local Inv = require("aethelgard.inventory")
local M = {}

M.COPPER_PER_SILVER = 100
M.COPPER_PER_GOLD = 10000
M.SELL_RATIO = 0.5
local DEFAULT_AUCTION_TAX = 0.05
local DEFAULT_MERCHANT_TAX = 0.02
local DEFAULT_SCALE = { "inimigo_publico", "desconhecido", "visitante", "conhecido", "respeitado", "honrado", "heroi" }

local function isInt(n) return type(n) == "number" and n == math.floor(n) end

function M.toCopper(t)
  t = t or {}
  return (t.gold or 0) * M.COPPER_PER_GOLD + (t.silver or 0) * M.COPPER_PER_SILVER + (t.copper or 0)
end

function M.formatCurrency(copper)
  local c = math.max(0, math.floor(copper))
  local g = math.floor(c / M.COPPER_PER_GOLD)
  local s = math.floor((c % M.COPPER_PER_GOLD) / M.COPPER_PER_SILVER)
  local r = c % M.COPPER_PER_SILVER
  local parts = {}
  if g > 0 then parts[#parts + 1] = string.format("%d O", g) end
  if s > 0 then parts[#parts + 1] = string.format("%d P", s) end
  if r > 0 or #parts == 0 then parts[#parts + 1] = string.format("%d C", r) end
  return table.concat(parts, " ")
end

function M.buyPrice(def)
  if def and type(def.value_copper) == "number" and def.value_copper > 0 then return def.value_copper end
  return nil
end
function M.sellPrice(def)
  local p = M.buyPrice(def)
  if p == nil then return nil end
  return math.max(1, math.floor(p * M.SELL_RATIO))
end

local function isCoin(db, id) return db.maps.currencies ~= nil and db.maps.currencies[id] ~= nil end

function M.buyFromNpc(wallet, inv, itemId, qty, db, merchantRep)
  if not isInt(qty) or qty <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  if isCoin(db, itemId) then return { ok = false, reason = "item_nao_negociavel" } end
  local def = Inv.lookup(db, itemId)
  if not def then return { ok = false, reason = "item_inexistente" } end
  local unit = M.buyPrice(def)
  if unit == nil then return { ok = false, reason = "item_nao_negociavel" } end
  local total = unit * qty
  if wallet.copper < total then return { ok = false, reason = "saldo_insuficiente" } end
  local r = Inv.addItem(inv, itemId, qty, db)
  if not r.ok then return r end
  wallet.copper = wallet.copper - total
  return { ok = true, spent = total }
end

function M.sellToNpc(wallet, inv, itemId, qty, db, merchantRep)
  if not isInt(qty) or qty <= 0 then return { ok = false, reason = "quantidade_invalida" } end
  if isCoin(db, itemId) then return { ok = false, reason = "item_nao_negociavel" } end
  local def = Inv.lookup(db, itemId)
  if not def then return { ok = false, reason = "item_inexistente" } end
  local unit = M.sellPrice(def)
  if unit == nil then return { ok = false, reason = "item_nao_negociavel" } end
  local r = Inv.removeItem(inv, itemId, qty)
  if not r.ok then return r end
  wallet.copper = wallet.copper + unit * qty
  return { ok = true, earned = unit * qty }
end

local function indexOf(list, v)
  for i, x in ipairs(list) do if x == v then return i - 1 end end
  return -1
end

-- Taxa de leilão: 5%, ou 2% com reputação 'honrado' ou melhor. Arredonda para cima.
function M.calculateAuctionTax(amountCopper, merchantRep, db)
  local scale = (db and db.raw and db.raw.factions and db.raw.factions.reputation_scale) or DEFAULT_SCALE
  local svc = db and db.raw and db.raw.recipes and db.raw.recipes.services and db.raw.recipes.services["SERVICE_AUCTION_TAX"]
  local base = svc and svc.percent or DEFAULT_AUCTION_TAX
  local reduced = svc and svc.percent_with_merchants or DEFAULT_MERCHANT_TAX
  local idx = indexOf(scale, merchantRep)
  local rate = (idx ~= -1 and idx >= indexOf(scale, "honrado")) and reduced or base
  return math.ceil(math.max(0, amountCopper) * rate)
end

return M
