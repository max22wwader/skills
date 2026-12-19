# Equipamentos e relíquias: requisitos, atributos, resistências, bônus e maldições. Porta de defold/aethelgard/equipment.lua.
const U = preload("util.gd")

static func _is_relic(it):
	return it != null and U.starts_with(str(it.get("id")), "RELIC_")

static func _curse_of(it):
	if _is_relic(it):
		return it.get("curse")
	return null

static func _truthy(v):
	var t = typeof(v)
	if t == 0:
		return false
	if t == 1:
		return v
	if t == 2 or t == 3:
		return v != 0
	return true

static func item_of(data, id):
	var it = data["maps"]["items"].get(id)
	if it == null:
		it = data["maps"]["relics"].get(id)
	return it

static func can_equip(data, ch, id):
	var it = item_of(data, id)
	if it == null:
		return { "ok": false, "reason": "item_inexistente" }
	var req = U.nz(it.get("requirements"), {})
	if req.get("level") != null and U.nz(ch.get("level"), 1) < req["level"]:
		return { "ok": false, "reason": "nivel_insuficiente" }
	var attrs = U.nz(ch.get("attributes"), {})
	for a in U.sorted_keys(req.get("attributes")):
		if U.nz(attrs.get(a), 0) < req["attributes"][a]:
			return { "ok": false, "reason": "atributo_insuficiente:" + a }
	var rep = req.get("reputation")
	if rep != null and rep.get("deity_id") != null and U.nz(ch.get("deityReputation"), {}).get(rep["deity_id"]) != rep.get("state"):
		return { "ok": false, "reason": "reputacao_divina" }
	if rep != null and rep.get("faction_id") != null and U.nz(ch.get("factionReputation"), {}).get(rep["faction_id"]) != rep.get("state"):
		return { "ok": false, "reason": "reputacao_faccao" }
	return { "ok": true }

static func equip(data, ch, id):
	var chk = can_equip(data, ch, id)
	if not chk["ok"]:
		return chk
	var it = item_of(data, id)
	if it.get("slot") == null:
		return { "ok": false, "reason": "sem_slot" }
	if ch.get("equipment") == null:
		ch["equipment"] = {}
	ch["equipment"][it["slot"]] = id
	return { "ok": true, "slot": it["slot"] }

static func _equipped(data, ch):
	var out = []
	var eq = ch.get("equipment")
	for slot in U.sorted_keys(eq):
		var it = item_of(data, eq[slot])
		if it != null:
			out.append(it)
	return out

static func combat_stats(data, ch):
	var base = U.nz(ch.get("stats"), {})
	var out = {
		"hp": base.get("hp"), "mana": base.get("mana"), "attack": U.nz(base.get("attack"), 0), "defense": U.nz(base.get("defense"), 0),
		"magic": U.nz(base.get("magic"), 0), "speed": U.nz(base.get("speed"), 0),
		"speedMultiplier": 1, "resistances": {}, "manaCostReduction": 0, "staminaCostMultiplier": 1,
		"potionHealMultiplier": 1, "blessingsBlocked": false, "damageBonus": {}, "attributeBonuses": {},
	}
	var mana = []
	for it in _equipped(data, ch):
		var s = U.nz(it.get("stats"), {})
		out["attack"] = out["attack"] + U.nz(s.get("attack"), 0)
		out["defense"] = out["defense"] + U.nz(s.get("defense"), 0)
		out["magic"] = out["magic"] + U.nz(s.get("magic"), 0)
		if s.get("speed") != null:
			out["speed"] = out["speed"] + s["speed"]
		if s.get("speed_percent") != null:
			out["speedMultiplier"] = out["speedMultiplier"] * (1 + s["speed_percent"])
		var sp = U.nz(it.get("special"), {})
		if sp.get("speed_percent") != null:
			out["speedMultiplier"] = out["speedMultiplier"] * (1 + sp["speed_percent"])
		var res = {}
		var r1 = U.nz(it.get("resistances"), {})
		for k in r1.keys():
			res[k] = r1[k]
		var r2 = U.nz(sp.get("resistances"), {})
		for k2 in r2.keys():
			res[k2] = r2[k2]
		for e in res.keys():
			out["resistances"][e] = U.nz(out["resistances"].get(e), 0) + res[e]
		mana.append(max(U.nz(s.get("mana_cost_reduction"), 0), U.nz(sp.get("mana_cost_reduction"), 0)))
		var db = U.nz(sp.get("damage_bonus"), {})
		for e2 in db.keys():
			out["damageBonus"][e2] = U.nz(out["damageBonus"].get(e2), 0) + db[e2]
		for a in ["intelligence", "wisdom", "spirit"]:
			if s.get(a) != null:
				out["attributeBonuses"][a] = U.nz(out["attributeBonuses"].get(a), 0) + s[a]
		var c = _curse_of(it)
		if c != null:
			if c.get("speed_percent") != null:
				out["speedMultiplier"] = out["speedMultiplier"] * (1 + c["speed_percent"])
			if c.get("swim_dodge_stamina_multiplier") != null:
				out["staminaCostMultiplier"] = out["staminaCostMultiplier"] * c["swim_dodge_stamina_multiplier"]
			if c.get("potion_heal_percent") != null:
				out["potionHealMultiplier"] = out["potionHealMultiplier"] * (1 + c["potion_heal_percent"])
			if c.get("effect") == "block_light_blessings_and_potion_heal_penalty":
				out["blessingsBlocked"] = true
	var total = 0
	for v in mana:
		total += v
	out["manaCostReduction"] = total
	for k3 in out["resistances"].keys():
		out["resistances"][k3] = min(1, out["resistances"][k3])
	return out

