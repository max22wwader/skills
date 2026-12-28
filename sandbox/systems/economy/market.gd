class_name Market
extends RefCounted
## Preços locais. Dependem só da semente, do item e do dia: sem estado para salvar.
## Definições em data/items.json.

enum Trend { DOWN, STABLE, UP }

const DATA_PATH: String = "res://data/items.json"
const DAILY_VARIATION: float = 0.25
## Na estação de colheita o item sobra e fica mais barato.
const IN_SEASON_FACTOR: float = 0.8

static var items: Dictionary = (load(DATA_PATH) as JSON).data


static func item_name(item_id: StringName) -> String:
	return items[item_id]["name"]


static func price(item_id: StringName, day: int, world_seed: int) -> int:
	var item: Dictionary = items[item_id]
	var noise: float = posmod(hash([world_seed, item_id, day]), 1001) / 1000.0  # 0..1
	var factor: float = 1.0 + (noise * 2.0 - 1.0) * DAILY_VARIATION
	var season_key: String = GameClock.Season.keys()[GameClock.season_of_day(day)]
	if str(item.get("season", "")).to_upper() == season_key:
		factor *= IN_SEASON_FACTOR
	return maxi(roundi(float(item["base_price"]) * factor), 1)


## Compara com o dia anterior; mudanças de até 5% contam como estáveis.
static func trend(item_id: StringName, day: int, world_seed: int) -> Trend:
	var today: int = price(item_id, day, world_seed)
	var yesterday: int = price(item_id, day - 1, world_seed) if day > 1 else today
	var change: float = float(today - yesterday) / yesterday
	if change > 0.05:
		return Trend.UP
	if change < -0.05:
		return Trend.DOWN
	return Trend.STABLE
