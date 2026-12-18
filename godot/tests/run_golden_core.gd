# Reexecuta os cenários de combate/statuses/summons de defold/tests/golden.json (gerado por `node scripts/gen-golden.js`).
# Uso (raiz do repo): godot3 -s godot/tests/run_golden_core.gd   (Godot 4: godot --headless -s ...)
# Imprime "OK n cenários" ou as divergências; sai com código 1 em falha.
extends SceneTree

const Db = preload("../engine/db.gd")
const Combat = preload("../engine/combat.gd")
const St = preload("../engine/statuses.gd")
const Eq = preload("../engine/equipment.gd")
const Cr = preload("../engine/crafting.gd")
const Sm = preload("../engine/summons.gd")

const GOLDEN = "defold/tests/golden.json"
const BUNDLE = "defold/custom/aethelgard-db.json"

func _major():
	return int(Engine.get_version_info()["major"])

func _read(path):
	if _major() >= 4:
		var ex = Expression.new()
		ex.parse("FileAccess.get_file_as_text(p)", ["p"])
		return ex.execute([path], null, false)
	var f = ClassDB.instance("_File")
	if f.call("open", path, 1) != OK:
		return null
	var s = f.call("get_as_text")
	f.call("close")
	return s

# Isolado: JSON.parse(...).result no Godot 3; JSON.parse_string no Godot 4 (chamadas dinâmicas p/ compilar nos dois).
func _parse(text):
	if _major() >= 4:
		var ex = Expression.new()
		ex.parse("JSON.parse_string(t)", ["t"])
		return ex.execute([text], null, false)
	var j = JSON
	return j.call("parse", text).result

func _is_num(v):
	return typeof(v) == TYPE_INT or typeof(v) == typeof(1.0)

func _clone(v):
	if typeof(v) == TYPE_DICTIONARY or typeof(v) == TYPE_ARRAY:
		return v.duplicate(true)
	return v

func _sorted_keys(d):
	var ks = []
	if d != null:
		for k in d.keys():
			ks.append(k)
	ks.sort()
	return ks

# Normaliza o resultado para o formato do golden (sem null, reaction -> id, healed -> quantidades, sem chave "target").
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
		if key == "healed":
			var a = []
			for h in v:
				a.append(h["amount"])
			return a
		var arr = []
		for x in v:
			arr.append(_norm(x, null))
		return arr
	return v

func _equal(a, b, path, errs):
	if a == null and b == null:
		return
	if _is_num(a) and _is_num(b):
		if abs(a - b) > 1e-6:
			errs.append("%s: godot=%s esperado=%s" % [path, str(a), str(b)])
		return
	var ta = typeof(a)
	var tb = typeof(b)
	var ca = ta == TYPE_DICTIONARY or ta == TYPE_ARRAY
	var cb = tb == TYPE_DICTIONARY or tb == TYPE_ARRAY
	if ca and cb and ta != tb:
		if a.size() == 0 and b.size() == 0:
			return
	if ta != tb:
		errs.append("%s: tipo godot=%s esperado=%s (%s vs %s)" % [path, str(ta), str(tb), str(a), str(b)])
		return
	if ta == TYPE_DICTIONARY:
		var seen = {}
		for k in a.keys():
			seen[k] = true
			_equal(a[k], b.get(k), path + "." + str(k), errs)
		for k in b.keys():
			if not seen.has(k):
				_equal(null, b[k], path + "." + str(k), errs)
		return
	if ta == TYPE_ARRAY:
		if a.size() != b.size():
			errs.append("%s: tamanho godot=%d esperado=%d" % [path, a.size(), b.size()])
			return
		for i in range(a.size()):
			_equal(a[i], b[i], path + "[" + str(i) + "]", errs)
		return
	if a != b:
		errs.append("%s: godot=%s esperado=%s" % [path, str(a), str(b)])

func _fix_statuses(e):
	var sts = e.get("statuses")
	if sts == null:
		return
	for k in sts.keys():
		var s = sts[k]
		s["expires"] = s.get("until")
		s.erase("until")

