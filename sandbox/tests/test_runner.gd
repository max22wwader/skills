extends Node
## Testes sem dependências: godot --headless --path sandbox res://tests/test_runner.tscn
## Todo método "test_*" roda isolado, a partir de uma partida nova. Código de saída 1 se algo falhar.

const DIR: String = "user://test_saves"
const FILE: String = DIR + "/slot_0.json"

var _checks: int = 0
var _failures: int = 0
var _current: String = ""


func _ready() -> void:
	GameClock.running = false
	SaveManager.save_dir = DIR
	for method: Dictionary in get_method_list():
		if str(method["name"]).begins_with("test_"):
			_current = method["name"]
			_clean()
			SaveManager.new_game(0)
			call(_current)
	_clean()
	print("%d verificações, %d falhas" % [_checks, _failures])
	get_tree().quit(1 if _failures > 0 else 0)


func _check(condition: bool, what: String) -> void:
	_checks += 1
	if not condition:
		_failures += 1
		printerr("FALHOU %s: %s" % [_current, what])


func _clean() -> void:
	SaveManager.delete_slot(0)
	if FileAccess.file_exists(FILE + ".corrupt"):
		DirAccess.remove_absolute(FILE + ".corrupt")


func _write(path: String, text: String) -> void:
	var file: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	file.store_string(text)
	file.close()


# --- Sobrevivência ---

func test_survival_drains_with_clock() -> void:
	var stats: SurvivalStats = SurvivalStats.new()
	add_child(stats)
	var changes: Array[int] = []
	stats.stat_changed.connect(func(stat: int, _v: float, _m: float) -> void: changes.append(stat))
	GameClock.advance(120)
	_check(is_equal_approx(stats.value_of(SurvivalStats.Stat.HUNGER), 92.0), "fome cai 4 por hora")
	_check(is_equal_approx(stats.value_of(SurvivalStats.Stat.THIRST), 88.0), "sede cai 6 por hora")
	_check(changes.size() == 3, "um sinal por barra em um salto longo")
	stats.free()


func test_survival_levels_faint_and_recover() -> void:
	var stats: SurvivalStats = SurvivalStats.new()
	add_child(stats)
	var faints: Array[bool] = []
	stats.fainted.connect(func() -> void: faints.append(true))
	GameClock.advance(3 * GameClock.MINUTES_PER_DAY)
	_check(stats.level_of(SurvivalStats.Stat.HUNGER) == SurvivalStats.Level.EMPTY, "fome zerada")
	_check(faints.size() == 1, "desmaia uma única vez")
	_check(not stats.try_spend_energy(1.0), "sem energia não usa ferramenta")
	stats.consume({SurvivalStats.Stat.HUNGER: 500.0, SurvivalStats.Stat.THIRST: 50.0})
	_check(stats.value_of(SurvivalStats.Stat.HUNGER) == 100.0, "comer não passa do máximo")
	stats.sleep_until(6)
	_check(stats.value_of(SurvivalStats.Stat.ENERGY) > 0.0, "dormir recupera energia")
	_check(GameClock.hour() == 6, "acorda no horário")
	stats.free()


func test_survival_survives_leaving_the_scene() -> void:
	var stats: SurvivalStats = SurvivalStats.new()
	add_child(stats)
	stats.consume({SurvivalStats.Stat.HUNGER: -40.0})
	stats.free()
	SaveManager.save_game(0)
	SaveManager.load_game(0)
	var again: SurvivalStats = SurvivalStats.new()
	add_child(again)
	_check(is_equal_approx(again.value_of(SurvivalStats.Stat.HUNGER), 60.0), "valor volta com o novo jogador")
	again.free()


# --- Save ---

