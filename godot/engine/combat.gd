# Protótipo de combate (lógica pura). Porta de defold/aethelgard/combat.lua (fonte: src/combat.js); fórmulas e valores vêm do banco.
# bruto = base * maestria * elemento * reação * (crit ? 1.5 : 1); final = elem == 0 ? 0 : max(1, round(bruto - defesa * 0.5))
#
# CONVENÇÕES
# - RNG: não há Callable portátil entre Godot 3 e 4. Um "rng" é um Dictionary {"seq": [floats], "i": 0}
#   (consome seq[i % tamanho] e incrementa i) ou null (usa randf()). Sempre consumir via combat.rng_next(rng).
#   Entidades guardam o rng em entity["rng"]; opts["rng"] tem prioridade em physical_attack.
# - Entidades/opts/resultados são Dictionary; campos opcionais são lidos com .get() (chave ausente == null).
# - Cuidado: em GDScript 0 / {} / [] são falsy (Lua: truthy); por isso as checagens usam "!= null".
# - Equipamento: `equipment` != null (mesmo {}) liga o caminho de equipment.gd.
# - Nomes: camelCase do Lua -> snake_case (castSpell -> cast_spell). Chaves de dados/resultados mantêm o nome do Lua.
const U = preload("util.gd")
const St = preload("statuses.gd")
const Eq = preload("equipment.gd")
const Pos = preload("position.gd")
const Sm = preload("summons.gd")

const DEFAULT_SCALE = {"weak": 1.5, "neutral": 1.0, "resist": 0.5, "immune": 0.0}

static func rng_next(rng):
	if rng == null:
		return randf()
	var seq = rng["seq"]
	var v = seq[int(rng["i"]) % seq.size()]
	rng["i"] = rng["i"] + 1
	return v

static func _t(v):
	if v == null:
		return false
	if typeof(v) == TYPE_BOOL:
		return v
	return true

static func cfg(data):
	var e = data["raw"]["elements"]
	var c = U.nz(e.get("combat"), {})
	return {
		"reactionWindowSeconds": U.nz(e.get("reaction_window_seconds"), 5),
		"critChance": U.nz(c.get("crit_chance"), 0.10),
		"critMultiplier": U.nz(c.get("crit_multiplier"), 1.5),
		"defenseFactor": U.nz(c.get("defense_factor"), 0.5),
		"minDamage": U.nz(c.get("min_damage"), 1),
	}

static func _base_element_multiplier(attack_element, target, scale):
	var zones = target.get("weak_zones")
	if zones != null and zones.get("exposed_nature") != null and zones["exposed_nature"].get(attack_element) != null:
		var exposed = zones["exposed_nature"][attack_element]
		var shell = U.nz(U.nz(zones.get("earth_carapace"), {}).get(attack_element), scale["neutral"])
		var st = target.get("state")
		if st != null and _t(st.get("carapaceBroken")):
			return exposed
		return (exposed + shell) / 2.0
	var e = U.nz(target.get("elements"), {})
	if U.contains(e.get("immune_to"), attack_element):
		return scale["immune"]
	var weak = U.contains(e.get("weak_to"), attack_element)
	var resist = U.contains(e.get("resistant_to"), attack_element)
	if weak and resist:
		return scale["neutral"]
	if weak:
		return scale["weak"]
	if resist:
		return scale["resist"]
	return scale["neutral"]

static func element_multiplier(attack_element, target, scale = null, data = null):
	if scale == null:
		scale = DEFAULT_SCALE
	var m = _base_element_multiplier(attack_element, target, scale)
	var res
	if data != null and target.get("equipment") != null:
		res = Eq.combat_stats(data, target).get("resistances")
	else:
		res = target.get("resistances")
	if res == null:
		res = {}
	return m * (1 - min(1, U.nz(res.get(attack_element), 0)))

static func matrix_multiplier(elements_data, attack_element, defend_element):
	var row = U.nz(U.nz(elements_data.get("matrix"), {}).get(attack_element), {})
	return U.nz(row.get(defend_element), elements_data["multiplier_scale"]["neutral"])

