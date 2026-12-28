extends Node
## Autoload "Dialogue": monta o contexto a partir do estado do jogo e pede a fala ao gerador.

signal line_spoken(npc_id: StringName, text: String)

var history: DialogueHistory = DialogueHistory.new()
var generator: DialogueGenerator = DialogueGenerator.new()


func _ready() -> void:
	SaveManager.register_section(&"dialogue", history.to_save, history.from_save)


## Fala inédita do NPC, ou texto vazio se ele estiver dormindo.
func talk(npc_id: StringName) -> String:
	var agent: NpcAgent = NpcSimulation.agent(npc_id)
	if agent == null or agent.state == NpcAgent.State.SLEEP:
		return ""
	var text: String = generator.generate(npc_id, context_for(agent), history, GameClock.total_minutes)
	line_spoken.emit(npc_id, text)
	return text


func context_for(agent: NpcAgent) -> Dictionary:
	var day: int = GameClock.day()
	var world_seed: int = GameState.world.world_seed
	# Cada NPC comenta um item por dia; a escolha muda sozinha com o calendário.
	var ids: Array = Market.items.keys()
	var item_id: StringName = StringName(ids[posmod(hash([world_seed, agent.id, day]), ids.size()) as int])
	return {
		"player": GameState.profile.display_name,
		"role": agent.role,
		"activity": _enum_key(NpcAgent.State, agent.state),
		"mood": agent.mood(),
		"weather": _enum_key(WorldState.Weather, GameState.weather()),
		"season": _enum_key(GameClock.Season, GameClock.season()),
		"period": _enum_key(GameClock.Period, GameClock.period()),
		"trend": _enum_key(Market.Trend, Market.trend(item_id, day, world_seed)),
		"item": Market.item_name(item_id),
		"price": Market.price(item_id, day, world_seed),
		"day": GameClock.day_of_season(),
	}


## Season.SPRING -> "spring", como aparece no JSON.
func _enum_key(source: Dictionary, value: int) -> String:
	return str(source.find_key(value)).to_lower()