func _run_scenario(data, sc):
	var caster = _clone(sc["caster"])
	caster["rng"] = {"seq": sc["rng"], "i": 0}
	var tgt = sc["target"]
	var target = Combat.spawn_monster(data, tgt["monster"])
	if tgt.get("equipment") != null:
		target["equipment"] = _clone(tgt["equipment"])
	if tgt.get("carapaceBroken") != null and tgt["carapaceBroken"]:
		target["state"]["carapaceBroken"] = true
	if tgt.get("hp") != null:
		target["hp"] = tgt["hp"]
	if tgt.get("pos") != null:
		target["pos"] = _clone(tgt["pos"])
	if tgt.get("facing") != null:
		target["facing"] = _clone(tgt["facing"])
	var allies = _clone(sc.get("allies", []))
	var nearby = _clone(sc.get("nearby", []))
	_fix_statuses(caster)
	for a in allies:
		_fix_statuses(a)
	var out = []
	for s in sc["steps"]:
		var op = s["op"]
		var who = caster
		if op in ["equip", "stats", "tick"] and s.get("who") == "target":
			who = target
		var r = null
		if op == "cast":
			var o = _clone(s.get("opts", {}))
			o["allies"] = allies
			o["nearby"] = nearby
			r = Combat.cast_spell(data, caster, data["maps"]["spells"][s["spell"]], target, s["now"], o)
		elif op == "defeat":
			Sm.record_defeat(caster, s["monster"])
			r = {}
		elif op == "tickSummons":
			r = Sm.tick_summons(data, caster, target, s["now"], Combat)
		elif op == "attack":
			var o2 = _clone(s.get("opts", {}))
			o2["allies"] = allies
			o2["nearby"] = nearby
			r = Combat.physical_attack(data, caster, target, o2)
		elif op == "equip":
			r = Eq.equip(data, who, s["item"])
		elif op == "stats":
			r = Eq.combat_stats(data, who)
		elif op == "tick":
			St.tick(who, s["now"], s.get("dt"))
			r = {}
		elif op == "tickCurses":
			Eq.tick_curses(data, caster, s["dt"])
			r = {"vitality": caster["attributes"]["vitality"], "drained": caster["curseState"]["drained"]}
		elif op == "onDeath":
			r = {"pick": Eq.on_death(data, caster, s["now"], caster["rng"]), "blocked": caster.get("blockedSpells")}
		elif op == "canCraft":
			r = Cr.can_craft(data, caster, s["recipe"])
		elif op == "craft":
			r = Cr.craft(data, caster, s["recipe"])
		elif op == "use":
			r = Cr.use_item(data, caster, s["item"], s["now"])
		else:
			push_error("op desconhecida: " + str(op))
		var c = {"hp": caster["hp"], "mana": caster["mana"]}
		if op == "craft" or op == "use":
			c["inv"] = caster.get("inventory")
			c["copper"] = caster.get("copper")
			c["hyd"] = caster.get("hydration")
		var a_hp = []
		var a_st = []
		for x in allies:
			a_hp.append(x["hp"])
			a_st.append(_sorted_keys(x.get("statuses")))
		var n_hp = []
		var n_pos = []
		var n_st = []
		var n_au = []
		for x in nearby:
			n_hp.append(x["hp"])
			var p = x.get("pos")
			if p == null:
				p = 0
			n_pos.append(p)
			n_st.append(_sorted_keys(x.get("statuses")))
			n_au.append(_sorted_keys(x.get("auras")))
		out.append(_norm({
			"r": r,
			"snap": {"c": c, "t": {"hp": target["hp"], "st": _sorted_keys(target.get("statuses")), "au": _sorted_keys(target.get("auras"))}, "a": a_hp,
				"as": a_st, "cs": _sorted_keys(caster.get("statuses")), "cp": caster.get("pos"), "tp": target.get("pos"), "sm": caster.get("summons"),
				"n": n_hp, "np": n_pos, "nst": n_st, "nau": n_au},
		}))
	return out

func _init():
	var gtxt = _read(GOLDEN)
	var btxt = _read(BUNDLE)
	if gtxt == null or btxt == null:
		print("ERRO: não foi possível ler golden/bundle (rode na raiz do repo)")
		quit(1)
		return
	var golden = _parse(gtxt)
	var data = Db.from_bundle(_parse(btxt))
	var fails = 0
	var total = 0
	for sc in golden["scenarios"]:
		var kind = sc.get("kind", "combat")
		if kind == "eco" or kind == "surv":
			continue
		total += 1
		var res = _run_scenario(data, sc)
		var errs = []
		var expd = sc["expected"]
		for i in range(expd.size()):
			_equal(res[i] if i < res.size() else null, expd[i], str(sc["id"]) + "#" + str(i + 1), errs)
		if errs.size() > 0:
			fails += 1
			if fails <= 15:
				print("FALHA " + str(sc["id"]))
				for i in range(min(3, errs.size())):
					print("   " + errs[i])
	if fails == 0:
		print("OK %d cenários" % total)
		quit(0)
	else:
		print("%d cenários, %d falhas" % [total, fails])
		quit(1)
