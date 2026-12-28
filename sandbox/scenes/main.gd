extends Node3D
## Cena de demonstração: liga jogador, HUD, NPCs, diálogo e save. Substitua pelo mapa real.

const SLOT: int = 0
const LINE_SECONDS: float = 7.0

@onready var _player: Player = $Player
@onready var _status: Label = $Interface/Status
@onready var _line: Label = $Interface/Line
## Avisos têm lugar próprio: nunca cobrem uma fala, que não será repetida.
@onready var _notice: Label = $Interface/Notice
@onready var _camera_offset: Vector3 = $Camera3D.position - $Player.position


func _ready() -> void:
	($Interface/SurvivalHud as SurvivalHud).bind(_player.survival)
	Dialogue.line_spoken.connect(_on_line_spoken)
	GameState.achievements.unlocked.connect(
		func(_id: StringName, title: String) -> void: _show(_notice, "Conquista: %s" % title))
	_player.survival.fainted.connect(_on_fainted)
	_start()


func _process(_delta: float) -> void:
	($Camera3D as Camera3D).position = _player.position + _camera_offset
	_status.text = "Dia %d  %s  |  %d moedas" % [
		GameClock.day(), GameClock.clock_text(), GameState.profile.coins]


func _start() -> void:
	match SaveManager.load_game(SLOT):
		SaveManager.LoadResult.NOT_FOUND:
			SaveManager.new_game(SLOT)
		SaveManager.LoadResult.RECOVERED:
			_show(_notice, "Save principal danificado: a cópia de segurança foi usada.")
		SaveManager.LoadResult.CORRUPTED:
			# Sem slot ativo, nada é gravado por cima do arquivo danificado.
			SaveManager.new_game(SaveManager.NO_SLOT)
			_show(_notice, "Save danificado. Esta partida não será salva.")
		SaveManager.LoadResult.NEWER_VERSION:
			SaveManager.new_game(SaveManager.NO_SLOT)
			_show(_notice, "Save de uma versão mais nova do jogo. Esta partida não será salva.")


func _on_line_spoken(npc_id: StringName, text: String) -> void:
	_show(_line, "%s: %s" % [NpcSimulation.agent(npc_id).display_name, text])


## Desmaio: dorme ali mesmo até as 6h.
func _on_fainted() -> void:
	_show(_notice, "Você desmaiou de cansaço.")
	_player.survival.sleep_until.call_deferred(6)


func _show(label: Label, text: String) -> void:
	label.text = text
	await get_tree().create_timer(LINE_SECONDS).timeout
	if label.text == text:
		label.text = ""
