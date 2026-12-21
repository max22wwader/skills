'use strict';
// Passo fixo independente de FPS (módulo puro). VALORES PROVISÓRIOS: step 1/30 s, maxFrame 0.25 s
// (dt real acima disso é cortado: evita a espiral da morte; o tempo excedente é descartado).
function createLoop({ step = 1 / 30, maxFrame = 0.25 } = {}) {
  return { step, maxFrame, acc: 0, paused: false };
}
function advance(loop, dtReal, onStep) {
  if (loop.paused) return loop.acc / loop.step;
  let dt = Number.isFinite(dtReal) && dtReal > 0 ? dtReal : 0;
  if (dt > loop.maxFrame) dt = loop.maxFrame;
  loop.acc += dt;
  const eps = 1e-9;
  while (loop.acc + eps >= loop.step) {
    if (typeof onStep === 'function') onStep(loop.step);
    loop.acc -= loop.step;
  }
  if (loop.acc < 0) loop.acc = 0;
  return loop.acc / loop.step;
}
function pause(loop) { loop.paused = true; return loop; }
function resume(loop) { loop.paused = false; return loop; }

module.exports = { createLoop, advance, pause, resume };
