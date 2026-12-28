class_name Inventory
extends RefCounted
## Inventário por quantidade (id do item -> total). A divisão em espaços e pilhas é da interface.

signal item_changed(item_id: StringName, count: int)
## Conteúdo trocado por inteiro (partida carregada ou nova).
signal reset

var _items: Dictionary[StringName, int] = {}


func count(item_id: StringName) -> int:
	return _items.get(item_id, 0)


func items() -> Dictionary[StringName, int]:
	return _items.duplicate()


func add(item_id: StringName, amount: int = 1) -> void:
	if amount <= 0:
		return
	_items[item_id] = count(item_id) + amount
	item_changed.emit(item_id, count(item_id))


## Tudo ou nada: sem quantidade suficiente, nada é removido.
func remove(item_id: StringName, amount: int = 1) -> bool:
	if amount <= 0 or count(item_id) < amount:
		return false
	_items[item_id] -= amount
	if _items[item_id] == 0:
		_items.erase(item_id)
	item_changed.emit(item_id, count(item_id))
	return true


func to_save() -> Dictionary:
	return {"items": _items.duplicate()}


func from_save(data: Dictionary) -> void:
	_items.clear()
	var saved: Dictionary = data.get("items", {})
	for item_id: String in saved:
		_items[StringName(item_id)] = int(saved[item_id])
	reset.emit()
