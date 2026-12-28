class_name PlayerProfile
extends RefCounted
## Perfil do personagem.

signal coins_changed(coins: int)

const DEFAULT_NAME: String = "Viajante"

var display_name: String = DEFAULT_NAME
## Opções visuais livres (ex.: {"hair": "curto", "shirt": "azul"}).
var appearance: Dictionary = {}
var position: Vector3 = Vector3.ZERO
var coins: int = 0:
	set(value):
		coins = maxi(value, 0)
		coins_changed.emit(coins)


## Desconta o valor somente se houver saldo.
func try_spend(amount: int) -> bool:
	if amount < 0 or coins < amount:
		return false
	coins -= amount
	return true


func to_save() -> Dictionary:
	return {
		"name": display_name,
		"appearance": appearance.duplicate(true),
		"position": [position.x, position.y, position.z],
		"coins": coins,
	}


func from_save(data: Dictionary) -> void:
	display_name = data.get("name", DEFAULT_NAME)
	appearance = (data.get("appearance", {}) as Dictionary).duplicate(true)
	var saved: Array = data.get("position", [0.0, 0.0, 0.0])
	position = Vector3(saved[0], saved[1], saved[2])
	coins = int(data.get("coins", 100))
