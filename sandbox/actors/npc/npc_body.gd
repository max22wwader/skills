class_name NpcBody
extends Node3D
## Corpo visível de um NPC. Apenas mostra o NpcAgent; pode ser removido da cena sem afetar a rotina.
## Requer um filho VisibleOnScreenNotifier3D. Para desviar de obstáculos, troque o move_toward por um
## NavigationAgent3D com o mesmo alvo.

const GROUP: StringName = &"npc_bodies"
## Acima disto o corpo aparece direto no lugar (voltou à câmera ou o relógio saltou).
const SNAP_DISTANCE: float = 8.0
const STATE_LABELS: Dictionary[NpcAgent.State, String] = {
	NpcAgent.State.SLEEP: "dormindo",
	NpcAgent.State.EAT: "comendo",
	NpcAgent.State.WORK: "trabalhando",
	NpcAgent.State.SELL: "na loja",
	NpcAgent.State.WALK: "caminhando",
}

@export var npc_id: StringName

@onready var _notifier: VisibleOnScreenNotifier3D = $VisibleOnScreenNotifier3D
@onready var _label: Label3D = $Label3D


func _ready() -> void:
	add_to_group(GROUP)
	_notifier.screen_entered.connect(_set_on_screen.bind(true))
	_notifier.screen_exited.connect(_set_on_screen.bind(false))
	# Fora da câmera o corpo só é reposicionado de tempos em tempos, o bastante para poder entrar nela.
	NpcSimulation.offscreen_updated.connect(_on_offscreen_updated)
	global_position = NpcSimulation.agent(npc_id).position
	set_process(false)


func _exit_tree() -> void:
	NpcSimulation.set_on_screen(npc_id, false)


func _process(delta: float) -> void:
	var agent: NpcAgent = NpcSimulation.agent(npc_id)
	if global_position.distance_to(agent.position) > SNAP_DISTANCE:
		global_position = agent.position
	else:
		var speed: float = agent.walk_speed * GameClock.minutes_per_second
		global_position = global_position.move_toward(agent.position, speed * delta)
	_label.text = "%s (%s)" % [agent.display_name, STATE_LABELS[agent.state]]


func _set_on_screen(on_screen: bool) -> void:
	NpcSimulation.set_on_screen(npc_id, on_screen)
	set_process(on_screen)
	if on_screen:
		global_position = NpcSimulation.agent(npc_id).position


func _on_offscreen_updated(agent: NpcAgent) -> void:
	if agent.id == npc_id:
		global_position = agent.position
