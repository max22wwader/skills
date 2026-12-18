# Progressão: níveis 1 a 10000 em 12 faixas e 10 atributos. Porta de defold/aethelgard/progression.lua.
const U = preload("util.gd")

const MAX_LEVEL = 10000
const POINTS_PER_LEVEL = 3
const BASE_ATTRIBUTE = 5
const ATTRIBUTES = ["strength", "vitality", "resistance", "agility", "dexterity", "intelligence", "wisdom", "perception", "spirit", "luck"]
const TIERS = [
	{ "id": "iniciante", "name": "Iniciante", "min": 1, "max": 10 },
	{ "id": "aprendiz", "name": "Aprendiz", "min": 11, "max": 20 },
	{ "id": "experiente", "name": "Experiente", "min": 21, "max": 35 },
	{ "id": "veterano", "name": "Veterano", "min": 36, "max": 50 },
	{ "id": "especialista", "name": "Especialista", "min": 51, "max": 65 },
	{ "id": "mestre", "name": "Mestre", "min": 66, "max": 80 },
	{ "id": "lendario", "name": "Lendário", "min": 81, "max": 95 },
	{ "id": "mitico", "name": "Mítico", "min": 96, "max": 100 },
	{ "id": "ascendente", "name": "Ascendente", "min": 101, "max": 500 },
	{ "id": "celestial", "name": "Celestial", "min": 501, "max": 2000 },
	{ "id": "primordial", "name": "Primordial", "min": 2001, "max": 5000 },
	{ "id": "arquimago", "name": "Arquimago", "min": 5001, "max": 10000 },
]

const RARITY_XP = { "comum": 1, "incomum": 1.5, "raro": 2.5, "elite": 4, "raro_alfa": 5, "elite_chefe": 8, "chefe_mundial": 15, "chefe_final": 25 }

static func monster_xp(monster_level, rarity, hero_level):
	var base = monster_level * U.nz(RARITY_XP.get(rarity), 1)
	var diff = hero_level - monster_level
	var factor = 1.0
	if diff < 0:
		factor = min(1.5, 1 - 0.1 * diff)
	elif diff > 5:
		factor = max(0.05, 1 - 0.1 * (diff - 5))
	return max(1, U.round_js(base * factor))

static func _is_num(n):
	var t = typeof(n)
	return t == 2 or t == 3

static func _is_finite(n):
	return _is_num(n) and not is_nan(n) and not is_inf(n)

static func _is_int(n):
	return _is_finite(n) and n == floor(n)

static func create_progression():
	var attrs = {}
	for a in ATTRIBUTES:
		attrs[a] = BASE_ATTRIBUTE
	return { "level": 1, "xp": 0, "attributePoints": 0, "attributes": attrs }

static func get_level_tier(level):
	if not _is_int(level):
		return null
	for t in TIERS:
		if level >= t["min"] and level <= t["max"]:
			return t
	return null

static func xp_for_next_level(level):
	if level >= MAX_LEVEL:
		return null
	return 100 * level

static func add_xp(character, amount):
	if not _is_finite(amount) or amount <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	var start_level = character["level"]
	if character["level"] >= MAX_LEVEL:
		return { "ok": true, "levelsGained": 0, "level": character["level"], "capped": true }
	character["xp"] = character["xp"] + amount
	while character["level"] < MAX_LEVEL and character["xp"] >= xp_for_next_level(character["level"]):
		character["xp"] = character["xp"] - xp_for_next_level(character["level"])
		character["level"] = character["level"] + 1
		character["attributePoints"] = character["attributePoints"] + POINTS_PER_LEVEL
	var capped = character["level"] >= MAX_LEVEL
	if capped:
		character["xp"] = 0
	return { "ok": true, "levelsGained": character["level"] - start_level, "level": character["level"], "capped": capped }

static func allocate_attribute_point(character, attr_name, amount = null):
	if amount == null:
		amount = 1
	if not U.contains(ATTRIBUTES, attr_name):
		return { "ok": false, "reason": "atributo_invalido" }
	if not _is_int(amount) or amount <= 0:
		return { "ok": false, "reason": "quantidade_invalida" }
	if character["attributePoints"] < amount:
		return { "ok": false, "reason": "pontos_insuficientes" }
	character["attributePoints"] = character["attributePoints"] - amount
	character["attributes"][attr_name] = character["attributes"][attr_name] + amount
	return { "ok": true, "attribute": attr_name, "value": character["attributes"][attr_name], "pointsLeft": character["attributePoints"] }
