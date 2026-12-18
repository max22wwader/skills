# Cenários golden de equipment/crafting/inventory/economy/progression/survival (espelha defold/tests/run.lua).
# Uso (raiz do repo): xvfb-run -a godot3 --audio-driver Dummy -s godot/tests/run_golden_misc.gd
extends SceneTree

const Eq = preload("../engine/equipment.gd")
const Cr = preload("../engine/crafting.gd")
const Inv = preload("../engine/inventory.gd")
const Eco = preload("../engine/economy.gd")
const Prog = preload("../engine/progression.gd")
const Sv = preload("../engine/survival.gd")
const St = preload("../engine/statuses.gd")
const Db = preload("../engine/db.gd")
const U = preload("../engine/util.gd")

const GOLDEN = "defold/tests/golden.json"
const BUNDLE = "defold/custom/aethelgard-db.json"
const COMBAT = "godot/engine/combat.gd"

var data
var Combat = null

func _major():
	return int(Engine.get_version_info()["major"])

func _read(path):
	if _major() >= 4:
		var ex = Expression.new()
		ex.parse("FileAccess.get_file_as_string(p)", ["p"])
		return ex.execute([path])
	var f = ClassDB.call("instance", "_File")
	if f.call("open", path, 1) != 0:
		return ""
	var t = f.call("get_as_text")
	f.call("close")
	return t

func _parse(text):
	if _major() >= 4:
		var ex = Expression.new()
		ex.parse("JSON.parse_string(t)", ["t"])
		return ex.execute([text])
	return JSON.parse(text).result

func _clone(v):
	if typeof(v) == TYPE_DICTIONARY or typeof(v) == TYPE_ARRAY:
		return v.duplicate(true)
	return v

func _sorted_keys(d):
	return U.sorted_keys(d)

# Normaliza para o formato do golden: sem null, reaction -> id, sem "target".
func _norm(v, key = null):
	if v == null:
		return null
	if typeof(v) == TYPE_DICTIONARY:
		if key == "reaction":
			return v.get("id")
		var o = {}
		for k in v.keys():
			if k != "target":
				var n = _norm(v[k], k)
				if n != null:
					o[k] = n
		return o
	if typeof(v) == TYPE_ARRAY:
		var a = []
		for x in v:
			a.append(_norm(x, null))
		return a
	return v

func _isnum(v):
	var t = typeof(v)
	return t == 2 or t == 3

func _equal(a, b, path, errs):
	if _isnum(a) and _isnum(b):
		if abs(a - b) > 1e-6:
			errs.append("%s: godot=%s esperado=%s" % [path, str(a), str(b)])
		return
	var ta = typeof(a)
	var tb = typeof(b)
	var ca = ta == TYPE_DICTIONARY or ta == TYPE_ARRAY
	var cb = tb == TYPE_DICTIONARY or tb == TYPE_ARRAY
	if ca and cb:
		if a.size() == 0 and b.size() == 0:
			return
		if ta != tb:
			errs.append("%s: tipo container diferente" % path)
			return
		if ta == TYPE_ARRAY:
			if a.size() != b.size():
				errs.append("%s: tamanho godot=%d esperado=%d" % [path, a.size(), b.size()])
				return
			for i in range(a.size()):
				_equal(a[i], b[i], path + "." + str(i), errs)
			return
		for k in a.keys():
			if a[k] == null and not b.has(k):
				continue
			_equal(a[k], b.get(k), path + "." + str(k), errs)
		for k2 in b.keys():
			if not a.has(k2) and b[k2] != null:
				errs.append("%s.%s: ausente no godot, esperado=%s" % [path, str(k2), str(b[k2])])
		return
	if ta != tb:
		errs.append("%s: tipo godot=%s esperado=%s (%s vs %s)" % [path, str(ta), str(tb), str(a), str(b)])
		return
	if a != b:
		errs.append("%s: godot=%s esperado=%s" % [path, str(a), str(b)])

