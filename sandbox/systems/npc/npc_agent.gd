class_name NpcAgent
extends RefCounted
## A "mente" de um NPC: máquina de estados e simulação por timestamp, sem nenhum nó de cena.
##
## O agente guarda até que minuto já viveu (`sim_minute`). simulate_to(agora) percorre os blocos da
## rotina nesse intervalo e aplica o resultado por fórmula, não quadro a quadro: uma semana custa
## poucas dezenas de passos, e simular de uma vez ou aos poucos dá o mesmo resultado.
##
## Transições: a rotina define o objetivo; se o NPC está longe do lugar, entra em WALK e só passa ao
## estado pedido quando chega.

signal state_changed(agent: NpcAgent, from: State, to: State)

enum State { SLEEP, EAT, WORK, SELL, WALK }

const MAX_NEED: float = 100.0
const LOW_NEED: float = 30.0
## Variação por hora de jogo: [saciedade, energia].
const NEED_RATES: Dictionary[State, Array] = {
	State.SLEEP: [-2.0, 12.0],
	State.EAT: [80.0, 2.0],
	State.WORK: [-6.0, -7.0],
	State.SELL: [-4.0, -4.0],
	State.WALK: [-4.0, -3.0],
}

var id: StringName
var display_name: String
var role: String
var product: StringName
var state: State = State.SLEEP
var position: Vector3 = Vector3.ZERO
var satiety: float = MAX_NEED
var energy: float = MAX_NEED
## Fracionário porque a produção é contínua; para o jogador, só unidades inteiras existem.
var stock: float = 0.0
var coins: float = 0.0
var sim_minute: float = 0.0
## Unidades por minuto de jogo.
var walk_speed: float

var _schedule: NpcSchedule
var _places: Dictionary[StringName, Vector3] = {}
var _wander_points: Array[Vector3] = []
var _wander_index: int = 0
var _produce_per_hour: float
var _sell_per_hour: float


func _init(npc_id: StringName, definition: Dictionary) -> void:
	id = npc_id
	display_name = definition["name"]
	role = definition["role"]
	product = StringName(str(definition["product"]))
	walk_speed = definition["walk_speed"]
	_produce_per_hour = definition["produce_per_hour"]
	_sell_per_hour = definition["sell_per_hour"]
	_schedule = NpcSchedule.new(definition["schedule"])
	var places: Dictionary = definition["places"]
	for place: String in places:
		_places[StringName(place)] = _to_vector(places[place])
	for point: Array in definition["wander"]:
		_wander_points.append(_to_vector(point))


## Avança a vida do NPC até `now`. Não faz nada se ele já estiver em dia.
func simulate_to(now: float) -> void:
	var before: State = state
	while sim_minute < now:
		var block: NpcSchedule.Block = _schedule.block_at(sim_minute)
		var until: float = minf(now, _schedule.next_change(sim_minute))
		_run_block(block, until - sim_minute)
		sim_minute = until
	if state != before:
		state_changed.emit(self, before, state)


func is_shop_open() -> bool:
	return state == State.SELL


## "hungry", "tired" ou "fine". Usado pelo diálogo.
func mood() -> String:
	if satiety < LOW_NEED:
		return "hungry"
	return "tired" if energy < LOW_NEED else "fine"


## Venda ao jogador. Só com a loja aberta e estoque suficiente.
func try_take_stock(amount: int) -> bool:
	if amount <= 0 or not is_shop_open() or stock < amount:
		return false
	stock -= amount
	return true


func to_save() -> Dictionary:
	return {
		"state": state,
		"position": [position.x, position.y, position.z],
		"satiety": satiety,
		"energy": energy,
		"stock": stock,
		"coins": coins,
		"sim_minute": sim_minute,
		"wander_index": _wander_index,
	}


## Dicionário vazio (partida nova ou NPC incluído depois): já começa no lugar certo da rotina.
func from_save(data: Dictionary, now: float) -> void:
	var block: NpcSchedule.Block = _schedule.block_at(now)
	state = int(data.get("state", block.state)) as State
	position = _to_vector(data["position"]) if data.has("position") else _place_of(block)
	satiety = data.get("satiety", MAX_NEED)
	energy = data.get("energy", MAX_NEED)
	stock = data.get("stock", 0.0)
	coins = data.get("coins", 0.0)
	sim_minute = data.get("sim_minute", now)
	_wander_index = 0
	if not _wander_points.is_empty():
		_wander_index = int(data.get("wander_index", 0)) % _wander_points.size()


func _run_block(block: NpcSchedule.Block, minutes: float) -> void:
	if block.state == State.WALK:
		state = State.WALK
		_wander(minutes)
		_live(minutes)
		return
	var target: Vector3 = _place_of(block)
	if not position.is_equal_approx(target):
		state = State.WALK
		var travel: float = position.distance_to(target) / walk_speed
		var spent: float = minf(travel, minutes)
		_live(spent)
		if spent < travel:
			position = position.move_toward(target, spent * walk_speed)
			return
		minutes -= spent
	position = target
	state = block.state
	_live(minutes)


## Efeitos do estado atual durante `minutes`.
func _live(minutes: float) -> void:
	var hours: float = minutes / 60.0
	var rates: Array = NEED_RATES[state]
	satiety = clampf(satiety + rates[0] * hours, 0.0, MAX_NEED)
	energy = clampf(energy + rates[1] * hours, 0.0, MAX_NEED)
	match state:
		State.WORK:
			stock += _produce_per_hour * hours
		State.SELL:
			var sold: float = minf(stock, _sell_per_hour * hours)
			stock -= sold
			coins += sold * float(Market.items[product]["base_price"])


## Passeio: percorre os pontos em ciclo.
func _wander(minutes: float) -> void:
	var distance: float = minutes * walk_speed
	var idle_points: int = 0
	# Para se todos os pontos coincidirem com a posição atual (ou se não houver pontos).
	while distance > 0.0 and idle_points < _wander_points.size():
		var target: Vector3 = _wander_points[_wander_index]
		var length: float = position.distance_to(target)
		if distance < length:
			position = position.move_toward(target, distance)
			return
		idle_points = idle_points + 1 if is_zero_approx(length) else 0
		distance -= length
		position = target
		_wander_index = (_wander_index + 1) % _wander_points.size()


## Blocos sem lugar (passeio) acontecem onde o NPC estiver.
func _place_of(block: NpcSchedule.Block) -> Vector3:
	return _places.get(block.place, position)


func _to_vector(values: Array) -> Vector3:
	return Vector3(values[0], values[1], values[2])
