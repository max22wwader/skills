class_name NpcSchedule
extends RefCounted
## Rotina diária: blocos ordenados por horário. Cada bloco vale até o início do seguinte e o último
## atravessa a meia-noite. Consultas são funções puras do tempo, sem estado.

class Block:
	extends RefCounted
	var start: int  ## Minuto do dia.
	var state: NpcAgent.State
	var place: StringName

var _blocks: Array[Block] = []


## Entradas no formato {"at": "08:00", "do": "work", "place": "field"}.
func _init(entries: Array) -> void:
	for entry: Dictionary in entries:
		var block: Block = Block.new()
		var time: PackedStringArray = str(entry["at"]).split(":")
		block.start = int(time[0]) * 60 + int(time[1])
		block.state = NpcAgent.State[str(entry["do"]).to_upper()]
		block.place = StringName(str(entry.get("place", "")))
		_blocks.append(block)
	_blocks.sort_custom(func(a: Block, b: Block) -> bool: return a.start < b.start)
	assert(not _blocks.is_empty(), "NPC sem rotina")


func block_at(minute: float) -> Block:
	var time_of_day: float = fposmod(minute, GameClock.MINUTES_PER_DAY)
	var current: Block = _blocks[-1]
	for block: Block in _blocks:
		if block.start > time_of_day:
			break
		current = block
	return current


## Próxima troca de bloco, sempre depois de `minute`.
func next_change(minute: float) -> float:
	var time_of_day: float = fposmod(minute, GameClock.MINUTES_PER_DAY)
	var midnight: float = minute - time_of_day
	for block: Block in _blocks:
		if block.start > time_of_day:
			return midnight + block.start
	return midnight + GameClock.MINUTES_PER_DAY + _blocks[0].start