func _run_eco(sc):
	var inv = Inv.create_inventory(sc.get("maxWeight"), sc.get("maxSlots"))
	var w = { "copper": sc["copper"] }
	var out = []
	for s in sc["steps"]:
		var r = null
		var op = s["op"]
		if op == "add":
			r = Inv.add_item(inv, s["item"], s["qty"], data)
		elif op == "remove":
			r = Inv.remove_item(inv, s["item"], s["qty"])
		elif op == "buy":
			r = Eco.buy_from_npc(w, inv, s["item"], s["qty"], data, s.get("rep"))
		elif op == "sell":
			r = Eco.sell_to_npc(w, inv, s["item"], s["qty"], data, s.get("rep"))
		elif op == "tax":
			r = { "tax": Eco.calculate_auction_tax(s["amount"], s.get("rep"), data) }
		elif op == "fmt":
			r = { "text": Eco.format_currency(s["amount"]) }
		elif op == "toCopper":
			r = { "copper": Eco.to_copper(s.get("value")) }
		else:
			return "op desconhecida: " + str(op)
		out.append(_norm({ "r": r, "snap": { "slots": _clone(inv["slots"]), "weight": Inv.get_total_weight(inv, data),
			"has": Inv.has_item(inv, U.nz(s.get("item"), "X"), U.nz(s.get("qty"), 1)), "copper": w["copper"] } }))
	return out

func _run_surv(sc):
	var ch = Prog.create_progression()
	var st = Sv.create_survival()
	var out = []
	for s in sc["steps"]:
		var r = null
		var op = s["op"]
		if op == "newProg":
			ch = Prog.create_progression()
			r = {}
		elif op == "setProg":
			for k in s["fields"].keys():
				ch[k] = _clone(s["fields"][k])
			r = {}
		elif op == "addXp":
			r = Prog.add_xp(ch, s["amount"])
		elif op == "alloc":
			r = Prog.allocate_attribute_point(ch, s["attr"], s.get("amount"))
		elif op == "tier":
			r = { "tier": Prog.get_level_tier(s["level"]) }
		elif op == "xpNext":
			r = { "xp": Prog.xp_for_next_level(s["level"]) }
		elif op == "newSurv":
			st = Sv.create_survival(s.get("opts"))
			r = {}
		elif op == "setSurv":
			for k2 in s["fields"].keys():
				st[k2] = _clone(s["fields"][k2])
			r = {}
		elif op == "tick":
			Sv.tick_survival(st, s.get("dt"), s.get("env"))
			r = {}
		elif op == "pen":
			r = Sv.get_penalties(st)
		elif op == "consume":
			r = Sv.consume_food_or_potion(st, s["item"], data)
		else:
			return "op desconhecida: " + str(op)
		out.append(_norm({ "r": r, "ch": _clone(ch), "st": _clone(st) }))
	return out

func _spawn(monster_id):
	if Combat != null:
		return Combat.spawn_monster(data, monster_id)
	var m = data["maps"]["monsters"][monster_id]
	var o = m.duplicate(false)
	o["hp"] = m["stats"]["hp"]
	o["auras"] = {}
	o["state"] = { "carapaceBroken": false }
	return o

func _fix(e):
	var sts = e.get("statuses")
	if sts == null:
		return
	for k in sts.keys():
		var s = sts[k]
		s["expires"] = s.get("until")
		s.erase("until")

func _list_hp(arr):
	var o = []
	for x in arr:
		o.append(x["hp"])
	return o

func _list_keys(arr, field):
	var o = []
	for x in arr:
		o.append(_sorted_keys(x.get(field)))
	return o

