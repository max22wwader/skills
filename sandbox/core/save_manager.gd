extends Node
## Autoload "SaveManager": grava e carrega partidas em user://saves, sem rede.
##
## Cada sistema registra uma seção com duas funções:
##   on_save() -> Dictionary        estado atual, só com tipos aceitos por JSON
##   on_load(data: Dictionary)      restaura; dicionário VAZIO significa "partida nova"
## As seções carregam na ordem de registro (a ordem dos autoloads em project.godot).
##
## Gravação segura: escreve em .tmp, relê e confere o hash, guarda o anterior em .bak e só então troca.
## Se o jogo fechar em qualquer ponto, sobra pelo menos um arquivo íntegro.

signal game_saved(slot: int)
signal save_failed(slot: int, reason: String)
signal game_loaded(slot: int, result: LoadResult)

enum LoadResult { OK, RECOVERED, NOT_FOUND, CORRUPTED, NEWER_VERSION }

const VERSION: int = 1
const NO_SLOT: int = -1

var save_dir: String = "user://saves"
## Slot em jogo. Sem slot ativo não há salvamento automático.
var active_slot: int = NO_SLOT

var _savers: Dictionary[StringName, Callable] = {}
var _loaders: Dictionary[StringName, Callable] = {}
## Últimos dados conhecidos de cada seção. Preserva o que pertence a nós fora da cena (ex.: jogador
## ainda não instanciado) e entrega os dados a quem se registrar depois do carregamento.
var _cache: Dictionary[StringName, Dictionary] = {}


func _notification(what: int) -> void:
	# Fechar a janela (desktop) ou mandar o app para segundo plano (celular) salva a partida.
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		autosave()


func register_section(key: StringName, on_save: Callable, on_load: Callable) -> void:
	_savers[key] = on_save
	_loaders[key] = on_load
	if _cache.has(key):
		on_load.call(_cache[key])


## Chame em _exit_tree() quando o dono da seção não for um autoload.
func unregister_section(key: StringName) -> void:
	if _savers.has(key):
		_cache[key] = _savers[key].call()
	_savers.erase(key)
	_loaders.erase(key)


func has_slot(slot: int) -> bool:
	return _candidates(slot).any(func(path: String) -> bool: return FileAccess.file_exists(path))


## Zera todos os sistemas e ativa o slot. O arquivo só é tocado no próximo save_game().
func new_game(slot: int) -> void:
	_cache.clear()
	for key: StringName in _loaders:
		_loaders[key].call({})
	active_slot = slot


func autosave() -> void:
	if active_slot != NO_SLOT:
		save_game(active_slot)


func save_game(slot: int) -> bool:
	for key: StringName in _savers:
		_cache[key] = _savers[key].call()
	var text: String = SaveCodec.encode({
		"version": VERSION,
		"saved_at": int(Time.get_unix_time_from_system()),
		"sections": _cache,
	})
	var error: String = _write(slot, text)
	if not error.is_empty():
		push_error("SaveManager: %s" % error)
		save_failed.emit(slot, error)
		return false
	active_slot = slot
	game_saved.emit(slot)
	return true


## Só altera o estado do jogo depois que um arquivo inteiro passou na verificação.
func load_game(slot: int) -> LoadResult:
	var result: LoadResult = LoadResult.NOT_FOUND
	for path: String in _candidates(slot):
		if not FileAccess.file_exists(path):
			continue
		var data: Dictionary = SaveCodec.decode(FileAccess.get_file_as_string(path))
		if data.is_empty():
			result = LoadResult.CORRUPTED
			continue
		if int(data["version"]) > VERSION:
			# Não recorre ao .bak: voltaria o progresso de quem só precisa atualizar o jogo.
			result = LoadResult.NEWER_VERSION
			break
		_apply(_migrate(data))
		active_slot = slot
		result = LoadResult.OK if path == _path(slot) else LoadResult.RECOVERED
		break
	game_loaded.emit(slot, result)
	return result


func delete_slot(slot: int) -> void:
	for path: String in _candidates(slot):
		if FileAccess.file_exists(path):
			DirAccess.remove_absolute(path)
	if active_slot == slot:
		active_slot = NO_SLOT


func _apply(data: Dictionary) -> void:
	_cache.clear()
	var sections: Dictionary = data["sections"]
	for key: String in sections:
		_cache[StringName(key)] = sections[key]
	for key: StringName in _loaders:
		# Seção ausente (save anterior ao sistema existir) começa como partida nova.
		_loaders[key].call(_cache.get(key, {}))


## Ponto único para converter saves antigos quando VERSION subir.
func _migrate(data: Dictionary) -> Dictionary:
	return data


func _path(slot: int) -> String:
	return "%s/slot_%d.json" % [save_dir, slot]


## Do mais novo para o mais antigo: um .tmp íntegro só existe se a troca final foi interrompida.
func _candidates(slot: int) -> Array[String]:
	var main: String = _path(slot)
	var candidates: Array[String] = [main, main + ".tmp", main + ".bak"]
	return candidates


## Devolve a descrição do erro, ou texto vazio se deu certo.
func _write(slot: int, text: String) -> String:
	var main: String = _path(slot)
	var temp: String = main + ".tmp"
	if DirAccess.make_dir_recursive_absolute(save_dir) != OK:
		return "não foi possível criar a pasta de saves"
	var file: FileAccess = FileAccess.open(temp, FileAccess.WRITE)
	if file == null:
		return "não foi possível gravar (%s)" % error_string(FileAccess.get_open_error())
	file.store_string(text)
	file.close()
	if not _is_valid(temp):
		DirAccess.remove_absolute(temp)
		return "o arquivo gravado não passou na verificação (disco cheio?)"
	if FileAccess.file_exists(main):
		# Um principal corrompido nunca substitui o .bak íntegro; fica guardado à parte.
		var destination: String = main + (".bak" if _is_valid(main) else ".corrupt")
		if FileAccess.file_exists(destination):
			DirAccess.remove_absolute(destination)
		if DirAccess.rename_absolute(main, destination) != OK:
			return "não foi possível criar a cópia de segurança"
	if DirAccess.rename_absolute(temp, main) != OK:
		return "não foi possível concluir a gravação"
	return ""


func _is_valid(path: String) -> bool:
	return not SaveCodec.decode(FileAccess.get_file_as_string(path)).is_empty()
