# Economia em Cobre (100 C = 1 P, 10.000 C = 1 O). Porta de defold/aethelgard/economy.lua. wallet = { copper }.
const U = preload("util.gd")
const Inv = preload("inventory.gd")

const COPPER_PER_SILVER = 100
const COPPER_PER_GOLD = 10000
const SELL_RATIO = 0.5
const DEFAULT_AUCTION_TAX = 0.05
const DEFAULT_MERCHANT_TAX = 0.02
const DEFAULT_SCALE = ["inimigo_publico", "desconhecido", "visitante", "conhecido", "respeitado", "honrado", "heroi"]

static func _is_int(n):
	var t = typeof(n)
	if t != 2 and t != 3:
		return false
	return n == floor(n)

static func to_copper(t = null):
	if t == null:
		t = {}
	return U.nz(t.get("gold"), 0) * COPPER_PER_GOLD + U.nz(t.get("silver"), 0) * COPPER_PER_SILVER + U.nz(t.get("copper"), 0)

static func format_currency(copper):
	var c = max(0, floor(copper))
	var g = floor(c / 10000.0)
	var s = floor(fmod(c, 10000.0) / 100.0)
	var r = fmod(c, 100.0)
	var parts = []
	if g > 0:
		parts.append(str(int(g)) + " O")
	if s > 0:
		parts.append(str(int(s)) + " P")
	if r > 0 or parts.size() == 0:
		parts.append(str(int(r)) + " C")
	return _join(parts)

static func _join(parts):
	var out = ""
	for i in range(parts.size()):
		if i > 0:
			out += " "
		out += parts[i]
	return out

static func buy_price(def):
	if def != null:
		var v = def.get("value_copper")
		var t = typeof(v)
		if (t == 2 or t == 3) and v > 0:
			return v
	return null

static func sell_price(def):
	var p = buy_price(def)
	if p == null:
		return null
	return max(1, floor(p * SELL_RATIO))

static func _is_coin(db, id):
	var c = db["maps"].get("currencies")
	return c != null and c.has(id)

static func buy_from_npc(wallet, inv, item_id, qty, db, merchant_rep = null):
	if not _is_int(qty) or qty <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	if _is_coin(db, item_id):
		return { "ok": false, "reason": "item_nao_negociavel" }
	var def = Inv.lookup(db, item_id)
	if def == null:
		return { "ok": false, "reason": "item_inexistente" }
	var unit = buy_price(def)
	if unit == null:
		return { "ok": false, "reason": "item_nao_negociavel" }
	var total = unit * qty
	if wallet["copper"] < total:
		return { "ok": false, "reason": "saldo_insuficiente" }
	var r = Inv.add_item(inv, item_id, qty, db)
	if not r["ok"]:
		return r
	wallet["copper"] = wallet["copper"] - total
	return { "ok": true, "spent": total }

static func sell_to_npc(wallet, inv, item_id, qty, db, merchant_rep = null):
	if not _is_int(qty) or qty <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	if _is_coin(db, item_id):
		return { "ok": false, "reason": "item_nao_negociavel" }
	var def = Inv.lookup(db, item_id)
	if def == null:
		return { "ok": false, "reason": "item_inexistente" }
	var unit = sell_price(def)
	if unit == null:
		return { "ok": false, "reason": "item_nao_negociavel" }
	var r = Inv.remove_item(inv, item_id, qty)
	if not r["ok"]:
		return r
	wallet["copper"] = wallet["copper"] + unit * qty
	return { "ok": true, "earned": unit * qty }

# Taxa de leilão: 5%, ou 2% com reputação 'honrado' ou melhor. Arredonda para cima.
static func calculate_auction_tax(amount_copper, merchant_rep = null, db = null):
	var scale = null
	var svc = null
	if db != null and db.get("raw") != null:
		var raw = db["raw"]
		if raw.get("factions") != null:
			scale = raw["factions"].get("reputation_scale")
		if raw.get("recipes") != null and raw["recipes"].get("services") != null:
			svc = raw["recipes"]["services"].get("SERVICE_AUCTION_TAX")
	if scale == null:
		scale = DEFAULT_SCALE
	var base = DEFAULT_AUCTION_TAX
	var reduced = DEFAULT_MERCHANT_TAX
	if svc != null:
		base = U.nz(svc.get("percent"), DEFAULT_AUCTION_TAX)
		reduced = U.nz(svc.get("percent_with_merchants"), DEFAULT_MERCHANT_TAX)
	var idx = scale.find(merchant_rep)
	var rate = base
	if idx != -1 and idx >= scale.find("honrado"):
		rate = reduced
	return ceil(max(0, amount_copper) * rate)
