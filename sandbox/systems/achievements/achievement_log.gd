class_name AchievementLog
extends RefCounted
## Conquistas em árvore, no estilo do Minecraft: cada uma tem "parent" e uma meta numérica.
## O parent só organiza a tela; como no Minecraft, não bloqueia o desbloqueio.
## Definições em data/achievements.json.

signal progressed(id: StringName, current: int, goal: int)
signal unlocked(id: StringName, title: String)

const DATA_PATH: String = "res://data/achievements.json"

## id -> {title, description, parent, goal}
var definitions: Dictionary = (load(DATA_PATH) as JSON).data

var _progress: Dictionary[StringName, int] = {}
## id -> minuto de jogo em que foi desbloqueada.
var _unlocked: Dictionary[StringName, int] = {}


func add_progress(id: StringName, amount: int = 1) -> void:
	if not definitions.has(id):
		push_error("Conquista desconhecida: %s" % id)
		return
	if is_unlocked(id) or amount <= 0:
		return
	var goal: int = int(definitions[id]["goal"])
	_progress[id] = mini(progress_of(id) + amount, goal)
	progressed.emit(id, _progress[id], goal)
	if _progress[id] == goal:
		_unlocked[id] = GameClock.total_minutes
		unlocked.emit(id, definitions[id]["title"])


func is_unlocked(id: StringName) -> bool:
	return _unlocked.has(id)


func progress_of(id: StringName) -> int:
	return _progress.get(id, 0)


func to_save() -> Dictionary:
	return {"progress": _progress.duplicate(), "unlocked": _unlocked.duplicate()}


func from_save(data: Dictionary) -> void:
	_progress.clear()
	_unlocked.clear()
	var progress: Dictionary = data.get("progress", {})
	for id: String in progress:
		_progress[StringName(id)] = int(progress[id])
	var done: Dictionary = data.get("unlocked", {})
	for id: String in done:
		_unlocked[StringName(id)] = int(done[id])
