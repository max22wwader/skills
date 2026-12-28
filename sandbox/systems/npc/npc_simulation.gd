extends Node
## Autoload "NpcSimulation": mantém todos os NPCs vivos, com ou sem corpo na cena.
##
## Na câmera: atualizados a cada minuto de jogo. Fora dela: a cada OFFSCREEN_INTERVAL minutos.
## Quem consulta um NPC por agent() sempre o recebe em dia, então a economia de processamento
## nunca é percebida pelo jogo. Definições em data/npcs.json.

## Um NPC fora da câmera foi atualizado; o corpo dele, se existir, deve ser reposicionado.
signal offscreen_updated(agent: NpcAgent)

const DATA_PATH: String = "res://data/npcs.json"
const OFFSCREEN_INTERVAL: float = 5.0

var _agents: Dictionary[StringName, NpcAgent] = {}
## Usado como conjunto: NPCs com corpo visível.
var _on_screen: Dictionary[StringName, bool] = {}


func _ready() -> void:
	var definitions: Dictionary = (load(DATA_PATH) as JSON).data
	for npc_id: String in definitions:
		_agents[StringName(npc_id)] = NpcAgent.new(StringName(npc_id), definitions[npc_id])
	from_save({})
	SaveManager.register_section(&"npcs", to_save, from_save)
	GameClock.time_advanced.connect(_on_time_advanced)


func ids() -> Array[StringName]:
	return _agents.keys()


## O NPC atualizado até o minuto atual, ou null se o id não existir.
func agent(npc_id: StringName) -> NpcAgent:
	var found: NpcAgent = _agents.get(npc_id)
	if found != null:
		found.simulate_to(GameClock.total_minutes)
	return found


func set_on_screen(npc_id: StringName, visible: bool) -> void:
	if visible:
		_on_screen[npc_id] = true
	else:
		_on_screen.erase(npc_id)


func to_save() -> Dictionary:
	var data: Dictionary = {}
	for npc_id: StringName in _agents:
		data[npc_id] = agent(npc_id).to_save()
	return data


func from_save(data: Dictionary) -> void:
	for npc_id: StringName in _agents:
		_agents[npc_id].from_save(data.get(npc_id, {}), GameClock.total_minutes)


func _on_time_advanced(_from_minute: int, to_minute: int) -> void:
	for npc_id: StringName in _agents:
		var npc: NpcAgent = _agents[npc_id]
		if _on_screen.has(npc_id):
			npc.simulate_to(to_minute)
		elif to_minute - npc.sim_minute >= OFFSCREEN_INTERVAL:
			npc.simulate_to(to_minute)
			offscreen_updated.emit(npc)
