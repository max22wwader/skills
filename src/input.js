'use strict';
// Camada de comandos comum (módulo puro). O núcleo só vê comandos { action, value }, nunca teclas.
// VALORES PROVISÓRIOS (a confirmar): teclas padrão, nomes dos botões virtuais de gamepad/toque,
// zona morta 0.15 e raio 50 px do joystick virtual.
// Eventos brutos aceitos por resolve: { source:'keyboard'|'gamepad'|'touch', key, pressed? (padrão true) }
//   e { source:'joystick', dx, dy, deadzone?, radius? } para o joystick virtual (movimento).
const DEFAULT_BINDINGS = {
  move_up: { keyboard: ['w', 'ArrowUp'], gamepad: ['dpad_up'], touch: [] },
  move_down: { keyboard: ['s', 'ArrowDown'], gamepad: ['dpad_down'], touch: [] },
  move_left: { keyboard: ['a', 'ArrowLeft'], gamepad: ['dpad_left'], touch: [] },
  move_right: { keyboard: ['d', 'ArrowRight'], gamepad: ['dpad_right'], touch: [] },
  interact: { keyboard: ['e'], gamepad: ['button_x'], touch: ['btn_interact'] },
  jump: { keyboard: [' '], gamepad: ['button_a'], touch: ['btn_jump'] },
  menu: { keyboard: ['Escape'], gamepad: ['button_start'], touch: ['btn_menu'] },
};
for (let n = 1; n <= 9; n++) {
  DEFAULT_BINDINGS['spell_' + n] = { keyboard: [String(n)], gamepad: n <= 4 ? ['button_' + ['a', 'b', 'x', 'y'][n - 1] + '_alt'] : [], touch: ['btn_spell_' + n] };
}
const SOURCES = ['keyboard', 'gamepad', 'touch'];

function createInputMap(bindings) {
  const map = {};
  const src = bindings || DEFAULT_BINDINGS;
  for (const [a, b] of Object.entries(src)) {
    map[a] = {};
    for (const s of SOURCES) map[a][s] = [...((b && b[s]) || [])];
  }
  return map;
}

function rebind(map, action, source, key) {
  if (!map[action]) return { ok: false, reason: 'acao_desconhecida' };
  if (!SOURCES.includes(source)) return { ok: false, reason: 'fonte_invalida' };
  for (const [a, b] of Object.entries(map)) {
    if (a !== action && b[source].includes(key)) return { ok: false, reason: 'conflito', with: a };
  }
  map[action][source] = [key];
  return { ok: true };
}

// Vetor (dx,dy) -> { x, y } com magnitude 0..1; abaixo da zona morta => 0; reescala após a zona morta.
function joystick(dx, dy, { deadzone = 0.15, radius = 50 } = {}) {
  const r = radius > 0 ? radius : 50;
  const mag = Math.hypot(dx || 0, dy || 0) / r;
  if (!(mag > deadzone)) return { x: 0, y: 0 };
  const m = Math.min(1, mag);
  const scaled = Math.min(1, (m - deadzone) / (1 - deadzone || 1));
  const k = scaled / mag;
  return { x: (dx / r) * k * 1, y: (dy / r) * k * 1 };
}

function actionFor(map, source, key) {
  for (const [a, b] of Object.entries(map)) if (b[source] && b[source].includes(key)) return a;
  return null;
}

// `held` (opcional): Set de ações de movimento já seguradas (persiste entre quadros; o chamador guarda e reutiliza).
function resolve(map, rawEvents = [], held = new Set()) {
  const out = [];
  let stick = null;
  for (const ev of rawEvents || []) {
    if (!ev) continue;
    if (ev.source === 'joystick') { stick = joystick(ev.dx, ev.dy, ev); continue; }
    const a = actionFor(map, ev.source, ev.key);
    if (!a) continue;
    const down = ev.pressed !== false;
    if (/^move_/.test(a)) { if (down) held.add(a); else held.delete(a); }
    else if (down) out.push({ action: a, value: 1 });
  }
  let x = (held.has('move_right') ? 1 : 0) - (held.has('move_left') ? 1 : 0);
  let y = (held.has('move_down') ? 1 : 0) - (held.has('move_up') ? 1 : 0);
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  if (stick && (stick.x || stick.y)) { x = stick.x; y = stick.y; }
  if (x || y) out.unshift({ action: 'move', value: { x, y } });
  return out;
}

module.exports = { DEFAULT_BINDINGS, createInputMap, rebind, joystick, resolve };
