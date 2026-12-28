class_name SurvivalConfig
extends Resource
## Balanceamento da sobrevivência, editável no Inspetor. Consumo em pontos por hora de jogo.

@export var max_value: float = 100.0
@export_group("Consumo por hora")
@export var hunger_drain: float = 4.0
@export var thirst_drain: float = 6.0
@export var energy_drain: float = 3.5
## Energia extra perdida por hora para cada necessidade (fome, sede) zerada.
@export var energy_penalty: float = 6.0
@export_group("Sono")
@export var sleep_recovery: float = 12.5
## Dormindo, fome e sede caem mais devagar.
@export_range(0.0, 1.0) var sleep_drain_factor: float = 0.4
@export_group("Limites (fração do máximo)")
@export_range(0.0, 1.0) var low_threshold: float = 0.4
@export_range(0.0, 1.0) var critical_threshold: float = 0.15
