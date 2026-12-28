class_name SurvivalHud
extends VBoxContainer
## Barras de sobrevivência. Só escuta sinais: não lê nem altera a simulação.

const LABELS: Dictionary[SurvivalStats.Stat, String] = {
	SurvivalStats.Stat.HUNGER: "Fome",
	SurvivalStats.Stat.THIRST: "Sede",
	SurvivalStats.Stat.ENERGY: "Energia",
}
const LEVEL_COLORS: Dictionary[SurvivalStats.Level, Color] = {
	SurvivalStats.Level.NORMAL: Color.WHITE,
	SurvivalStats.Level.LOW: Color.GOLD,
	SurvivalStats.Level.CRITICAL: Color.ORANGE_RED,
	SurvivalStats.Level.EMPTY: Color.RED,
}

var _bars: Dictionary[SurvivalStats.Stat, ProgressBar] = {}


func bind(stats: SurvivalStats) -> void:
	for stat: SurvivalStats.Stat in LABELS:
		var row: HBoxContainer = HBoxContainer.new()
		var label: Label = Label.new()
		label.text = LABELS[stat]
		label.custom_minimum_size.x = 80.0
		var bar: ProgressBar = ProgressBar.new()
		bar.custom_minimum_size = Vector2(200.0, 24.0)
		row.add_child(label)
		row.add_child(bar)
		add_child(row)
		_bars[stat] = bar
	stats.stat_changed.connect(_on_stat_changed)
	stats.level_changed.connect(_on_level_changed)
	stats.publish_all()


func _on_stat_changed(stat: SurvivalStats.Stat, value: float, max_value: float) -> void:
	_bars[stat].max_value = max_value
	_bars[stat].value = value


func _on_level_changed(stat: SurvivalStats.Stat, level: SurvivalStats.Level, _previous: SurvivalStats.Level) -> void:
	_bars[stat].modulate = LEVEL_COLORS[level]