func _run_combat(sc):
	var caster = _clone(sc["caster"])
	caster["rng"] = { "seq": sc["rng"], "i": 0 }
	var target = _spawn(sc["target"]["monster"])
	var tg = sc["target"]
	if tg.get("equipment") != null:
		target["equipment"] = _clone(tg["equipment"])
	if tg.get("carapaceBroken"):
		target["state"]["carapaceBroken"] = true
	if tg.get("hp") != null:
		target["hp"] = tg["hp"]
	if tg.get("pos") != null:
		target["pos"] = _clone(tg["pos"])
	if tg.get("facing") != null:
		target["facing"] = _clone(tg["facing"])
	var allies = _clone(U.nz(sc.get("allies"), []))
	var nearby = _clone(U.nz(sc.get("nearby"), []))
	_fix(caster)
	for a in allies:
		_fix(a)
	var out = []
	for s in sc["steps"]:
		var r = null
		var op = s["op"]
		var who = caster
		if s.get("who") == "target":
			who = target
		if op == "attack":
			var o = _clone(U.nz(s.get("opts"), {}))
			o["allies"] = allies
			o["nearby"] = nearby
			r = Combat.physical_attack(data, caster, target, o)
		elif op == "equip":
			r = Eq.equip(data, who, s["item"])
		elif op == "stats":
			r = Eq.combat_stats(data, who)
		elif op == "tick":
			St.tick(who, s["now"], s["dt"])
			r = {}
		elif op == "tickCurses":
			Eq.tick_curses(data, caster, s["dt"])
			r = { "vitality": caster["attributes"]["vitality"], "drained": caster["curseState"]["drained"] }
		elif op == "onDeath":
			r = { "pick": Eq.on_death(data, caster, s["now"], caster["rng"]), "blocked": caster.get("blockedSpells") }
		elif op == "canCraft":
			r = Cr.can_craft(data, caster, s["recipe"])
		elif op == "craft":
			r = Cr.craft(data, caster, s["recipe"])
		elif op == "use":
			r = Cr.use_item(data, caster, s["item"], s.get("now"))
		else:
			return "op desconhecida: " + str(op)
		var c = { "hp": caster["hp"], "mana": caster["mana"] }
		if op == "craft" or op == "use":
			c["inv"] = caster.get("inventory")
			c["copper"] = caster.get("copper")
			c["hyd"] = caster.get("hydration")
		out.append(_norm({
			"r": r,
			"snap": { "c": c, "t": { "hp": target["hp"], "st": _sorted_keys(target.get("statuses")), "au": _sorted_keys(target.get("auras")) },
				"a": _list_hp(allies), "as": _list_keys(allies, "statuses"),
				"cs": _sorted_keys(caster.get("statuses")),
				"cp": caster.get("pos"), "tp": target.get("pos"), "sm": caster.get("summons"),
				"n": _list_hp(nearby), "np": _list_pos(nearby), "nst": _list_keys(nearby, "statuses"), "nau": _list_keys(nearby, "auras") },
		}))
	return out

func _list_pos(arr):
	var o = []
	for x in arr:
		o.append(U.nz(x.get("pos"), 0))
	return o

# Ops tratadas por este runner (combate puro fica em outro runner).
func _supported(sc):
	var k = sc.get("kind")
	if k == "eco" or k == "surv":
		return true
	for s in sc["steps"]:
		var op = s["op"]
		if op == "cast" or op == "defeat" or op == "tickSummons":
			return false
		if op == "attack" and Combat == null:
			return false
	return true

func _init():
	var bundle = _parse(_read(BUNDLE))
	var golden = _parse(_read(GOLDEN))
	if bundle == null or golden == null:
		print("ERRO: nao foi possivel ler golden/bundle")
		quit(1)
		return
	data = Db.from_bundle(bundle)
	if _read(COMBAT) != "":
		Combat = load("res://godot/engine/combat.gd")
	var fails = 0
	var total = 0
	var skipped = 0
	for sc in golden["scenarios"]:
		if not _supported(sc):
			skipped += 1
			continue
		total += 1
		var errs = []
		var res
		if sc.get("kind") == "eco":
			res = _run_eco(sc)
		elif sc.get("kind") == "surv":
			res = _run_surv(sc)
		else:
			res = _run_combat(sc)
		if typeof(res) == TYPE_STRING:
			errs.append("erro: " + res)
		else:
			for i in range(sc["expected"].size()):
				_equal(res[i], _norm(sc["expected"][i]), str(sc["id"]) + "#" + str(i + 1), errs)
		if errs.size() > 0:
			fails += 1
			if fails <= 15:
				print("FALHA " + str(sc["id"]))
				for j in range(min(3, errs.size())):
					print("   " + errs[j])
	if fails == 0:
		print("OK %d cenários (%d de combate puro ignorados)" % [total, skipped])
		quit(0)
	else:
		print("Godot: %d cenários, %d falhas (%d ignorados)" % [total, fails, skipped])
		quit(1)
