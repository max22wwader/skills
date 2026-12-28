extends Node
## Autoload "InputRouter": entrada unificada para teclado/mouse, gamepad e toque.
##
## O jogo consulta apenas AÇÕES (move_vector(), Input.is_action_just_pressed(&"interact")), nunca teclas.
## No toque, VirtualJoystick e os TouchScreenButton (propriedade "action") acionam as mesmas ações.
## `device_changed` serve para trocar os ícones de ajuda e mostrar ou esconder os controles de toque.

signal device_changed(device: Device)

enum Device { KEYBOARD_MOUSE, GAMEPAD, TOUCH }

const STICK_DEADZONE: float = 0.25

## Teclas são físicas (posição no teclado), então WASD funciona também em ABNT2 e AZERTY.
const KEYS: Dictionary[StringName, Array] = {
	&"move_left": [KEY_A, KEY_LEFT],
	&"move_right": [KEY_D, KEY_RIGHT],
	&"move_up": [KEY_W, KEY_UP],
	&"move_down": [KEY_S, KEY_DOWN],
	&"interact": [KEY_E],
	&"use_tool": [KEY_SPACE],
	&"inventory": [KEY_I, KEY_TAB],
	&"pause": [KEY_ESCAPE],
}
const MOUSE_BUTTONS: Dictionary[StringName, MouseButton] = {
	&"use_tool": MOUSE_BUTTON_LEFT,
	&"interact": MOUSE_BUTTON_RIGHT,
}
const PAD_BUTTONS: Dictionary[StringName, JoyButton] = {
	&"move_left": JOY_BUTTON_DPAD_LEFT,
	&"move_right": JOY_BUTTON_DPAD_RIGHT,
	&"move_up": JOY_BUTTON_DPAD_UP,
	&"move_down": JOY_BUTTON_DPAD_DOWN,
	&"interact": JOY_BUTTON_A,
	&"use_tool": JOY_BUTTON_X,
	&"inventory": JOY_BUTTON_Y,
	&"pause": JOY_BUTTON_START,
}
## Ação -> [eixo, sentido].
const PAD_AXES: Dictionary[StringName, Array] = {
	&"move_left": [JOY_AXIS_LEFT_X, -1.0],
	&"move_right": [JOY_AXIS_LEFT_X, 1.0],
	&"move_up": [JOY_AXIS_LEFT_Y, -1.0],
	&"move_down": [JOY_AXIS_LEFT_Y, 1.0],
}

var device: Device = Device.KEYBOARD_MOUSE


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_register_actions()
	if DisplayServer.is_touchscreen_available():
		device = Device.TOUCH


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch or event is InputEventScreenDrag:
		_set_device(Device.TOUCH)
	elif event is InputEventJoypadButton:
		_set_device(Device.GAMEPAD)
	elif event is InputEventJoypadMotion:
		# Ignora o ruído do analógico parado.
		if absf((event as InputEventJoypadMotion).axis_value) > STICK_DEADZONE:
			_set_device(Device.GAMEPAD)
	elif event is InputEventKey or event is InputEventMouse:
		# O Godot gera eventos de mouse a partir do toque; eles não contam como mouse.
		if event.device != InputEvent.DEVICE_ID_EMULATION:
			_set_device(Device.KEYBOARD_MOUSE)


## Direção de movimento com intensidade de 0 a 1, igual para os três tipos de entrada.
func move_vector() -> Vector2:
	return Input.get_vector(&"move_left", &"move_right", &"move_up", &"move_down")


func _set_device(value: Device) -> void:
	if device != value:
		device = value
		device_changed.emit(device)


func _register_actions() -> void:
	for action: StringName in KEYS:
		if InputMap.has_action(action):
			continue  # Definida no editor: respeita a configuração do projeto.
		InputMap.add_action(action, STICK_DEADZONE)
		for key: Key in KEYS[action]:
			var key_event: InputEventKey = InputEventKey.new()
			key_event.physical_keycode = key
			_bind(action, key_event)
		if MOUSE_BUTTONS.has(action):
			var mouse_event: InputEventMouseButton = InputEventMouseButton.new()
			mouse_event.button_index = MOUSE_BUTTONS[action]
			_bind(action, mouse_event)
		if PAD_BUTTONS.has(action):
			var pad_event: InputEventJoypadButton = InputEventJoypadButton.new()
			pad_event.button_index = PAD_BUTTONS[action]
			_bind(action, pad_event)
		if PAD_AXES.has(action):
			var axis_event: InputEventJoypadMotion = InputEventJoypadMotion.new()
			axis_event.axis = PAD_AXES[action][0]
			axis_event.axis_value = PAD_AXES[action][1]
			_bind(action, axis_event)


func _bind(action: StringName, event: InputEvent) -> void:
	event.device = -1  # Aceita qualquer teclado ou controle conectado.
	InputMap.action_add_event(action, event)
