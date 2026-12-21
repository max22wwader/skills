# Utilitários do motor GDScript (subconjunto compatível com Godot 3.5 e 4.x).
# Sem "extends": vira Reference (3.x) / RefCounted (4.x). Uso: const U = preload("util.gd"); U.round_js(x)

# Math.round do JavaScript: arredonda .5 para cima (também para negativos).
static func round_js(x):
	return floor(x + 0.5)

# a ?? b : só troca quando a é null (0 e false são válidos).
static func nz(a, b):
	if a == null:
		return b
	return a

static func contains(list, v):
	if list == null:
		return false
	return list.has(v)

static func starts_with(s, prefix):
	return s.substr(0, prefix.length()) == prefix

static func shallow_copy(d):
	return d.duplicate(false)

static func deep_copy(d):
	return d.duplicate(true)

static func sorted_keys(d):
	var ks = []
	if d != null:
		for k in d.keys():
			ks.append(k)
	ks.sort()
	return ks
