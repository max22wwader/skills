class_name Player
extends CharacterBody3D
## Corpo do jogador: movimento e conversa com o NPC mais próximo.

const SPEED: float = 5.0
const TALK_DISTANCE: float = 2.5

@onready var survival: SurvivalStats = $SurvivalStats


func _ready() -> void:
	_restore_position()
	SaveManager.game_loaded.connect(
		func(_slot: int, _result: SaveManager.LoadResult) -> void: _restore_position())


func _physics_process(delta: float) -> void:
	var input: Vector2 = InputRouter.move_vector() * SPEED * survival.speed_factor()
	velocity.x = input.x
	velocity.z = input.y
	velocity.y = 0.0 if is_on_floor() else velocity.y + get_gravity().y * delta
	move_and_slide()
	GameState.profile.position = position


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(&"interact"):
		_talk_to_nearest()


func _restore_position() -> void:
	position = GameState.profile.position
	velocity = Vector3.ZERO


func _talk_to_nearest() -> void:
	var nearest: NpcBody = null
	var best: float = TALK_DISTANCE
	for body: NpcBody in get_tree().get_nodes_in_group(NpcBody.GROUP):
		var distance: float = global_position.distance_to(body.global_position)
		if distance <= best:
			best = distance
			nearest = body
	if nearest != null and not Dialogue.talk(nearest.npc_id).is_empty():
		GameState.achievements.add_progress(&"primeiros_passos")
		GameState.achievements.add_progress(&"bom_de_papo")
