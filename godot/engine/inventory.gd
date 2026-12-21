# Inventário com slots, pilhas e peso. Porta de defold/aethelgard/inventory.lua (src/inventory.js).
# inv = { maxWeight, maxSlots, slots = [ { itemId, qty }, ... ] }
const U = preload("util.gd")

const DEFAULT_WEIGHT = 1
const DEFAULT_MAX_STACK = 99

# typeof: 2 = int, 3 = float/real (valores iguais em Godot 3.5 e 4).
static func _is_num(n):
	var t = typeof(n)
	return t == 2 or t == 3

static func _is_int(n):
	if not _is_num(n):
		return false
	return n == floor(n)

static func create_inventory(max_weight = null, max_slots = null):
	return { "maxWeight": U.nz(max_weight, 100), "maxSlots": U.nz(max_slots, 30), "slots": [] }

static func lookup(db, item_id):
	var m = db["maps"]
	var it = null
	if m.get("items") != null:
		it = m["items"].get(item_id)
	if it == null and m.get("relics") != null:
		it = m["relics"].get(item_id)
	return it

static func _is_currency(db, id):
	var c = db["maps"].get("currencies")
	return c != null and c.has(id)

static func _is_unique(d):
	return d != null and d.get("unique_per_server") == true

static func _is_stackable(d):
	return d != null and d.get("stackable") == true and not _is_unique(d)

static func _weight_of(d):
	if d != null and _is_num(d.get("weight")) and d["weight"] >= 0:
		return d["weight"]
	return DEFAULT_WEIGHT

static func _max_stack_of(d):
	if not _is_stackable(d):
		return 1
	if _is_int(d.get("max_stack")) and d["max_stack"] > 0:
		return d["max_stack"]
	return DEFAULT_MAX_STACK

static func get_item_count(inv, item_id):
	var n = 0
	for s in inv["slots"]:
		if s["itemId"] == item_id:
			n += s["qty"]
	return n

static func has_item(inv, item_id, qty = null):
	return get_item_count(inv, item_id) >= U.nz(qty, 1)

static func get_total_weight(inv, db):
	var w = 0
	for s in inv["slots"]:
		w += _weight_of(lookup(db, s["itemId"])) * s["qty"]
	return w

static func _slots_needed(inv, item_id, qty, mx):
	var room = 0
	for s in inv["slots"]:
		if s["itemId"] == item_id:
			room += (mx - s["qty"])
	var rest = max(0, qty - room)
	return ceil(float(rest) / mx)

# Tudo ou nada: se não couber (peso/slots), nada é alterado.
static func add_item(inv, item_id, qty, db):
	if not _is_int(qty) or qty <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	if _is_currency(db, item_id):
		return { "ok": false, "reason": "moeda_vai_para_carteira" }
	var def = lookup(db, item_id)
	if def == null:
		return { "ok": false, "reason": "item_inexistente" }
	if _is_unique(def) and (qty > 1 or get_item_count(inv, item_id) > 0):
		return { "ok": false, "reason": "item_unico" }
	if get_total_weight(inv, db) + _weight_of(def) * qty > inv["maxWeight"]:
		return { "ok": false, "reason": "peso_excedido" }
	var mx = _max_stack_of(def)
	if inv["slots"].size() + _slots_needed(inv, item_id, qty, mx) > inv["maxSlots"]:
		return { "ok": false, "reason": "sem_espaco" }
	var rest = qty
	for s in inv["slots"]:
		if rest == 0:
			break
		if s["itemId"] == item_id and s["qty"] < mx:
			var n = min(rest, mx - s["qty"])
			s["qty"] = s["qty"] + n
			rest = rest - n
	while rest > 0:
		var n2 = min(rest, mx)
		inv["slots"].append({ "itemId": item_id, "qty": n2 })
		rest = rest - n2
	return { "ok": true, "added": qty }

# Tudo ou nada. Retira das últimas pilhas primeiro.
static func remove_item(inv, item_id, qty):
	if not _is_int(qty) or qty <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	if get_item_count(inv, item_id) < qty:
		return { "ok": false, "reason": "quantidade_insuficiente" }
	var rest = qty
	var slots = inv["slots"]
	var i = slots.size() - 1
	while i >= 0 and rest > 0:
		var s = slots[i]
		if s["itemId"] == item_id:
			var n = min(rest, s["qty"])
			s["qty"] = s["qty"] - n
			rest = rest - n
		i -= 1
	# remove pilhas vazias preservando a ordem (in-place, portátil entre Godot 3 e 4)
	var kept = []
	for s2 in slots:
		if s2["qty"] != 0:
			kept.append(s2)
	slots.clear()
	for k in kept:
		slots.append(k)
	return { "ok": true, "removed": qty }