static func _mastery_grade(data, grade):
	for g in data["raw"]["spells"]["mastery_grades"]:
		if g["grade"] == grade:
			return g
	push_error("Grau de maestria inválido: " + str(grade))
	return {}

static func spell_cost(data, spell, mastery_level = null):
	var g = _mastery_grade(data, U.nz(mastery_level, 1))
	if spell.get("cost_type") == "hp_percent":
		return {"type": "hp_percent", "amount": spell["cost"]}
	return {"type": "mana", "amount": ceil(spell["cost"] * (1 - g["mana_cost_reduction"]))}

static func spell_cooldown(data, spell, mastery_level = null):
	return spell["cooldown_seconds"] * (1 - _mastery_grade(data, U.nz(mastery_level, 1))["cooldown_reduction"])

static func find_reaction(data, target, element, now):
	var window = cfg(data)["reactionWindowSeconds"]
	var auras = U.nz(target.get("auras"), {})
	for reaction in data["raw"]["elements"]["reactions"]:
		var a = reaction["elements"][0]
		var b = reaction["elements"][1]
		var other = null
		if element == a:
			other = b
		elif element == b:
			other = a
		if other != null and auras.get(other) != null and now - auras[other] <= window:
			return {"reaction": reaction, "consumed": other}
	return null

static func apply_element(data, target, element, now):
	if target.get("auras") == null:
		target["auras"] = {}
	var hit = find_reaction(data, target, element, now)
	if hit != null:
		target["auras"].erase(hit["consumed"])
		return hit["reaction"]
	target["auras"][element] = now
	return null

# a: base, masteryMult, elemMult, reactionMult, defense, rng, forceCrit
static func compute_damage(data, a):
	var c = cfg(data)
	var elem_mult = U.nz(a.get("elemMult"), 1)
	if elem_mult == 0:
		return {"damage": 0, "isCrit": false}
	var is_crit
	if a.get("forceCrit") != null:
		is_crit = a["forceCrit"]
	else:
		is_crit = rng_next(a.get("rng")) < c["critChance"]
	var crit_m = 1
	if is_crit:
		crit_m = c["critMultiplier"]
	var raw = a["base"] * U.nz(a.get("masteryMult"), 1) * elem_mult * U.nz(a.get("reactionMult"), 1) * crit_m
	return {"damage": max(c["minDamage"], U.round_js(raw - U.nz(a.get("defense"), 0) * c["defenseFactor"])), "isCrit": is_crit}

static func reaction_multiplier(reaction, target):
	if reaction == null:
		return 1
	var m = reaction["damage_multiplier"]
	var b = reaction.get("bonus_vs_tags")
	if b != null:
		var tags = target.get("tags")
		if tags != null:
			for t in tags:
				if U.contains(b.get("tags"), t):
					m = m * b["damage_multiplier"]
					break
	return m

static func take_shatter(target, now):
	var f = St.get_status(target, "frozen", now)
	if f != null and _t(f.get("shatterAvailable")):
		f["shatterAvailable"] = false
		return 1 + f["shatterBonus"]
	return 1

static func _target_defense(data, target):
	if target.get("equipment") != null:
		return Eq.combat_stats(data, target)["defense"]
	return target["stats"]["defense"]

static func _miss(extra):
	var r = {"damage": 0, "isCrit": false, "effects": []}
	for k in extra.keys():
		r[k] = extra[k]
	return r