static func _weapon(data, ch):
	var id = U.nz(ch.get("equipment"), {}).get("main_hand")
	if id != null:
		return item_of(data, id)
	return null

static func attack_profile(data, ch, target, opts = null):
	if opts == null:
		opts = {}
	var environment = U.nz(opts.get("environment"), "open")
	var element = opts.get("element")
	var w = _weapon(data, ch)
	var el = element
	if el == null:
		el = "ELEM_PHYSICAL"
	if element == null and w != null:
		var alt = U.nz(w.get("special"), {}).get("alternates_elements")
		if alt != null:
			ch["attackCount"] = U.nz(ch.get("attackCount"), 0) + 1
			el = alt[int(ch["attackCount"] - 1) % alt.size()]
		elif _is_relic(w) and w.get("elements") != null and w["elements"].size() > 0:
			el = w["elements"][0]
		elif w.get("element") != null:
			el = w["element"]
	var damage_mult = 1
	var ignore_def = 0
	var sp = {}
	if w != null:
		sp = U.nz(w.get("special"), {})
	var tstat = null
	var telem = null
	var ttags = null
	if target != null:
		tstat = target.get("statuses")
		telem = target.get("elements")
		ttags = target.get("tags")
	if sp.get("damage_bonus_vs_corrupted") != null and tstat != null and tstat.get("corrupted") != null:
		damage_mult = damage_mult * (1 + sp["damage_bonus_vs_corrupted"])
	var prim = null
	if telem != null:
		prim = telem.get("primary")
	var idp = U.nz(sp.get("ignore_defense_percent"), {})
	for e in idp.keys():
		if U.contains(prim, e):
			ignore_def = max(ignore_def, idp[e])
	if sp.get("damage_bonus_vs_dimensional") != null and U.contains(ttags, "dimensional"):
		damage_mult = damage_mult * (1 + sp["damage_bonus_vs_dimensional"])
	var vs = sp.get("damage_bonus_vs")
	if vs != null and target != null:
		var hit = false
		for s in U.nz(vs.get("statuses"), []):
			if tstat != null and tstat.get(s) != null:
				hit = true
		for e2 in U.nz(vs.get("elements"), []):
			if U.contains(prim, e2):
				hit = true
		if hit:
			damage_mult = damage_mult * (1 + vs["value"])
	var c = _curse_of(w)
	if c != null and c.get("effect") == "damage_penalty_in_caves_or_underwater":
		var h = ch.get("hydration")
		if h == null:
			h = 1
		if h <= c["requires_hydration_above"]:
			return { "blocked": "hidratacao_insuficiente", "element": el }
		if environment == "cave" or environment == "underwater":
			damage_mult = damage_mult * (1 + c["damage_percent"])
	var dtype = null
	if w != null:
		dtype = w.get("damage_type")
	return { "element": el, "damageMult": damage_mult, "ignoreDefensePercent": ignore_def, "bleedChance": U.nz(sp.get("bleed_bonus"), 0), "damageType": dtype }

static func attack_range(data, ch):
	var w = _weapon(data, ch)
	var cls = null
	if w != null:
		cls = w.get("weapon_class")
	var info = null
	if cls != null:
		info = U.nz(data["raw"]["items"].get("weapon_classes"), {}).get(cls)
	if info == null:
		info = { "range_m": 1.0 }
	var rb = 0
	if w != null:
		rb = U.nz(U.nz(w.get("special"), {}).get("range_bonus"), 0)
	return info["range_m"] * (1 + rb)

static func damage_bonus_for(data, ch, element):
	return 1 + U.nz(combat_stats(data, ch)["damageBonus"].get(element), 0)

static func tick_curses(data, ch, dt_seconds):
	if ch.get("curseState") == null:
		ch["curseState"] = { "drained": 0 }
	for it in _equipped(data, ch):
		var c = _curse_of(it)
		if c != null and c.get("effect") == "drain_max_vitality_per_hour":
			var factor = 1
			if _truthy(U.nz(ch.get("reforged"), {}).get(it["id"])):
				factor = 0.5
			var loss = (dt_seconds / 3600.0) * c["value"] * factor
			ch["curseState"]["drained"] = ch["curseState"]["drained"] + loss
			ch["attributes"]["vitality"] = max(0, U.nz(ch["attributes"].get("vitality"), 0) - loss)

# Próximo valor de rng em [0,1). rng pode ser { "seq": [...], "i": 0 } (determinístico) ou null (randf).
static func rng_next(rng):
	if rng == null:
		return randf()
	var seq = rng["seq"]
	var v = seq[int(rng["i"]) % seq.size()]
	rng["i"] = rng["i"] + 1
	return v

# Bloqueia 1 magia aleatória por 1 hora.
static func on_death(data, ch, now, rng = null):
	for it in _equipped(data, ch):
		var c = _curse_of(it)
		if c != null and c.get("effect") == "block_random_spell_on_death":
			var ids = data["spellIds"]
			var pick = ids[int(floor(rng_next(rng) * ids.size()))]
			if ch.get("blockedSpells") == null:
				ch["blockedSpells"] = {}
			ch["blockedSpells"][pick] = now + c["duration_seconds"]
			return pick
	return null
