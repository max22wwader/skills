# E/S para Godot 3.x (carregado só quando a versão maior é 3).
static func read(path):
	var f = File.new()
	if f.open(path, File.READ) != OK:
		return null
	var s = f.get_as_text()
	f.close()
	return s

static func parse(text):
	return JSON.parse(text).result