# opts: element, now, rng, damageType, allies, nearby, ranged, environment, distance
static func physical_attack(data, attacker, target, opts = null):
	if opts == null:
		opts = {}
	var now = U.nz(opts.get("now"), 0)
	var allies = U.nz(opts.get("allies"), [])
	var nearby = U.nz(opts.get("nearby"), [])
	var element_given = opts.get("element") != null
	var element = U.nz(opts.get("element"), "ELEM_PHYSICAL")
	var ranged = _t(opts.get("ranged"))
	var att_eq = attacker.get("equipment") != null
	if ranged and not St.can_hit_at_range(attacker, now):
		return _miss({"missed": true, "reason": "cegado"})
	if ranged and not St.can_hit_at_range(target, now):
		return _miss({"missed": true, "reason": "alvo_cego"})
	if opts.get("distance") != null and att_eq and opts["distance"] > Eq.attack_range(data, attacker):
		return _miss({"outOfRange": true})
	var prof
	if att_eq:
		var po = {"environment": U.nz(opts.get("environment"), "open")}
		if element_given:
			po["element"] = element
		prof = Eq.attack_profile(data, attacker, target, po)
	else:
		prof = {"element": element, "damageMult": 1, "ignoreDefensePercent": 0}
	if _t(prof.get("blocked")):
		return _miss({"blocked": prof["blocked"]})
	element = prof["element"]
	var att
	if att_eq:
		att = Eq.combat_stats(data, attacker)
	else:
		att = attacker["stats"]
	var tdef = _target_defense(data, target) * (1 - prof["ignoreDefensePercent"]) * St.armor_shred_multiplier(target, now)
	var mult = element_multiplier(element, target, data["raw"]["elements"]["multiplier_scale"], data)
	var reaction = null
	if element != "ELEM_PHYSICAL":
		reaction = apply_element(data, target, element, now)
	var dtype = opts.get("damageType")
	if dtype == null:
		dtype = prof.get("damageType")
	var shatter = 1
	if dtype == "blunt" or element == "ELEM_EARTH":
		shatter = take_shatter(target, now)
	var sc = data["raw"]["elements"]["multiplier_scale"]
	var type_mult = 1
	if dtype != null and U.contains(target.get("weak_to_damage_types"), dtype):
		type_mult = sc["weak"]
	elif dtype != null and U.contains(target.get("resistant_to_damage_types"), dtype):
		type_mult = sc["resist"]
	var bonus = 1
	if att_eq:
		bonus = Eq.damage_bonus_for(data, attacker, element)
	var rngf = opts.get("rng")
	if rngf == null:
		rngf = attacker.get("rng")
	var r = compute_damage(data, {
		"base": att["attack"], "elemMult": mult,
		"reactionMult": reaction_multiplier(reaction, target) * shatter * type_mult * prof["damageMult"] * bonus,
		"defense": tdef, "rng": rngf,
	})
	target["hp"] = target["hp"] - r["damage"]
	var effects = St.apply_reaction_effects(reaction, {"caster": attacker, "target": target, "now": now, "damage": r["damage"], "allies": allies, "nearby": nearby})
	var propagated = propagate_reaction(data, reaction, target, nearby, {"caster": attacker, "now": now, "damage": r["damage"]})
	var bleeding = false
	if U.nz(prof.get("bleedChance"), 0) > 0 and r["damage"] > 0 and rng_next(rngf) < prof["bleedChance"]:
		var b = data["raw"]["elements"]["combat"]["bleed"]
		St.add_status(target, "bleeding", {"expires": now + b["duration_seconds"], "debuff": true, "dotPerSec": max(1, U.round_js(r["damage"] * b["dps_percent_of_hit"]))})
		bleeding = true
	if r["damage"] > 0:
		St.break_stealth(attacker)
	return {"damage": r["damage"], "isCrit": r["isCrit"], "elementMultiplier": mult, "reaction": reaction, "effects": effects, "bleeding": bleeding, "propagated": propagated}

static func _cast_heal(data, caster, spell, g, allies, cost, cs):
	var amount = U.round_js((cs["magic"] + spell["base_power"]) * g["damage_multiplier"])
	var cleanse = false
	var cleanse_poison = false
	for e in U.nz(spell.get("effects"), []):
		if e.get("type") == "cleanse" and e.get("target") == "curse":
			cleanse = true
		if e.get("type") == "cleanse" and e.get("target") == "poison":
			cleanse_poison = true
	var healed = []
	var group = [caster]
	for a in allies:
		group.append(a)
	for a in group:
		var before = a["hp"]
		a["hp"] = min(a["stats"]["hp"], a["hp"] + amount)
		var sts = a.get("statuses")
		if cleanse and sts != null:
			for k in sts.keys():
				if _t(sts[k].get("curse")):
					sts.erase(k)
		if cleanse_poison and sts != null:
			for k in sts.keys():
				if _t(sts[k].get("poison")) or k == "poison":
					sts.erase(k)
		healed.append({"target": a, "amount": a["hp"] - before})
	return {"ok": true, "cost": cost, "damage": 0, "healed": healed, "effects": [], "cooldownUntil": caster["cooldowns"].get(spell["id"])}

