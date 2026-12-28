class_name VirtualJoystick
extends Control
## Analógico de toque. Aciona as mesmas ações move_* do teclado e do gamepad.
## Aparece sozinho quando o jogador toca na tela e some quando ele usa outro dispositivo.

const NO_TOUCH: int = -1

@export var radius: float = 90.0

var _touch_index: int = NO_TOUCH
var _direction: Vector2 = Vector2.ZERO


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	InputRouter.device_changed.connect(_on_device_changed)
	_on_device_changed(InputRouter.device)


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch: InputEventScreenTouch = event
		if touch.pressed and _touch_index == NO_TOUCH and get_global_rect().has_point(touch.position):
			_touch_index = touch.index
			_move_to(touch.position)
		elif not touch.pressed and touch.index == _touch_index:
			_release()
	elif event is InputEventScreenDrag and (event as InputEventScreenDrag).index == _touch_index:
		_move_to((event as InputEventScreenDrag).position)


func _draw() -> void:
	draw_circle(size / 2.0, radius, Color(1, 1, 1, 0.15))
	draw_circle(size / 2.0 + _direction * radius, radius * 0.4, Color(1, 1, 1, 0.45))


func _exit_tree() -> void:
	_release()


func _on_device_changed(device: InputRouter.Device) -> void:
	visible = device == InputRouter.Device.TOUCH
	if not visible:
		_release()


func _move_to(point: Vector2) -> void:
	_apply(((point - get_global_rect().get_center()) / radius).limit_length())


## Só solta as ações se o próprio analógico as pressionou, para não cancelar o teclado ou o gamepad.
func _release() -> void:
	if _touch_index != NO_TOUCH:
		_touch_index = NO_TOUCH
		_apply(Vector2.ZERO)


func _apply(direction: Vector2) -> void:
	_direction = direction
	_set_axis(&"move_left", &"move_right", direction.x)
	_set_axis(&"move_up", &"move_down", direction.y)
	queue_redraw()


func _set_axis(negative: StringName, positive: StringName, value: float) -> void:
	_set_action(negative, -value)
	_set_action(positive, value)


func _set_action(action: StringName, strength: float) -> void:
	if strength > 0.0:
		Input.action_press(action, strength)
	else:
		Input.action_release(action)
