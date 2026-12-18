# Posição 2D (metros). Porta de defold/aethelgard/position.lua (fonte: src/position.js).
# Entidade: { pos = {x, y}, facing = {x, y}? }. Sem `facing`, a entidade encara quem se aproxima.
# Provisórios: atrás do alvo = 1.5 m; piscar = até 10 m, recuo padrão 5 m.
const U = preload("util.gd")

const BEHIND_DISTANCE = 1.5
const BLINK_MAX = 10
const BLINK_DEFAULT_RETREAT = 5

static func _finite(n):
	return n != null and n == n and n != INF and n != -INF

static func _hypot(x, y):
	return sqrt(x * x + y * y)

static func has(e):
	if e == null:
		return false
	var p = e.get("pos")
	return p != null and _finite(p.get("x")) and _finite(p.get("y"))

static func dist(a, b):
	return _hypot(a["x"] - b["x"], a["y"] - b["y"])

static func in_radius(center, e, r):
	return has(e) and dist(center, e["pos"]) <= r

static func _unit(v, fallback):
	var l = _hypot(v["x"], v["y"])
	if l == 0:
		return fallback
	return {"x": v["x"] / l, "y": v["y"] / l}

static func _copy(p):
	return {"x": p["x"], "y": p["y"]}

# Ponto atrás de `target` (oposto ao lado que ele encara), a `d` metros.
static func behind_of(target, from, d = null):
	d = U.nz(d, BEHIND_DISTANCE)
	var face
	var f = target.get("facing")
	if f != null and (U.nz(f.get("x"), 0) != 0 or U.nz(f.get("y"), 0) != 0):
		face = _unit(f, {"x": 1, "y": 0})
	else:
		face = _unit({"x": from["x"] - target["pos"]["x"], "y": from["y"] - target["pos"]["y"]}, {"x": 1, "y": 0})
	return {"x": target["pos"]["x"] - face["x"] * d, "y": target["pos"]["y"] - face["y"] * d}

static func teleport_behind(caster, target, d = null):
	if not has(caster) or not has(target):
		return {"ok": false, "reason": "sem_posicao"}
	var from = _copy(caster["pos"])
	caster["pos"] = behind_of(target, caster["pos"], d)
	return {"ok": true, "from": from, "to": _copy(caster["pos"])}

# Teletransporte curto: vai até `dest`, limitado a `mx` metros do ponto de partida.
static func blink(entity, dest, mx = null):
	mx = U.nz(mx, BLINK_MAX)
	if not has(entity):
		return {"ok": false, "reason": "sem_posicao"}
	var from = _copy(entity["pos"])
	var d = dist(from, dest)
	var k = 1.0
	if d > mx:
		k = float(mx) / d
	entity["pos"] = {"x": from["x"] + (dest["x"] - from["x"]) * k, "y": from["y"] + (dest["y"] - from["y"]) * k}
	return {"ok": true, "from": from, "to": _copy(entity["pos"]), "clamped": d > mx}

# Destino padrão sem ponto escolhido: recua em linha reta, afastando-se do alvo.
static func retreat_point(entity, away, d = null):
	d = U.nz(d, BLINK_DEFAULT_RETREAT)
	var dir = _unit({"x": entity["pos"]["x"] - away["x"], "y": entity["pos"]["y"] - away["y"]}, {"x": -1, "y": 0})
	return {"x": entity["pos"]["x"] + dir["x"] * d, "y": entity["pos"]["y"] + dir["y"] * d}
