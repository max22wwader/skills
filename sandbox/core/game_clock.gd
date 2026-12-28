extends Node
## Autoload "GameClock": relógio interno do jogo.
##
## O tempo é um único inteiro (minutos desde o dia 1, 00:00). Hora, dia, estação e a simulação
## dos NPCs derivam dele, então pular horas (dormir) e jogar em tempo real dão o mesmo resultado.

## Emitido a cada avanço. Em saltos longos vem uma única vez, com o intervalo inteiro.
signal time_advanced(from_minute: int, to_minute: int)
signal day_started(day: int)
signal season_changed(season: Season)
## Emitido ao carregar ou iniciar partida: o tempo mudou sem ter "passado".
signal time_restored(minute: int)

enum Season { SPRING, SUMMER, AUTUMN, WINTER }
enum Period { MORNING, AFTERNOON, NIGHT }

const MINUTES_PER_DAY: int = 1440
const DAYS_PER_SEASON: int = 28
const START_MINUTE: int = 6 * 60

## Minutos de jogo por segundo real (1.0 = um dia a cada 24 minutos).
var minutes_per_second: float = 1.0
var running: bool = true
var total_minutes: int = START_MINUTE

var _fraction: float = 0.0


func _ready() -> void:
	SaveManager.register_section(&"clock", to_save, from_save)
	day_started.connect(func(_day: int) -> void: SaveManager.autosave.call_deferred())


func _process(delta: float) -> void:
	if not running:
		return
	# Limita travadas (ou a volta do segundo plano) para não saltarem horas de jogo.
	_fraction += minf(delta, 0.25) * minutes_per_second
	var whole: int = int(_fraction)
	if whole > 0:
		_fraction -= whole
		advance(whole)


func advance(minutes: int) -> void:
	if minutes <= 0:
		return
	var from: int = total_minutes
	var old_day: int = day()
	var old_season: Season = season()
	total_minutes += minutes
	time_advanced.emit(from, total_minutes)
	if day() != old_day:
		day_started.emit(day())
	if season() != old_season:
		season_changed.emit(season())


## Minutos que faltam até o próximo horário informado (ex.: acordar às 6h).
func minutes_until(target_hour: int) -> int:
	var wait: int = posmod(target_hour * 60 - minute_of_day(), MINUTES_PER_DAY)
	return wait if wait > 0 else MINUTES_PER_DAY


func minute_of_day() -> int:
	return total_minutes % MINUTES_PER_DAY


func hour() -> int:
	return minute_of_day() / 60


## Dia corrido, a partir de 1.
func day() -> int:
	return total_minutes / MINUTES_PER_DAY + 1


func day_of_season() -> int:
	return (day() - 1) % DAYS_PER_SEASON + 1


func season() -> Season:
	return season_of_day(day())


func season_of_day(which_day: int) -> Season:
	return ((which_day - 1) / DAYS_PER_SEASON % Season.size()) as Season


func period() -> Period:
	var now: int = hour()
	if now >= 5 and now < 12:
		return Period.MORNING
	if now >= 12 and now < 18:
		return Period.AFTERNOON
	return Period.NIGHT


func clock_text() -> String:
	return "%02d:%02d" % [hour(), minute_of_day() % 60]


func to_save() -> Dictionary:
	return {"total_minutes": total_minutes}


func from_save(data: Dictionary) -> void:
	total_minutes = int(data.get("total_minutes", START_MINUTE))
	_fraction = 0.0
	time_restored.emit(total_minutes)