func test_save_round_trip() -> void:
	GameState.profile.display_name = "Zé \"Ção\" 🌱"
	GameState.profile.coins = 777
	GameState.profile.position = Vector3(1.5, 0, -2)
	GameState.inventory.add(&"tomate", 12)
	GameState.world.set_flag(&"ponte", true)
	GameState.world.set_block(Vector3i(-1, 2, 3), &"madeira")
	GameState.achievements.add_progress(&"pescador")
	GameClock.advance(5000)
	var line: String = Dialogue.generator.generate(&"rosa", {"player": "Zé"}, Dialogue.history, 0)
	var world_seed: int = GameState.world.world_seed
	_check(SaveManager.save_game(0), "salva")
	SaveManager.new_game(0)
	_check(GameState.inventory.count(&"tomate") == 0, "partida nova zera")
	_check(not Dialogue.history.was_seen(line), "partida nova esquece as falas")
	_check(SaveManager.load_game(0) == SaveManager.LoadResult.OK, "carrega")
	_check(GameState.profile.display_name == "Zé \"Ção\" 🌱", "nome")
	_check(GameState.profile.coins == 777, "moedas")
	_check(GameState.profile.position == Vector3(1.5, 0, -2), "posição")
	_check(GameState.inventory.count(&"tomate") == 12, "inventário")
	_check(GameState.world.get_flag(&"ponte") == true, "marco do mundo")
	_check(GameState.world.changed_blocks() == {Vector3i(-1, 2, 3): &"madeira"}, "blocos")
	_check(GameState.world.world_seed == world_seed, "semente")
	_check(GameState.achievements.is_unlocked(&"pescador"), "conquista")
	_check(GameClock.total_minutes == GameClock.START_MINUTE + 5000, "relógio")
	_check(Dialogue.history.was_seen(line), "histórico de falas")


func test_save_detects_tampering() -> void:
	GameState.profile.coins = 50
	SaveManager.save_game(0)
	var text: String = FileAccess.get_file_as_string(FILE)
	_write(FILE, text.replace("\\\"coins\\\":50", "\\\"coins\\\":99999"))
	_check(FileAccess.get_file_as_string(FILE) != text, "o teste alterou o arquivo")
	_check(SaveManager.load_game(0) == SaveManager.LoadResult.CORRUPTED, "adulteração detectada")
	_check(GameState.profile.coins == 50, "estado atual preservado")
	for broken: String in ["", "{", "[]", "null", text.left(200)]:
		_check(SaveCodec.decode(broken).is_empty(), "rejeita arquivo inválido")


func test_save_recovers_from_backup() -> void:
	GameState.profile.coins = 1
	SaveManager.save_game(0)
	GameState.profile.coins = 2
	SaveManager.save_game(0)
	_write(FILE, "lixo")
	_check(SaveManager.load_game(0) == SaveManager.LoadResult.RECOVERED, "usa o .bak")
	_check(GameState.profile.coins == 1, "dados do .bak")
	SaveManager.save_game(0)
	_check(FileAccess.file_exists(FILE + ".corrupt"), "arquivo ruim guardado à parte")
	_check(not SaveCodec.decode(FileAccess.get_file_as_string(FILE + ".bak")).is_empty(), ".bak continua íntegro")
	# Queda entre as duas trocas de nome: só .tmp e .bak existem.
	GameState.profile.coins = 3
	SaveManager.save_game(0)
	DirAccess.rename_absolute(FILE, FILE + ".tmp")
	SaveManager.load_game(0)
	_check(GameState.profile.coins == 3, "usa o .tmp, mais novo que o .bak")


func test_save_uses_new_salt_and_refuses_future_version() -> void:
	_check(SaveCodec.encode({"a": 1}) != SaveCodec.encode({"a": 1}), "salt muda a cada gravação")
	SaveManager.save_game(0)
	_write(FILE, SaveCodec.encode({"version": 999, "sections": {}}))
	_check(SaveManager.load_game(0) == SaveManager.LoadResult.NEWER_VERSION, "versão futura recusada")


# --- Inventário e conquistas ---

