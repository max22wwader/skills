class_name SurvivalStats
extends Node
## Fome, sede e energia do jogador. Filho do nó do jogador.
##
## 100 = satisfeito, hidratado e descansado; 0 = esgotado. Não há morte: necessidades zeradas drenam
## energia, e energia zerada emite `fainted` (a cena decide: acordar em casa, perder a tarde etc.).
## O consumo segue o GameClock, então pausar o relógio pausa a fome e pular horas cobra o tempo todo.

## Ligue à barra da HUD. Emitido apenas quando o valor muda.
signal stat_changed(stat: Stat, value: float, max_value: float)
## Ligue a ícones de alerta e sons.
signal level_changed(stat: Stat, level: Level, previous: Level)
signal fainted

enum Stat { HUNGER, THIRST, ENERGY }
enum Level { EMPTY, CRITICAL, LOW, NORMAL }

const SAVE_KEY: StringName = &"survival"
## Saltos longos são divididos para que a penalidade comece perto do momento em que a fome zera.
const MAX_STEP_MINUTES: float = 10.0

@export var config: SurvivalConfig

var sleeping: bool = false

var _values: Dictionary[Stat, float] = {}
## Último estado anunciado pelos sinais.
var _published: Dictionary[Stat, float] = {}
var _levels: Dictionary[Stat, Level] = {}


func _init() -> void:
	for stat: Stat in Stat.values():
		_values[stat] = 0.0


func _ready() -> void:
	if config == null:
		config = SurvivalConfig.new()
	from_save({})
	SaveManager.register_section(SAVE_KEY, to_save, from_save)
	GameClock.time_advanced.connect(_on_time_advanced)


func _exit_tree() -> void:
	SaveManager.unregister_section(SAVE_KEY)


func value_of(stat: Stat) -> float:
	return _values[stat]


func level_of(stat: Stat) -> Level:
	var fraction: float = _values[stat] / config.max_value
	if fraction <= 0.0:
		return Level.EMPTY
	if fraction <= config.critical_threshold:
		return Level.CRITICAL
	if fraction <= config.low_threshold:
		return Level.LOW
	return Level.NORMAL


## Comer, beber e descansar: consume({Stat.HUNGER: 30.0, Stat.THIRST: 10.0}).
func consume(effects: Dictionary[Stat, float]) -> void:
	for stat: Stat in effects:
		_change(stat, effects[stat])
	_publish()


## Custo de ferramentas. Devolve false, sem gastar nada, se a energia não for suficiente.
func try_spend_energy(amount: float) -> bool:
	if amount < 0.0 or _values[Stat.ENERGY] < amount:
		return false
	_change(Stat.ENERGY, -amount)
	_publish()
	return true


## Multiplicador para a velocidade do jogador.
func speed_factor() -> float:
	match level_of(Stat.ENERGY):
		Level.EMPTY: return 0.4
		Level.CRITICAL: return 0.7
		_: return 1.0


## Dorme até o horário informado, avançando o relógio do mundo inteiro.
func sleep_until(hour: int) -> void:
	sleeping = true
	GameClock.advance(GameClock.minutes_until(hour))
	sleeping = false


## Reenvia todos os valores. A HUD chama ao se conectar, para não depender da ordem de criação.
func publish_all() -> void:
	for stat: Stat in _values:
		_published[stat] = _values[stat]
		stat_changed.emit(stat, _values[stat], config.max_value)
		var previous: Level = _levels.get(stat, Level.NORMAL)
		_levels[stat] = level_of(stat)
		level_changed.emit(stat, _levels[stat], previous)


func to_save() -> Dictionary:
	return {
		"hunger": _values[Stat.HUNGER],
		"thirst": _values[Stat.THIRST],
		"energy": _values[Stat.ENERGY],
	}


func from_save(data: Dictionary) -> void:
	_values[Stat.HUNGER] = float(data.get("hunger", config.max_value))
	_values[Stat.THIRST] = float(data.get("thirst", config.max_value))
	_values[Stat.ENERGY] = float(data.get("energy", config.max_value))
	publish_all()


func _on_time_advanced(from_minute: int, to_minute: int) -> void:
	var remaining: float = to_minute - from_minute
	while remaining > 0.0:
		var step: float = minf(remaining, MAX_STEP_MINUTES)
		_drain(step / 60.0)
		remaining -= step
	_publish()


func _drain(hours: float) -> void:
	var factor: float = config.sleep_drain_factor if sleeping else 1.0
	_change(Stat.HUNGER, -config.hunger_drain * factor * hours)
	_change(Stat.THIRST, -config.thirst_drain * factor * hours)
	var energy: float = config.sleep_recovery if sleeping else -config.energy_drain
	for need: Stat in [Stat.HUNGER, Stat.THIRST]:
		if _values[need] <= 0.0:
			energy -= config.energy_penalty
	_change(Stat.ENERGY, energy * hours)


func _change(stat: Stat, amount: float) -> void:
	_values[stat] = clampf(_values[stat] + amount, 0.0, config.max_value)


## Anuncia só o que mudou desde a última vez: um salto de 8 horas gera um sinal por barra.
func _publish() -> void:
	for stat: Stat in _values:
		if not is_equal_approx(_published[stat], _values[stat]):
			_published[stat] = _values[stat]
			stat_changed.emit(stat, _values[stat], config.max_value)
		var level: Level = level_of(stat)
		var previous: Level = _levels[stat]
		if level != previous:
			_levels[stat] = level
			level_changed.emit(stat, level, previous)
			if stat == Stat.ENERGY and level == Level.EMPTY:
				fainted.emit()
