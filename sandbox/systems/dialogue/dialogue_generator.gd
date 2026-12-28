class_name DialogueGenerator
extends RefCounted
## Gerador combinatório de falas, sem dependência de cena.
##
##   Sujeito   "Olha, Ana,"
##   Contexto  "com esta chuva batendo no telhado"
##   Opinião   "acho que o preço de tomate ainda sobe"
##   Fecho     " — aproveite!"
##
## As quatro partes formam UMA frase, então nenhuma frase solta ("Até logo!") se repete sozinha.
## Cada fragmento de data/dialogue_pt_br.json pode ter "when": {campo: [valores aceitos]}.

const DATA_PATH: String = "res://data/dialogue_pt_br.json"
const SLOTS: Array[String] = ["subject", "context", "opinion", "closing"]
## Teto de combinações testadas por fala, para o custo nunca aparecer como travada.
const MAX_ATTEMPTS: int = 2000
## Nas primeiras tentativas, evita também fragmentos usados nas últimas falas.
const FRESH_ATTEMPTS: int = 100
const FRESH_LINES: int = 3

var _corpus: Dictionary
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _recent_fragments: Array[String] = []


func _init(corpus: Dictionary = {}) -> void:
	_corpus = corpus if not corpus.is_empty() else (load(DATA_PATH) as JSON).data


## Quantas combinações existem para este contexto.
func combinations(context: Dictionary) -> int:
	var total: int = 1
	for slot: String in SLOTS:
		total *= _matching(slot, context).size()
	return total


## Devolve uma fala inédita e já a registra no histórico.
## `context` traz os campos usados em "when" e os valores dos marcadores {player}, {item}, {price}...
func generate(npc_id: StringName, context: Dictionary, history: DialogueHistory, minute: int) -> String:
	var pools: Array[PackedStringArray] = []
	for slot: String in SLOTS:
		pools.append(_matching(slot, context))
	var total: int = combinations(context)
	if total > 0:
		# Início e passo aleatórios, com passo coprimo do total: percorre combinações espalhadas sem
		# visitar a mesma duas vezes e sem montar a lista inteira na memória.
		var start: int = _rng.randi() % total
		var step: int = _coprime_step(total)
		for avoid_recent: bool in [true, false]:
			for attempt: int in mini(total, FRESH_ATTEMPTS if avoid_recent else MAX_ATTEMPTS):
				var parts: PackedStringArray = _pick(pools, (start + attempt * step) % total)
				if avoid_recent and _uses_recent(parts):
					continue
				var text: String = _render(parts, context)
				if history.try_register(npc_id, text, minute):
					_remember(parts)
					return text
	return _numbered_line(npc_id, context, history, minute)


## Garantia final: o contador só cresce, logo sempre existe uma fala inédita, mesmo com o
## repertório do contexto esgotado.
func _numbered_line(npc_id: StringName, context: Dictionary, history: DialogueHistory, minute: int) -> String:
	var number: int = history.total() + 1
	while true:
		var text: String = "%s, contando com esta, já são %d conversas suas aqui pela vila." % [
			context.get("player", ""), number]
		if history.try_register(npc_id, text, minute):
			return text
		number += 1
	return ""


func _matching(slot: String, context: Dictionary) -> PackedStringArray:
	var result: PackedStringArray = []
	for fragment: Dictionary in _corpus[slot]:
		var conditions: Dictionary = fragment.get("when", {})
		if conditions.keys().all(func(field: String) -> bool:
				return context.get(field) in conditions[field]):
			result.append(fragment["text"])
	return result


## Interpreta o índice como um número de base mista: um dígito por parte da frase.
func _pick(pools: Array[PackedStringArray], index: int) -> PackedStringArray:
	var parts: PackedStringArray = []
	for pool: PackedStringArray in pools:
		parts.append(pool[index % pool.size()])
		index /= pool.size()
	return parts


func _render(parts: PackedStringArray, context: Dictionary) -> String:
	return ("%s %s, %s%s" % [parts[0], parts[1], parts[2], parts[3]]).format(context)


func _coprime_step(total: int) -> int:
	var step: int = _rng.randi() % total + 1
	while _gcd(step, total) != 1:
		step = step % total + 1
	return step


func _gcd(a: int, b: int) -> int:
	while b != 0:
		var rest: int = a % b
		a = b
		b = rest
	return a


func _uses_recent(parts: PackedStringArray) -> bool:
	for part: String in parts:
		if part in _recent_fragments:
			return true
	return false


func _remember(parts: PackedStringArray) -> void:
	_recent_fragments.append_array(parts)
	while _recent_fragments.size() > FRESH_LINES * SLOTS.size():
		_recent_fragments.pop_front()
