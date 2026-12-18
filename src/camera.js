'use strict';
// Câmera (pura, passo fixo, sem DOM/engine). Estado: { focus:{x,y}, pos:{x,y}, height, distance, yaw (rad), shake 0..1, offset:{x,y}, time }.
// Alvo: { pos:{x,y}, facing?:{x,y} }. `shake(cam, intensity)` recebe vfx.screen_shake (0..1) das reações.
// Valores PROVISÓRIOS (ajustar em playtest):
//   modo        distância  altura  suavização(1/s)  avanço do enquadramento (m à frente do facing)
//   exploration    8.0      5.0        6                 1.5
//   combat        10.0      7.0       10                 0.5
//   narrative      4.0      2.0        3                 0
//   Seguimento exponencial: alpha = 1 - exp(-k*dt) (independente de FPS). Rotação (yaw) com a mesma suavização.
//   Colisão: amostra o raio foco->câmera; se há obstáculo, aproxima com margem 0.3 m (distância mínima 1.0 m);
//   aproxima instantaneamente e afasta suavemente (rate 4/s).
//   Tremor: amplitude máx 0.4 m x intensidade; decai 2.0 intensidade/s. Acessibilidade (reduceMotion): sem suavização e sem tremor.
const MODES = {
  exploration: { distance: 8, height: 5, smooth: 6, lead: 1.5 },
  combat: { distance: 10, height: 7, smooth: 10, lead: 0.5 },
  narrative: { distance: 4, height: 2, smooth: 3, lead: 0 },
};
const SHAKE_MAX = 0.4;
const SHAKE_DECAY = 2.0;
const MIN_DISTANCE = 1.0;
const COLLISION_MARGIN = 0.3;
const RECOVER_RATE = 4;
const SAMPLES = 24;

function createCamera(extra = {}) {
  return { focus: { x: 0, y: 0 }, pos: { x: 0, y: 0 }, height: 5, distance: 8, yaw: 0, shake: 0, offset: { x: 0, y: 0 }, time: 0, mode: 'exploration', ...extra };
}

const alphaFor = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function inside(p, c) {
  if (c.type === 'circle') return Math.hypot(p.x - c.x, p.y - c.y) <= c.r;
  return p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
}

// Maior distância livre (0..maxD) do foco ao longo de dir.
function freeDistance(focus, dir, maxD, colliders) {
  for (let i = 1; i <= SAMPLES; i++) {
    const d = (maxD * i) / SAMPLES;
    const p = { x: focus.x + dir.x * d, y: focus.y + dir.y * d };
    if (colliders.some((c) => inside(p, c))) return Math.max(0, (maxD * (i - 1)) / SAMPLES);
  }
  return maxD;
}

function shake(cam, intensity) {
  const v = Math.max(0, Math.min(1, Number(intensity) || 0));
  cam.shake = Math.max(cam.shake || 0, v);
  return cam;
}

// opts: { colliders, yaw (rad alvo), reduceMotion }
function stepCamera(cam, target, dt, mode = 'exploration', opts = {}) {
  const cfg = MODES[mode] || MODES.exploration;
  const reduce = !!opts.reduceMotion;
  cam.mode = MODES[mode] ? mode : 'exploration';
  cam.time += dt;

  // enquadramento: ponto de foco levemente à frente de quem se move
  const f = target.facing || { x: 0, y: 0 };
  const fl = Math.hypot(f.x, f.y) || 1;
  const goal = { x: target.pos.x + (f.x / fl) * cfg.lead, y: target.pos.y + (f.y / fl) * cfg.lead };
  const a = reduce ? 1 : alphaFor(cfg.smooth, dt);
  cam.focus = { x: cam.focus.x + (goal.x - cam.focus.x) * a, y: cam.focus.y + (goal.y - cam.focus.y) * a };
  cam.height += (cfg.height - cam.height) * a;

  if (opts.yaw != null) cam.yaw = wrap(cam.yaw + wrap(opts.yaw - cam.yaw) * a);

  // distância desejada com limite por colisão
  const dir = { x: -Math.cos(cam.yaw), y: -Math.sin(cam.yaw) };
  let wanted = cfg.distance;
  if (opts.colliders && opts.colliders.length) {
    const free = freeDistance(cam.focus, dir, cfg.distance, opts.colliders);
    wanted = Math.max(MIN_DISTANCE, Math.min(cfg.distance, free - COLLISION_MARGIN));
  }
  if (wanted < cam.distance || reduce) cam.distance = wanted;
  else cam.distance += (wanted - cam.distance) * alphaFor(RECOVER_RATE, dt);
  cam.pos = { x: cam.focus.x + dir.x * cam.distance, y: cam.focus.y + dir.y * cam.distance };

  // tremor
  if (reduce) { cam.shake = 0; cam.offset = { x: 0, y: 0 }; }
  else {
    const s = cam.shake;
    cam.offset = { x: Math.sin(cam.time * 47) * SHAKE_MAX * s, y: Math.cos(cam.time * 61) * SHAKE_MAX * s };
    cam.shake = Math.max(0, s - SHAKE_DECAY * dt);
  }
  return cam;
}

module.exports = { MODES, SHAKE_MAX, createCamera, stepCamera, shake };