static func _has_effect_type(spell, types):
	for e in U.nz(spell.get("effects"), []):
		if types.has(e.get("type")):
			return true
	return false

static func _is_damage_effect(e):
	var t = e.get("type")
	return U.starts_with(str(t), "damage") or t == "dot" or t == "chain"

# caster: { stats = {magic, hp}, hp, mana, mastery = {ELEM_X = grau}, cooldowns = {} }
static func cast_spell(data, caster, spell, target, now = null, opts = null):
	if now == null:
		now = 0
	if opts == null:
		opts = {}
	var allies = U.nz(opts.get("allies"), [])
	var nearby = U.nz(opts.get("nearby"), [])
	var level = 1
	if caster.get("mastery") != null:
		level = U.nz(caster["mastery"].get(spell["school"]), 1)
	if level < spell["grade"]:
		return {"ok": false, "reason": "dominio_insuficiente"}
	var cd = U.nz(caster.get("cooldowns"), {}).get(spell["id"])
	if cd != null and cd > now:
		return {"ok": false, "reason": "em_recarga"}
	var blk = U.nz(caster.get("blockedSpells"), {}).get(spell["id"])
	if blk != null and blk > now:
		return {"ok": false, "reason": "magia_bloqueada"}
	var cs
	if caster.get("equipment") != null:
		cs = Eq.combat_stats(data, caster)
	else:
		cs = caster["stats"]
	var is_heal = _has_effect_type(spell, ["heal_allies"])
	if caster.get("equipment") != null and _t(cs.get("blessingsBlocked")) and spell["school"] == "ELEM_LIGHT" \
			and _has_effect_type(spell, ["heal_allies", "cleanse"]):
		return {"ok": false, "reason": "bencao_bloqueada"}
	var summon_eff = null
	for e in U.nz(spell.get("effects"), []):
		if e.get("type") == "summon":
			summon_eff = e
			break
	if summon_eff != null and not Sm.can_summon(data, caster, summon_eff):
		return {"ok": false, "reason": "sem_criatura_derrotada"}
	var cost = spell_cost(data, spell, level)
	var mcr = cs.get("manaCostReduction")
	if cost["type"] == "mana" and mcr != null and mcr != 0:
		cost["amount"] = ceil(U.round_js(cost["amount"] * (1 - mcr) * 1e6) / 1e6)
	if cost["type"] == "mana":
		if caster["mana"] < cost["amount"]:
			return {"ok": false, "reason": "mana_insuficiente"}
	elif caster["hp"] <= ceil(caster["stats"]["hp"] * cost["amount"]):
		return {"ok": false, "reason": "hp_insuficiente"}
	if cost["type"] == "mana":
		caster["mana"] = caster["mana"] - cost["amount"]
	else:
		caster["hp"] = caster["hp"] - ceil(caster["stats"]["hp"] * cost["amount"])
	if caster.get("cooldowns") == null:
		caster["cooldowns"] = {}
	caster["cooldowns"][spell["id"]] = now + spell_cooldown(data, spell, level)

	var g = _mastery_grade(data, level)
	if is_heal:
		return _cast_heal(data, caster, spell, g, allies, cost, cs)
	var scale = data["raw"]["elements"]["multiplier_scale"]
	var mult = element_multiplier(spell["school"], target, scale, data)
	var deals_damage = false
	if spell.get("base_power") != null:
		deals_damage = spell["base_power"] > 0 and not is_heal
	else:
		for e in U.nz(spell.get("effects"), []):
			if _is_damage_effect(e):
				deals_damage = true
				break
	var spell_bonus = 1
	var win = cfg(data)["reactionWindowSeconds"]
	for e in U.nz(spell.get("effects"), []):
		var ba = e.get("bonus_vs_aura")
		var tau = target.get("auras")
		if _t(ba) and e.get("bonus_value") != null and tau != null and tau.get(ba) != null and now - tau[ba] <= win:
			spell_bonus = spell_bonus * (1 + e["bonus_value"])
		if e.get("type") == "bonus_vs_tags":
			var tags = target.get("tags")
			if tags != null:
				for t in tags:
					if U.contains(U.nz(e.get("tags"), []), t):
						spell_bonus = spell_bonus * (1 + U.nz(e.get("value"), 0))
						break
	var reaction = apply_element(data, target, spell["school"], now)
	var damage = 0
	var is_crit = false
	var hp_before = target["hp"]
	if deals_damage:
		var shatter = 1
		if spell["school"] == "ELEM_EARTH":
			shatter = take_shatter(target, now)
		var defense = _target_defense(data, target) * St.magic_defense_multiplier(target, now) * St.armor_shred_multiplier(target, now)
		var bonus = 1
		if caster.get("equipment") != null:
			bonus = Eq.damage_bonus_for(data, caster, spell["school"])
		var r = compute_damage(data, {
			"base": cs["magic"] + U.nz(spell.get("base_power"), 0), "masteryMult": g["damage_multiplier"], "elemMult": mult,
			"reactionMult": reaction_multiplier(reaction, target) * shatter * spell_bonus * bonus, "defense": defense, "rng": caster.get("rng"),
		})
		damage = r["damage"]
		is_crit = r["isCrit"]
		target["hp"] = target["hp"] - damage
	var dealt = min(damage, max(0, hp_before))
	for e in U.nz(spell.get("effects"), []):
		if e.get("type") == "dot" and e.get("duration") != null and e.get("dps_percent_of_hit") != null and damage > 0:
			St.add_status(target, "dot_" + str(U.nz(e.get("damage_type"), "generic")), {"expires": now + e["duration"], "debuff": true, "dotPerSec": max(1, U.round_js(damage * e["dps_percent_of_hit"]))})
			break
	var lifesteal = null
	for e in U.nz(spell.get("effects"), []):
		if e.get("type") == "lifesteal" and damage > 0:
			var before = caster["hp"]
			caster["hp"] = min(caster["stats"]["hp"], caster["hp"] + U.round_js(dealt * U.nz(e.get("value"), 0)))
			lifesteal = caster["hp"] - before
			break
	# Dano em área: inimigos próximos com posição dentro do raio em torno do alvo (só multiplicador elemental, sem reações).
	var aoe = []
	var aoe_eff = null
	for e in U.nz(spell.get("effects"), []):
		if e.get("type") == "damage_aoe" and e.get("radius") != null and e["radius"] != 0:
			aoe_eff = e
			break
	if aoe_eff != null and deals_damage and Pos.has(target):
		for o in nearby:
			if not (o == target or o.get("stats") == null or o["hp"] <= 0 or not Pos.in_radius(target["pos"], o, aoe_eff["radius"])):
				var om = element_multiplier(spell["school"], o, scale, data)
				var odef
				if o.get("equipment") != null:
					odef = Eq.combat_stats(data, o)["defense"]
				else:
					odef = o["stats"]["defense"]
				var od = compute_damage(data, {"base": cs["magic"] + U.nz(spell.get("base_power"), 0), "masteryMult": g["damage_multiplier"], "elemMult": om,
					"defense": odef, "rng": caster.get("rng")})
				o["hp"] = o["hp"] - od["damage"]
				aoe.append({"target": o.get("id"), "damage": od["damage"]})
	# Posição: teletransportes e invocações.
	var teleport = null
	var summoned = null
	for e in U.nz(spell.get("effects"), []):
		var et = e.get("type")
		if et == "teleport" and e.get("position") == "behind_target":
			teleport = Pos.teleport_behind(caster, target, e.get("behind_distance"))
		if et == "teleport_or_range_boost":
			var dest = opts.get("destination")
			if dest == null and Pos.has(caster) and Pos.has(target):
				dest = Pos.retreat_point(caster, target["pos"], e.get("default_retreat"))
			if dest != null:
				teleport = Pos.blink(caster, dest, e.get("max_distance"))
			else:
				teleport = {"ok": false, "reason": "sem_posicao"}
		if et == "status" and e.get("status") == "stealth":
			var dur = e.get("duration")
			if dur == null or dur == 0:
				dur = 3
			St.add_status(caster, "stealth", {"expires": now + dur})
		if et == "summon":
			summoned = Sm.summon(data, caster, spell, e, now, cs["magic"])
	if damage > 0 or aoe.size() > 0:
		St.break_stealth(caster)
	var effects = St.apply_reaction_effects(reaction, {"caster": caster, "target": target, "now": now, "damage": damage, "allies": allies, "nearby": nearby})
	var propagated = propagate_reaction(data, reaction, target, nearby, {"caster": caster, "now": now, "damage": damage})
	return {"ok": true, "propagated": propagated, "cost": cost, "damage": damage, "isCrit": is_crit, "elementMultiplier": mult, "reaction": reaction, "effects": effects, "lifesteal": lifesteal, "aoe": aoe, "teleport": teleport, "summoned": summoned, "cooldownUntil": caster["cooldowns"].get(spell["id"])}

