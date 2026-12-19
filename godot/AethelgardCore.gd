extends Node
# Autoload "AethelgardCore" (arquivo NOVO; AethelgardDB.gd não foi alterado).
# Carrega godot/aethelgard-core.js (gerado por `npm run build-godot`) na EXPORTAÇÃO WEB do Godot 4
# e chama o motor de regras em JavaScript (combate, magias, reações, progressão, salvamento...).
# NÃO TESTADO no editor Godot (não há Godot neste ambiente). Só funciona quando OS.has_feature("web").
# Para a exportação incluir o .js: Export > Resources > "Filters to export non-resource files": *.js

var ready_core := false

func _ready() -> void:
	if not OS.has_feature("web"):
		push_warning("AethelgardCore: o motor JavaScript só roda na exportação Web.")
		return
	var f := FileAccess.open("res://aethelgard-core.js", FileAccess.READ)
	if f == null:
		push_error("AethelgardCore: res://aethelgard-core.js não encontrado (copie godot/aethelgard-core.js).")
		return
	JavaScriptBridge.eval(f.get_as_text(), true)
	ready_core = true

# Executa uma expressão JavaScript do motor e devolve o resultado como Variant (via JSON).
# Ex.: AethelgardCore.call_js("Aethelgard.Combat.spawnMonster(Aethelgard.data, 'MOB_001')")
func call_js(expr: String) -> Variant:
	if not ready_core:
		return null
	var out = JavaScriptBridge.eval("JSON.stringify(" + expr + ")", true)
	return null if out == null else JSON.parse_string(str(out))

# Enciclopédia, dispositivo, salvamento etc.: use call_js com Aethelgard.Encyclopedia, Aethelgard.Device, Aethelgard.Save...
