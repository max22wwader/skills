class_name WorldState
extends RefCounted
## Progresso do mundo: semente, marcos e blocos alterados.
## Guarda só a DIFERENÇA em relação ao mundo gerado pela semente, como no Minecraft.

signal flag_changed(flag: StringName, value: Variant)
signal block_changed(cell: Vector3i, block_id: StringName)

enum Weather { SUNNY, CLOUDY, RAINY, WINDY, SNOWY }

## Chance de cada clima (em %) por estação; cada linha soma 100. Ordem do enum Weather.
const WEATHER_CHANCES: Dictionary[GameClock.Season, Array] = {
	GameClock.Season.SPRING: [40, 20, 30, 10, 0],
	GameClock.Season.SUMMER: [60, 15, 15, 10, 0],
	GameClock.Season.AUTUMN: [25, 30, 20, 25, 0],
	GameClock.Season.WINTER: [25, 25, 0, 15, 35],
}

## 32 bits: cabe sem perda no número do JSON.
var world_seed: int = 0

var _flags: Dictionary[StringName, Variant] = {}
var _blocks: Dictionary[Vector3i, StringName] = {}


## Marcos como "ponte_consertada" ou "area_montanha_liberada". Use valores aceitos por JSON.
func set_flag(flag: StringName, value: Variant = true) -> void:
	_flags[flag] = value
	flag_changed.emit(flag, value)


func get_flag(flag: StringName, default: Variant = false) -> Variant:
	return _flags.get(flag, default)


## Registra bloco colocado, plantado ou removido (id vazio = removido pelo jogador).
func set_block(cell: Vector3i, block_id: StringName) -> void:
	_blocks[cell] = block_id
	block_changed.emit(cell, block_id)


func changed_blocks() -> Dictionary[Vector3i, StringName]:
	return _blocks.duplicate()


## O clima depende só da semente e do dia: não precisa ser salvo e permite previsão do tempo.
func weather_on(day: int, season: GameClock.Season) -> Weather:
	var roll: int = posmod(hash([world_seed, "weather", day]), 100)
	var chances: Array = WEATHER_CHANCES[season]
	for weather: int in chances.size():
		roll -= int(chances[weather])
		if roll < 0:
			return weather as Weather
	return Weather.SUNNY


func to_save() -> Dictionary:
	var blocks: Array[Array] = []
	for cell: Vector3i in _blocks:
		blocks.append([cell.x, cell.y, cell.z, _blocks[cell]])
	return {"seed": world_seed, "flags": _flags.duplicate(true), "blocks": blocks}


func from_save(data: Dictionary) -> void:
	world_seed = int(data.get("seed", randi()))
	_flags.clear()
	var flags: Dictionary = data.get("flags", {})
	for flag: String in flags:
		_flags[StringName(flag)] = flags[flag]
	_blocks.clear()
	for block: Array in data.get("blocks", []):
		_blocks[Vector3i(int(block[0]), int(block[1]), int(block[2]))] = StringName(str(block[3]))