# Propagação de reação de área (paridade com src/combat.js).
static func propagate_reaction(data, reaction, origin, entities, opts = null):
	if opts == null:
		opts = {}
	var now = U.nz(opts.get("now"), 0)
	var damage = U.nz(opts.get("damage"), 0)
	var out = []
	if reaction == null or origin == null or origin.get("pos") == null:
		return out
	var sp = U.nz(U.nz(data["raw"]["elements"].get("combat"), {}).get("reaction_spread"), {})
	var radius = U.nz(reaction.get("radius_m"), 0)
	if not (radius > 0):
		return out
	var ratio = U.nz(sp.get("damage_ratio"), 0.5)
	var pull_dist = U.nz(sp.get("pull_distance_m"), 2)
	if entities == null:
		return out
	for e in entities:
		if e != origin and e.get("pos") != null and e.get("stats") != null and e["hp"] > 0:
			var d = sqrt(pow(e["pos"]["x"] - origin["pos"]["x"], 2) + pow(e["pos"]["y"] - origin["pos"]["y"], 2))
			if d <= radius:
				var dmg = 0
				if damage > 0:
					dmg = max(1, U.round_js(damage * ratio))
				e["hp"] = e["hp"] - dmg
				var fx = []
				if reaction.get("effect") != "area_shock":
					for x in St.apply_reaction_effects(reaction, {"caster": opts.get("caster"), "target": e, "now": now, "damage": dmg, "allies": [], "nearby": []}):
						fx.append(x["type"])
				if reaction.get("effect") == "area_fire":
					if e.get("auras") == null:
						e["auras"] = {}
					e["auras"]["ELEM_FIRE"] = now
				var pulled = 0
				if reaction.get("effect") == "stellar_collapse" and d > 0:
					pulled = min(pull_dist, d)
					var k = pulled / d
					e["pos"] = {"x": e["pos"]["x"] + (origin["pos"]["x"] - e["pos"]["x"]) * k, "y": e["pos"]["y"] + (origin["pos"]["y"] - e["pos"]["y"]) * k}
				out.append({"target": e.get("id"), "damage": dmg, "pulled": pulled, "effects": fx})
	return out

static func spawn_monster(data, monster_id):
	var m = data["maps"]["monsters"].get(monster_id)
	if m == null:
		push_error("Monstro inexistente: " + str(monster_id))
		return null
	var o = U.shallow_copy(m)
	o["hp"] = m["stats"]["hp"]
	o["auras"] = {}
	o["state"] = {"carapaceBroken": false}
	return o
