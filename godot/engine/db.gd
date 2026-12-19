# Monta o objeto `data` (mesmo formato de src/dataLoader.js) a partir do bundle (Dictionary já parseado)
# gerado por `npm run export-bundle`. Porta de defold/aethelgard/db.lua; sem JSON/IO no motor.
const U = preload("util.gd")

static func from_bundle(bundle):
	var t = bundle["tables"]
	var meta = bundle["meta"]
	var grades = []
	for k in U.sorted_keys(t["mastery_grades"]):
		var g = t["mastery_grades"][k]
		# inserção ordenada por grade (sort_custom difere entre Godot 3 e 4)
		var i = grades.size()
		while i > 0 and grades[i - 1]["grade"] > g["grade"]:
			i -= 1
		grades.insert(i, g)
	return {
		"bundle": bundle,
		"maps": {
			"elements": t.get("elements"), "currencies": t.get("currencies"), "items": t.get("items"), "relics": t.get("relics"),
			"spells": t.get("spells"), "monsters": t.get("monsters"), "recipes": t.get("recipes"), "factions": t.get("factions"),
			"regions": t.get("regions"), "deities": t.get("deities"), "quests": t.get("quests"),
		},
		"raw": {
			"elements": {
				"multiplier_scale": meta.get("multiplier_scale"), "matrix": meta.get("matrix"), "reactions": meta.get("reactions"),
				"reaction_window_seconds": meta.get("reaction_window_seconds"), "combat": meta.get("combat"),
			},
			"spells": {"mastery_grades": grades},
			"items": {"weapon_classes": meta.get("weapon_classes"), "quality_levels": meta.get("quality_levels")},
			"factions": {"reputation_scale": meta.get("reputation_scale")},
			"recipes": {"services": meta.get("services")},
		},
		"spellIds": U.sorted_keys(t["spells"]),
	}
