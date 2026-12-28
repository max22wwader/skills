class_name DialogueHistory
extends RefCounted
## Memória de todas as falas já exibidas ao jogador, por qualquer NPC.
##
## Cada fala vira uma chave: palavras em minúsculas, sem pontuação e em ordem alfabética, resumidas
## em 64 bits de SHA-256. Assim, mudar só a pontuação, as maiúsculas ou a ordem das palavras ainda
## conta como repetição. Uma colisão de hash apenas descartaria uma fala inédita, nunca repetiria uma.

## Falas em texto guardadas para a tela de registro de conversas.
const RECENT_LIMIT: int = 50
const KEY_LENGTH: int = 16

## Últimas falas: {npc, text, minute}.
var recent: Array[Dictionary] = []

## Identifica a partida, para saber se o save carregado é desta mesma história.
var _id: String = ""
## Usado como conjunto: chave -> true.
var _seen: Dictionary[String, bool] = {}

static var _separators: RegEx = RegEx.create_from_string("[^\\p{L}\\p{N}]+")


static func key_of(text: String) -> String:
	var words: PackedStringArray = _separators.sub(text.to_lower(), " ", true).split(" ", false)
	words.sort()
	return " ".join(words).sha256_text().left(KEY_LENGTH)


func total() -> int:
	return _seen.size()


func was_seen(text: String) -> bool:
	return _seen.has(key_of(text))


## Registra a fala e devolve true; se já foi vista, devolve false e nada muda.
func try_register(npc_id: StringName, text: String, minute: int) -> bool:
	var key: String = key_of(text)
	if _seen.has(key):
		return false
	_seen[key] = true
	recent.append({"npc": npc_id, "text": text, "minute": minute})
	if recent.size() > RECENT_LIMIT:
		recent.pop_front()
	return true


func to_save() -> Dictionary:
	return {"id": _id, "seen": _seen.keys(), "recent": recent.duplicate(true)}


func from_save(data: Dictionary) -> void:
	var id: String = data.get("id", "")
	# Recarregar um save antigo da MESMA partida volta o mundo no tempo, mas o jogador lembra do que
	# leu: nesse caso as falas são somadas, não substituídas.
	if id.is_empty() or id != _id:
		_seen.clear()
		recent.clear()
		for line: Dictionary in data.get("recent", []):
			recent.append(line.duplicate())
	_id = id if not id.is_empty() else Crypto.new().generate_random_bytes(8).hex_encode()
	for key: String in data.get("seen", []):
		_seen[key] = true
