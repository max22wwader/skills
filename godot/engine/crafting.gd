# Inventário de personagem, receitas (incl. reforja de relíquia) e consumíveis. Porta de defold/aethelgard/crafting.lua.
const U = preload("util.gd")
const St = preload("statuses.gd")
const Eq = preload("equipment.gd")

static func qty(ch, id):
	return U.nz(U.nz(ch.get("inventory"), {}).get(id), 0)

static func add(ch, id, n):
	if ch.get("inventory") == null:
		ch["inventory"] = {}
	ch["inventory"][id] = qty(ch, id) + n

static func _take(ch, id, n):
	ch["inventory"][id] = ch["inventory"][id] - n
	if ch["inventory"][id] <= 0:
		ch["inventory"].erase(id)

static func _owns_relic(ch, id):
	if qty(ch, id) > 0:
		return true
	var eq = U.nz(ch.get("equipment"), {})
	for k in eq.keys():
		if eq[k] == id:
			return true
	return false

static func _rep_index(data, level):
	return data["raw"]["factions"]["reputation_scale"].find(level)

static func required_reputation(data, recipe):
	if recipe.get("faction_id") == null:
		return null
	var f = data["maps"]["factions"].get(recipe["faction_id"])
	var benefits = []
	if f != null:
		benefits = U.nz(f.get("benefits"), [])
	for b in benefits:
		if b.get("recipe_id") == recipe["id"]:
			return b.get("min_reputation")
	return null

static func can_craft(data, ch, recipe_id):
	var r = data["maps"]["recipes"].get(recipe_id)
	if r == null:
		return { "ok": false, "reason": "receita_inexistente" }
	var need = required_reputation(data, r)
	if need != null and _rep_index(data, U.nz(ch.get("factionReputation"), {}).get(r["faction_id"])) < _rep_index(data, need):
		return { "ok": false, "reason": "reputacao_insuficiente" }
	var out = r["output"]
	if out.get("relic_id") != null and U.nz(ch.get("reforged"), {}).get(out["relic_id"]) != null:
		return { "ok": false, "reason": "ja_reforjada" }
	if U.nz(ch.get("copper"), 0) < U.nz(r.get("fee_copper"), 0):
		return { "ok": false, "reason": "cobre_insuficiente" }
	for g in r["ingredients"]:
		if U.starts_with(g["item_id"], "RELIC_"):
			if not _owns_relic(ch, g["item_id"]):
				return { "ok": false, "reason": "falta:" + g["item_id"] }
		elif qty(ch, g["item_id"]) < g["qty"]:
			return { "ok": false, "reason": "falta:" + g["item_id"] }
	return { "ok": true }

static func craft(data, ch, recipe_id):
	var chk = can_craft(data, ch, recipe_id)
	if not chk["ok"]:
		return chk
	var r = data["maps"]["recipes"][recipe_id]
	ch["copper"] = U.nz(ch.get("copper"), 0) - U.nz(r.get("fee_copper"), 0)
	for g in r["ingredients"]:
		if not U.starts_with(g["item_id"], "RELIC_"):
			_take(ch, g["item_id"], g["qty"])
	var out = r["output"]
	if out.get("relic_id") != null:
		if ch.get("reforged") == null:
			ch["reforged"] = {}
		ch["reforged"][out["relic_id"]] = true
		return { "ok": true, "reforged": out["relic_id"] }
	add(ch, out["item_id"], out["qty"])
	return { "ok": true, "produced": { "item_id": out["item_id"], "qty": out["qty"] } }

static func use_item(data, ch, item_id, now = null):
	now = U.nz(now, 0)
	var it = data["maps"]["items"].get(item_id)
	if it == null or it.get("effect") == null:
		return { "ok": false, "reason": "sem_efeito" }
	if qty(ch, item_id) < 1:
		return { "ok": false, "reason": "sem_item" }
	var e = it["effect"]
	var heal_mult = 1
	if ch.get("equipment") != null:
		heal_mult = Eq.combat_stats(data, ch)["potionHealMultiplier"]
	var out = { "ok": true }
	if e.get("restore_hp") != null:
		var mult = 1
		if it.get("type") == "potion":
			mult = heal_mult
		var amount = U.round_js(e["restore_hp"] * mult)
		var before = ch["hp"]
		ch["hp"] = min(ch["stats"]["hp"], ch["hp"] + amount)
		out["healed"] = ch["hp"] - before
	if e.get("restore_mana") != null:
		var b = ch["mana"]
		ch["mana"] = min(ch["stats"]["mana"], ch["mana"] + e["restore_mana"])
		out["mana"] = ch["mana"] - b
	if e.get("thirst_restore_percent") != null:
		ch["hydration"] = min(1, U.nz(ch.get("hydration"), 1) + e["thirst_restore_percent"])
	if e.get("hunger_restore_percent") != null:
		ch["satiety"] = min(1, U.nz(ch.get("satiety"), 0) + e["hunger_restore_percent"])
	if e.get("hp_regen_per_sec") != null:
		St.add_status(ch, "food_regen", { "expires": now + 600, "regenFlatPerSec": e["hp_regen_per_sec"] })
	if e.get("night_vision_seconds") != null:
		St.add_status(ch, "night_vision", { "expires": now + e["night_vision_seconds"] })
	if e.get("cure") != null and ch.get("statuses") != null:
		ch["statuses"].erase(e["cure"])
	_take(ch, item_id, 1)
	return out
