# Efeitos de status das reações elementais. Porta de defold/aethelgard/statuses.lua (fonte: src/statuses.js).
# Tempo em segundos (now). O campo JS `until` vira `expires`. Entidades são Dictionary; campos opcionais via .get().
# Atenção: em GDScript 0 e {} são falsy (em Lua são truthy) -> usar comparações com null / U.truthy-equivalentes.
const U = preload("util.gd")

static func _t(v):
	if v == null:
		return false
	if typeof(v) == TYPE_BOOL:
		return v
	return true

static func add_status(entity, name, props):
	if entity.get("statuses") == null:
		entity["statuses"] = {}
	var s = U.shallow_copy(props)
	if s.get("debuff") == null:
		s["debuff"] = false
	entity["statuses"][name] = s
	return s

static func get_status(entity, name, now):
	var sts = entity.get("statuses")
	if sts == null:
		return null
	var s = sts.get(name)
	if s != null and s["expires"] > now:
		return s
	return null

static func cleanse_debuffs(entity):
	var n = 0
	var sts = entity.get("statuses")
	if sts == null:
		return 0
	for k in sts.keys():
		if _t(sts[k].get("debuff")):
			sts.erase(k)
			n += 1
	return n

static func is_stealthed(e, now):
	return get_status(e, "stealth", now) != null

static func break_stealth(e):
	var sts = e.get("statuses")
	if sts != null and sts.get("stealth") != null:
		sts.erase("stealth")
		return true
	return false

static func is_immobilized(e, now):
	return get_status(e, "frozen", now) != null

static func can_dodge(e, now):
	return not is_immobilized(e, now) and get_status(e, "mud_locked", now) == null

static func can_hit_at_range(e, now):
	return get_status(e, "blinded", now) == null

static func move_speed_multiplier(e, now):
	if is_immobilized(e, now):
		return 0
	var s = get_status(e, "slowed", now)
	if s != null:
		return 1 - s["slowPercent"]
	return 1

static func armor_shred_multiplier(e, now):
	var s = get_status(e, "armor_shred", now)
	if s != null:
		return 1 - s["armorShred"]
	return 1

static func magic_defense_multiplier(e, now):
	var s = get_status(e, "corrupted", now)
	if s != null:
		return 1 - s["magicDefenseReduction"]
	return 1

# Avança o tempo: regeneração, sangramento e remoção de status expirados.
static func tick(entity, now, dt = null):
	if dt == null:
		dt = 1
	var mx = null
	var stats = entity.get("stats")
	if stats != null:
		mx = stats.get("hp")
	if mx == null:
		mx = entity["hp"]
	var sts = entity.get("statuses")
	if sts == null:
		return
	for k in sts.keys():
		var s = sts[k]
		if s["expires"] <= now:
			sts.erase(k)
		else:
			if _t(s.get("regenPercentPerSec")):
				entity["hp"] = min(mx, entity["hp"] + U.round_js(mx * s["regenPercentPerSec"] * dt))
			if _t(s.get("regenFlatPerSec")):
				entity["hp"] = min(mx, entity["hp"] + U.round_js(s["regenFlatPerSec"] * dt))
			if _t(s.get("dotPerSec")):
				entity["hp"] = entity["hp"] - U.round_js(s["dotPerSec"] * dt)

# ctx: { caster, target, now, damage, allies = [], nearby = [] }
static func apply_reaction_effects(reaction, ctx):
	var out = []
	if reaction == null:
		return out
	var caster = ctx.get("caster")
	var target = ctx.get("target")
	var now = ctx["now"]
	var damage = U.nz(ctx.get("damage"), 0)
	var allies = U.nz(ctx.get("allies"), [])
	var nearby = U.nz(ctx.get("nearby"), [])
	var until_t = now + U.nz(reaction.get("duration_seconds"), 0)
	var eff = reaction.get("effect")
	if eff == "area_shock":
		# Vizinhos com posição só são atingidos dentro do raio; sem posição, comportamento antigo (todos).
		var hit = []
		var radius = U.nz(reaction.get("radius_m"), INF)
		for o in nearby:
			var op = o.get("pos")
			var tp = target.get("pos")
			if not (op != null and tp != null) or sqrt(pow(op["x"] - tp["x"], 2) + pow(op["y"] - tp["y"], 2)) <= radius:
				hit.append(o)
		add_status(target, "shocked", {"expires": until_t, "debuff": true})
		for t in hit:
			add_status(t, "shocked", {"expires": until_t, "debuff": true})
		out.append({"type": "area_shock", "radius_m": reaction.get("radius_m"), "targets": 1 + hit.size()})
	elif eff == "freeze":
		add_status(target, "frozen", {"expires": until_t, "debuff": true, "shatterAvailable": true, "shatterBonus": reaction.get("shatter_bonus")})
		out.append({"type": "freeze", "seconds": reaction.get("duration_seconds")})
	elif eff == "area_fire":
		out.append({"type": "area_fire", "knockback": _t(reaction.get("knockback"))})
	elif eff == "slow":
		add_status(target, "slowed", {"expires": until_t, "debuff": true, "slowPercent": reaction.get("slow_percent")})
		add_status(target, "mud_locked", {"expires": until_t, "debuff": true})
		out.append({"type": "slow", "slowPercent": reaction.get("slow_percent")})
	elif eff == "blind":
		add_status(target, "blinded", {"expires": until_t, "debuff": true})
		out.append({"type": "blind", "seconds": reaction.get("duration_seconds")})
	elif eff == "overgrowth":
		add_status(caster, "regen", {"expires": until_t, "regenPercentPerSec": reaction.get("ally_hp_regen_percent_per_sec")})
		for a in allies:
			add_status(a, "regen", {"expires": until_t, "regenPercentPerSec": reaction.get("ally_hp_regen_percent_per_sec")})
		out.append({"type": "overgrowth", "allies": allies.size() + 1})
	elif eff == "purify":
		var removed = cleanse_debuffs(caster)
		for a in allies:
			removed += cleanse_debuffs(a)
		out.append({"type": "purify", "removed": removed})
	elif eff == "corrupt":
		add_status(target, "corrupted", {"expires": until_t, "debuff": true, "magicDefenseReduction": reaction.get("magic_defense_reduction")})
		var leech = U.round_js(damage * U.nz(reaction.get("mana_leech_percent"), 0))
		var cap = INF
		var cs = caster.get("stats")
		if cs != null and cs.get("mana") != null:
			cap = cs["mana"]
		caster["mana"] = min(cap, U.nz(caster.get("mana"), 0) + leech)
		out.append({"type": "corrupt", "manaLeeched": leech})
	elif eff == "shatter_resonance":
		add_status(target, "armor_shred", {"expires": until_t, "debuff": true, "armorShred": reaction.get("armor_shred")})
		out.append({"type": "armor_shred", "percent": reaction.get("armor_shred")})
	elif eff == "stellar_collapse":
		out.append({"type": "pull"})
	elif eff == "dimension_drain":
		add_status(target, "silenced", {"expires": until_t, "debuff": true})
		var burned = 0
		var ts = target.get("stats")
		if target.get("mana") != null and ts != null and ts.get("mana") != null and ts["mana"] != 0:
			burned = min(target["mana"], U.round_js(ts["mana"] * U.nz(reaction.get("mana_burn_percent"), 0)))
			target["mana"] = target["mana"] - burned
		out.append({"type": "dimension_drain", "manaBurned": burned})
	elif eff == "nightmare":
		add_status(target, "blinded", {"expires": until_t, "debuff": true})
		out.append({"type": "fear_or_blind", "seconds": reaction.get("duration_seconds")})
	return out
