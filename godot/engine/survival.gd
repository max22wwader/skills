# Sobrevivência. Porta de defold/aethelgard/survival.lua (src/survival.js). Barras 0..100.
const U = preload("util.gd")

const RATES = {
	"hungerPerSec": 0.02, "thirstPerSec": 0.03, "effortExtra": 1,
	"tempShiftPerSec": 0.2, "tempTarget": { "temperate": 50, "cold": 20, "hot": 80 }, "tempExtremeLow": 10, "tempExtremeHigh": 90,
	"oxygenDrainPerSec": 2, "oxygenRegenPerSec": 10,
	"staminaDrainPerSec": 5, "staminaRegenPerSec": 3, "hpRegenPerSec": 0.1, "manaRegenPerSec": 0.2,
	"hpDrainDrowningPerSec": 5, "hpDrainExtremeTempPerSec": 0.5,
	"zeroBarRegenMultiplier": 0.5,
}
const STEP = 1.0

static func _clamp(v, lo, hi):
	return max(lo, min(hi, v))

static func create_survival(opts = null):
	if opts == null:
		opts = {}
	var max_hp = U.nz(opts.get("maxHp"), 100)
	var max_mana = U.nz(opts.get("maxMana"), 100)
	return { "hp": max_hp, "maxHp": max_hp, "mana": max_mana, "maxMana": max_mana, "stamina": 100, "hunger": 100, "thirst": 100,
		"temperature": 50, "oxygen": 100, "buffs": [], "dead": false }

static func get_penalties(state):
	var R = RATES
	var zeros = 0
	if state["hunger"] <= 0:
		zeros += 1
	if state["thirst"] <= 0:
		zeros += 1
	return {
		"starving": state["hunger"] <= 0,
		"dehydrated": state["thirst"] <= 0,
		"drowning": state["oxygen"] <= 0,
		"hypothermia": state["temperature"] <= R["tempExtremeLow"],
		"overheating": state["temperature"] >= R["tempExtremeHigh"],
		"regenMultiplier": pow(R["zeroBarRegenMultiplier"], zeros),
	}

static func _sign(x):
	if x > 0:
		return 1
	elif x < 0:
		return -1
	return 0

static func _is_true(v):
	var t = typeof(v)
	if t == 0:
		return false
	if t == 1:
		return v
	if t == 2 or t == 3:
		return v != 0
	return true

static func tick_survival(state, delta_seconds, env = null):
	var R = RATES
	if env == null:
		env = {}
	var tn = typeof(delta_seconds)
	if (tn != 2 and tn != 3) or is_nan(delta_seconds) or is_inf(delta_seconds) or delta_seconds < 0:
		return state
	var effort = _clamp(U.nz(env.get("effort"), 0), 0, 1)
	var target = null
	if _is_true(env.get("warm")):
		target = R["tempTarget"]["temperate"]
	else:
		if env.get("climate") != null:
			target = R["tempTarget"].get(env["climate"])
		if target == null:
			target = R["tempTarget"]["temperate"]
	var left = float(delta_seconds)
	while left > 1e-9 and not state["dead"]:
		var dt = min(STEP, left)
		left = left - dt
		var pen = get_penalties(state)
		var drain = 1 + effort * R["effortExtra"]
		state["hunger"] = _clamp(state["hunger"] - R["hungerPerSec"] * drain * dt, 0, 100)
		state["thirst"] = _clamp(state["thirst"] - R["thirstPerSec"] * drain * dt, 0, 100)
		var shift = min(abs(target - state["temperature"]), R["tempShiftPerSec"] * dt)
		state["temperature"] = _clamp(state["temperature"] + _sign(target - state["temperature"]) * shift, 0, 100)
		var oxy = R["oxygenRegenPerSec"]
		if _is_true(env.get("underwater")):
			oxy = -R["oxygenDrainPerSec"]
		state["oxygen"] = _clamp(state["oxygen"] + oxy * dt, 0, 100)
		if effort > 0:
			state["stamina"] = _clamp(state["stamina"] - R["staminaDrainPerSec"] * effort * dt, 0, 100)
		else:
			state["stamina"] = _clamp(state["stamina"] + R["staminaRegenPerSec"] * pen["regenMultiplier"] * dt, 0, 100)
		var hp_delta = R["hpRegenPerSec"] * pen["regenMultiplier"] * dt
		for b in state["buffs"]:
			var t = min(dt, b["remaining"])
			hp_delta = hp_delta + U.nz(b.get("hpRegenPerSec"), 0) * t
			b["remaining"] = b["remaining"] - t
		var kept = []
		for b2 in state["buffs"]:
			if b2["remaining"] > 1e-9:
				kept.append(b2)
		state["buffs"] = kept
		if pen["drowning"]:
			hp_delta = hp_delta - R["hpDrainDrowningPerSec"] * dt
		if pen["hypothermia"] or pen["overheating"]:
			hp_delta = hp_delta - R["hpDrainExtremeTempPerSec"] * dt
		state["hp"] = _clamp(state["hp"] + hp_delta, 0, state["maxHp"])
		state["mana"] = _clamp(state["mana"] + R["manaRegenPerSec"] * dt, 0, state["maxMana"])
		if state["hp"] <= 0:
			state["dead"] = true
	return state

static func _truthy(v):
	var t = typeof(v)
	if t == 0:
		return false
	if t == 1:
		return v
	if t == 2 or t == 3:
		return v != 0
	return true

static func consume_food_or_potion(state, item_id, db):
	if state["dead"]:
		return { "ok": false, "reason": "morto" }
	var it = db["maps"]["items"].get(item_id)
	if it == null:
		return { "ok": false, "reason": "item_inexistente" }
	var e = it.get("effect")
	if e == null:
		return { "ok": false, "reason": "sem_efeito" }
	var applied = {}
	var b = 0
	if _truthy(e.get("restore_hp")):
		b = state["hp"]
		state["hp"] = min(state["maxHp"], state["hp"] + e["restore_hp"])
		applied["hp"] = state["hp"] - b
	if _truthy(e.get("restore_mana")):
		b = state["mana"]
		state["mana"] = min(state["maxMana"], state["mana"] + e["restore_mana"])
		applied["mana"] = state["mana"] - b
	if _truthy(e.get("hunger_restore_percent")):
		b = state["hunger"]
		state["hunger"] = min(100, state["hunger"] + e["hunger_restore_percent"] * 100)
		applied["hunger"] = state["hunger"] - b
	if _truthy(e.get("thirst_restore_percent")):
		b = state["thirst"]
		state["thirst"] = min(100, state["thirst"] + e["thirst_restore_percent"] * 100)
		applied["thirst"] = state["thirst"] - b
	if _truthy(e.get("hp_regen_per_sec")):
		state["buffs"].append({ "source": item_id, "hpRegenPerSec": e["hp_regen_per_sec"], "remaining": 600 })
		applied["hpRegenPerSec"] = e["hp_regen_per_sec"]
	if applied.size() == 0:
		return { "ok": false, "reason": "sem_efeito_de_sobrevivencia" }
	return { "ok": true, "applied": applied }