func test_inventory_and_achievements() -> void:
	GameState.inventory.add(&"trigo", 3)
	_check(not GameState.inventory.remove(&"trigo", 4), "não remove além do que tem")
	_check(GameState.inventory.count(&"trigo") == 3, "falha não altera nada")
	_check(GameState.inventory.remove(&"trigo", 3), "remove tudo")
	var titles: Array[String] = []
	var note: Callable = func(_id: StringName, title: String) -> void: titles.append(title)
	GameState.achievements.unlocked.connect(note)
	for i: int in 15:
		GameState.achievements.add_progress(&"mao_na_terra")
	GameState.achievements.unlocked.disconnect(note)
	_check(titles.size() == 1, "desbloqueia uma única vez")


# --- Diálogo ---

func test_dialogue_never_repeats() -> void:
	GameClock.advance(4 * 60)  # 10h: os dois NPCs estão acordados.
	var texts: Dictionary[String, bool] = {}
	var keys: Dictionary[String, bool] = {}
	var repeated: int = 0
	for i: int in 3000:
		var text: String = Dialogue.talk([&"rosa", &"tiao"][i % 2])
		if texts.has(text) or keys.has(DialogueHistory.key_of(text)):
			repeated += 1
		texts[text] = true
		keys[DialogueHistory.key_of(text)] = true
		if text.contains("{"):
			_check(false, "marcador sem valor: " + text)
	_check(repeated == 0, "3000 falas sem repetição")
	_check(texts.size() == 3000, "todas com texto")


func test_dialogue_survives_exhaustion() -> void:
	var tiny: Dictionary = {}
	for slot: String in DialogueGenerator.SLOTS:
		tiny[slot] = [{"text": slot + "1"}, {"text": slot + "2"}]
	var generator: DialogueGenerator = DialogueGenerator.new(tiny)
	var history: DialogueHistory = DialogueHistory.new()
	var texts: Dictionary[String, bool] = {}
	for i: int in 100:
		texts[generator.generate(&"x", {"player": "Ana"}, history, 0)] = true
	_check(texts.size() == 100, "16 combinações, 100 falas distintas")
	_check(texts.keys().filter(func(t: String) -> bool: return t.begins_with("subject")).size() == 16,
		"usa todas as combinações antes do contador")


func test_dialogue_key_ignores_punctuation_and_order() -> void:
	var key: String = DialogueHistory.key_of("Olá, Ana! Que ÁGUA fria.")
	_check(key == DialogueHistory.key_of("olá ana, que água fria"), "pontuação e maiúsculas")
	_check(key == DialogueHistory.key_of("Que água fria; olá, Ana"), "ordem")
	_check(key != DialogueHistory.key_of("Olá, Ana! Que água quente."), "palavra diferente")


func test_dialogue_history_survives_reload() -> void:
	SaveManager.save_game(0)
	var context: Dictionary = {"player": "Ana"}
	var line: String = Dialogue.generator.generate(&"rosa", context, Dialogue.history, 0)
	SaveManager.load_game(0)
	_check(Dialogue.history.was_seen(line), "fala vista depois do save continua lembrada")


func test_dialogue_covers_every_context() -> void:
	var generator: DialogueGenerator = DialogueGenerator.new()
	var smallest: int = 1 << 30
	for weather: String in WorldState.Weather.keys():
		for season: String in GameClock.Season.keys():
			for period: String in GameClock.Period.keys():
				for trend: String in Market.Trend.keys():
					smallest = mini(smallest, generator.combinations({
						"weather": weather.to_lower(), "season": season.to_lower(),
						"period": period.to_lower(), "trend": trend.to_lower(),
						"role": "farmer", "mood": "fine", "activity": "work"}))
	print("menor repertório de um contexto: %d combinações" % smallest)
	_check(smallest > 1000, "todo contexto tem repertório amplo")
	for slot: String in DialogueGenerator.SLOTS:
		for fragment: Dictionary in ((load(DialogueGenerator.DATA_PATH) as JSON).data as Dictionary)[slot]:
			var known: Dictionary = {
				"weather": WorldState.Weather, "season": GameClock.Season, "period": GameClock.Period,
				"trend": Market.Trend, "activity": NpcAgent.State}
			var when: Dictionary = fragment.get("when", {})
			for field: String in when:
				for value: String in when[field]:
					_check(not known.has(field) or (known[field] as Dictionary).has(value.to_upper()),
						"condição desconhecida %s=%s" % [field, value])


