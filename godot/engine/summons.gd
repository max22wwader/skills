# Invocações (Convocar Sombra, Legião do Abismo). Porta de defold/aethelgard/summons.lua (fonte: src/summons.js).
# owner.summons = [ {id, spellId, name, hp, maxHp, attack, element, attackInterval, expiresAt, nextActionAt, createdAt, source} ]
# Dependência circular com combat.gd (Godot não aceita preload cíclico): tick_summons recebe o módulo de combate
# em `C` (const C = preload("combat.gd")); se omitido, tenta load("res://engine/combat.gd") / res://godot/engine/combat.gd.
# RNG: o mesmo formato de combat.gd (Dictionary {seq:[...], i:0} ou null = aleatório); lido de owner["rng"].
const U = preload("util.gd")
const Eq = preload("equipment.gd")

const DEFAULTS = {"attackInterval": 2, "statPercent": 0.4, "hpPercentOfCaster": 0.25, "attackPercentOfMagic": 0.5, "maxActive": 1, "count": 1}

# a || b do JS (0, null e false caem no padrão).
static func _orv(a, b):
	if a == null:
		return b
	if typeof(a) == TYPE_BOOL:
		if a:
			return a
		return b
	if (typeof(a) == TYPE_INT or typeof(a) == typeof(1.0)) and a == 0:
		return b
	return a

static func _alive(list, now):
	var o = []
	if list == null:
		return o
	for s in list:
		if s["hp"] > 0 and s["expiresAt"] > now:
			o.append(s)
	return o

static func _hp_pos(list):
	var o = []
	if list == null:
		return o
	for s in list:
		if s["hp"] > 0:
			o.append(s)
	return o

static func active(owner, now):
	return _alive(owner.get("summons"), now)

static func record_defeat(owner, monster_id):
	var d = []
	var old = owner.get("defeated")
	if old != null:
		for x in old:
			d.append(x)
	d.append(monster_id)
	while d.size() > 5:
		d.pop_front()
	owner["defeated"] = d

static func last_defeated(data, owner):
	var list = owner.get("defeated")
	if list == null or list.size() == 0:
		return null
	var id = list[list.size() - 1]
	if id != null:
		return data["maps"]["monsters"].get(id)
	return null

static func can_summon(data, owner, effect):
	return effect.get("source") != "defeated_creature" or last_defeated(data, owner) != null

static func _count_of(caster, spell_id):
	var n = 0
	for s in caster["summons"]:
		if s["spellId"] == spell_id:
			n += 1
	return n

static func summon(data, caster, spell, effect, now, magic):
	var duration = _orv(effect.get("duration"), 30)
	var count = _orv(effect.get("count"), DEFAULTS["count"])
	var interval = _orv(effect.get("attack_interval"), DEFAULTS["attackInterval"])
	var created = []
	caster["summons"] = _alive(caster.get("summons"), now)
	for _i in range(int(count)):
		var name
		var hp
		var attack
		var element
		if effect.get("source") == "defeated_creature":
			var m = last_defeated(data, caster)
			var pct = _orv(effect.get("stat_percent"), DEFAULTS["statPercent"])
			name = "Sombra de " + str(m["name"])
			hp = max(1, U.round_js(m["stats"]["hp"] * pct))
			attack = max(1, U.round_js(max(U.nz(m["stats"].get("attack"), 0), U.nz(m["stats"].get("magic"), 0)) * pct))
			element = "ELEM_PHYSICAL"
			var el = m.get("elements")
			if el != null and el.get("primary") != null and el["primary"].size() > 0 and el["primary"][0] != null:
				element = el["primary"][0]
		else:
			name = "Sombra do Abismo"
			hp = max(1, U.round_js(caster["stats"]["hp"] * _orv(effect.get("hp_percent_of_caster"), DEFAULTS["hpPercentOfCaster"])))
			attack = max(1, U.round_js(magic * _orv(effect.get("attack_percent_of_magic"), DEFAULTS["attackPercentOfMagic"])))
			element = _orv(effect.get("element"), spell.get("school"))
		caster["summonSeq"] = int(U.nz(caster.get("summonSeq"), 0)) + 1
		var s = {"id": str(spell["id"]) + "#" + str(caster["summonSeq"]), "spellId": spell["id"], "name": name, "hp": hp, "maxHp": hp, "attack": attack,
			"element": element, "attackInterval": interval, "expiresAt": now + duration, "nextActionAt": now + interval,
			"createdAt": caster["summonSeq"], "source": effect.get("source")}
		caster["summons"].append(s)
		created.append(s["id"])
	var mx = _orv(effect.get("max_active"), DEFAULTS["maxActive"])
	var dismissed = 0
	while _count_of(caster, spell["id"]) > mx:
		var rest = []
		var removed = false
		for s2 in caster["summons"]:
			if not removed and s2["spellId"] == spell["id"]:
				removed = true
			else:
				rest.append(s2)
		caster["summons"] = rest
		dismissed += 1
	return {"created": created, "dismissed": dismissed, "active": _count_of(caster, spell["id"])}

static func _combat_module():
	var p = load("res://engine/combat.gd")
	if p == null:
		p = load("res://godot/engine/combat.gd")
	return p

# Cada invocação ativa ataca o alvo a cada `attackInterval` s (nos instantes agendados, mesmo que `now` salte).
static func tick_summons(data, owner, target, now, C = null):
	if C == null:
		C = _combat_module()
	var entries = []
	for s in _hp_pos(owner.get("summons")):
		while target["hp"] > 0 and s["nextActionAt"] <= now and s["nextActionAt"] < s["expiresAt"]:
			var mult = C.element_multiplier(s["element"], target, data["raw"]["elements"]["multiplier_scale"], data)
			var defense
			if target.get("equipment") != null:
				defense = Eq.combat_stats(data, target)["defense"]
			else:
				defense = target["stats"]["defense"]
			var r = C.compute_damage(data, {"base": s["attack"], "elemMult": mult, "defense": defense, "rng": owner.get("rng")})
			target["hp"] = target["hp"] - r["damage"]
			entries.append({"summon": s["id"], "damage": r["damage"], "isCrit": r["isCrit"], "at": s["nextActionAt"]})
			s["nextActionAt"] = s["nextActionAt"] + s["attackInterval"]
	owner["summons"] = _alive(owner.get("summons"), now)
	return entries

static func hit_summon(owner, id, damage):
	var s = null
	var list = owner.get("summons")
	if list != null:
		for x in list:
			if x["id"] == id:
				s = x
				break
	if s == null:
		return {"ok": false, "reason": "invocacao_inexistente"}
	s["hp"] = max(0, s["hp"] - damage)
	if s["hp"] == 0:
		var rest = []
		for x2 in owner["summons"]:
			if x2["id"] != id:
				rest.append(x2)
		owner["summons"] = rest
	return {"ok": true, "hp": s["hp"], "dead": s["hp"] == 0}

# Quem o monstro ataca: o dono ou uma de suas invocações ativas (uniforme). Devolve { kind, id }.
# `rng`: Dictionary {seq, i} ou null (aleatório).
static func pick_monster_target(owner, now, rng = null):
	var list = [{"kind": "owner"}]
	for s in active(owner, now):
		list.append({"kind": "summon", "id": s["id"]})
	var v
	if rng == null:
		v = randf()
	else:
		var seq = rng["seq"]
		v = seq[int(rng["i"]) % seq.size()]
		rng["i"] = rng["i"] + 1
	return list[min(list.size() - 1, int(floor(v * list.size())))]
