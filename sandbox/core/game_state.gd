extends Node
## Autoload "GameState": dados persistentes da partida que não dependem de cena.
## Cada objeto é uma seção independente do save.

var profile: PlayerProfile = PlayerProfile.new()
var inventory: Inventory = Inventory.new()
var world: WorldState = WorldState.new()
var achievements: AchievementLog = AchievementLog.new()


func _ready() -> void:
	SaveManager.register_section(&"profile", profile.to_save, profile.from_save)
	SaveManager.register_section(&"inventory", inventory.to_save, inventory.from_save)
	SaveManager.register_section(&"world", world.to_save, world.from_save)
	SaveManager.register_section(&"achievements", achievements.to_save, achievements.from_save)


func weather() -> WorldState.Weather:
	var day: int = GameClock.day()
	return world.weather_on(day, GameClock.season_of_day(day))
