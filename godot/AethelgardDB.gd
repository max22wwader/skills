# Autoload do Godot 4: carrega o bundle gerado por `npm run export-bundle`.
# Copie dist/aethelgard-db.json para res://data/aethelgard-db.json e registre este script como Autoload "AethelgardDB".
# ATENÇÃO: este script não foi executado no Godot (só o exportador foi testado em Node).
extends Node

const DB_PATH := "res://data/aethelgard-db.json"

var tables: Dictionary = {}
var meta: Dictionary = {}

func _ready() -> void:
	if not load_db():
		push_error("AethelgardDB: falha ao carregar %s" % DB_PATH)

func load_db(path: String = DB_PATH) -> bool:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return false
	var parsed = JSON.parse_string(f.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		return false
	tables = parsed["tables"]
	meta = parsed["meta"]
	return true

func get_record(table: String, id: String) -> Dictionary:
	return tables.get(table, {}).get(id, {})

func get_monster(id: String) -> Dictionary: return get_record("monsters", id)
func get_item(id: String) -> Dictionary: return get_record("items", id)
func get_spell(id: String) -> Dictionary: return get_record("spells", id)
func get_relic(id: String) -> Dictionary: return get_record("relics", id)
func get_quest(id: String) -> Dictionary: return get_record("quests", id)

# Multiplicador de um elemento atacante contra um monstro (imune > fraco/resistente), como em src/combat.js.
func element_multiplier(attack_element: String, monster: Dictionary) -> float:
	var scale: Dictionary = meta["multiplier_scale"]
	var e: Dictionary = monster.get("elements", {})
	if attack_element in e.get("immune_to", []):
		return scale["immune"]
	var weak: bool = attack_element in e.get("weak_to", [])
	var resist: bool = attack_element in e.get("resistant_to", [])
	if weak and resist:
		return scale["neutral"]
	if weak:
		return scale["weak"]
	if resist:
		return scale["resist"]
	return scale["neutral"]

# Custo de mana após a redução do grau de maestria (1-7).
func spell_mana_cost(spell: Dictionary, mastery_grade: int) -> int:
	var g: Dictionary = tables["mastery_grades"][str(mastery_grade)]
	return int(ceil(spell["cost"] * (1.0 - g["mana_cost_reduction"])))
