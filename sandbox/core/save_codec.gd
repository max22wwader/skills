class_name SaveCodec
extends RefCounted
## Converte o save em texto JSON com verificação de integridade, e vice-versa.
##
## Envelope: { format, salt, hash, payload }. O payload é guardado como STRING para que o hash
## seja calculado sobre os bytes exatos gravados (reordenar chaves ou reformatar números mudaria o hash).
##
## Alcance: detecta corrupção e edição casual do arquivo. Em um jogo offline o segredo vai dentro do
## executável, então nenhum esquema local impede quem descompilar o jogo.

const FORMAT: String = "sandbox-save"
## Misturado ao salt. Mudar este valor invalida todos os saves existentes.
const PEPPER: String = "sandbox/v1/7f3c1e9a"
const SALT_BYTES: int = 16


static func encode(data: Dictionary) -> String:
	var payload: String = JSON.stringify(data, "", true, true)
	# Salt novo a cada gravação: dois saves iguais nunca têm o mesmo hash.
	var salt: String = Crypto.new().generate_random_bytes(SALT_BYTES).hex_encode()
	return JSON.stringify({
		"format": FORMAT,
		"salt": salt,
		"hash": _digest(salt, payload),
		"payload": payload,
	}, "\t")


## Devolve os dados, ou um dicionário vazio se o texto estiver corrompido ou adulterado.
static func decode(text: String) -> Dictionary:
	var envelope: Dictionary = _parse_dictionary(text)
	if envelope.get("format") != FORMAT:
		return {}
	var payload: String = str(envelope.get("payload", ""))
	if _digest(str(envelope.get("salt", "")), payload) != str(envelope.get("hash", "")):
		return {}
	return _parse_dictionary(payload)


static func _digest(salt: String, payload: String) -> String:
	return ("%s:%s:%s" % [PEPPER, salt, payload]).sha256_text()


## Usa a instância de JSON (e não JSON.parse_string) para não poluir o console com arquivos inválidos.
static func _parse_dictionary(text: String) -> Dictionary:
	var json: JSON = JSON.new()
	if json.parse(text) != OK or not json.data is Dictionary:
		return {}
	return json.data