# --- NPCs ---

func test_npc_follows_schedule() -> void:
	var expected: Dictionary[int, NpcAgent.State] = {
		3: NpcAgent.State.SLEEP, 9: NpcAgent.State.WORK, 12: NpcAgent.State.EAT,
		15: NpcAgent.State.SELL, 18: NpcAgent.State.WALK, 23: NpcAgent.State.SLEEP}
	GameClock.advance(GameClock.minutes_until(0))
	for hour: int in expected:
		GameClock.advance(GameClock.minutes_until(hour))
		_check(NpcSimulation.agent(&"rosa").state == expected[hour], "estado às %dh" % hour)


func test_npc_walks_before_arriving() -> void:
	GameClock.advance(15)  # 06:15, hora de ir ao campo.
	var rosa: NpcAgent = NpcSimulation.agent(&"rosa")
	var home: Vector3 = rosa.position
	GameClock.advance(2)
	rosa = NpcSimulation.agent(&"rosa")
	_check(rosa.state == NpcAgent.State.WALK, "a caminho do campo")
	_check(is_equal_approx(rosa.position.distance_to(home), 6.0), "andou 2 minutos")
	GameClock.advance(10)
	_check(NpcSimulation.agent(&"rosa").state == NpcAgent.State.WORK, "chegou e trabalha")


func test_npc_same_result_in_one_jump_or_many_steps() -> void:
	var definitions: Dictionary = (load(NpcSimulation.DATA_PATH) as JSON).data
	for npc_id: String in definitions:
		var jump: NpcAgent = NpcAgent.new(npc_id, definitions[npc_id])
		var steps: NpcAgent = NpcAgent.new(npc_id, definitions[npc_id])
		jump.from_save({}, 0.0)
		steps.from_save({}, 0.0)
		var end: int = 7 * GameClock.MINUTES_PER_DAY + 1100
		jump.simulate_to(end)
		for minute: int in range(1, end + 1):
			steps.simulate_to(minute)
		_check(jump.state == steps.state, "estado")
		_check(jump.position.distance_to(steps.position) < 0.05, "posição")
		_check(absf(jump.stock - steps.stock) < 0.01, "estoque")
		_check(absf(jump.coins - steps.coins) < 0.1, "moedas")
		_check(absf(jump.energy - steps.energy) < 0.01, "energia")
		_check(jump.coins > 0.0, "vendeu durante a semana")


func test_npc_state_survives_save() -> void:
	GameClock.advance(3 * GameClock.MINUTES_PER_DAY + 500)
	var before: Dictionary = NpcSimulation.agent(&"tiao").to_save()
	SaveManager.save_game(0)
	SaveManager.new_game(0)
	SaveManager.load_game(0)
	_check(str(NpcSimulation.agent(&"tiao").to_save()) == str(before), "NPC idêntico após recarregar")


# --- Entrada ---

func test_input_is_unified() -> void:
	for action: StringName in InputRouter.KEYS:
		var kinds: Array = InputMap.action_get_events(action).map(
			func(event: InputEvent) -> String: return event.get_class())
		_check("InputEventKey" in kinds and "InputEventJoypadButton" in kinds, "%s em teclado e gamepad" % action)
	var stick: VirtualJoystick = VirtualJoystick.new()
	stick.size = Vector2(200, 200)
	add_child(stick)
	var touch: InputEventScreenTouch = InputEventScreenTouch.new()
	touch.pressed = true
	touch.position = Vector2(190, 100)
	stick._input(touch)
	_check(InputRouter.move_vector().is_equal_approx(Vector2.RIGHT), "toque move para a direita")
	touch.pressed = false
	stick._input(touch)
	_check(InputRouter.move_vector() == Vector2.ZERO, "soltar para o movimento")
	stick.free()
