# E/S para Godot 4.x (carregado só quando a versão maior é 4).
static func read(path):
	if not FileAccess.file_exists(path):
		return null
	return FileAccess.get_file_as_string(path)

static func parse(text):
	return JSON.parse_string(text)
