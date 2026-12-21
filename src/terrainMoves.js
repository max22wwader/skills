'use strict';
// Mecânicas de terreno do herói (puro, sem DOM/engine): natação, deslize em declives e escalada em paredes.
// Referências de design: Breath of the Wild (escalada gasta estamina e não recupera subindo; quem sobe precisa planejar)
// e a leitura de Ghost of Tsushima de água profunda como terreno lento, sem sprint.
// Valores PROVISÓRIOS (ajustar em playtest).
//   SWIM_DEPTH 0.9 m | SWIM_MULT 0.5 | SLIDE_GRADE 0.85 (~40°) | SLIDE_ACCEL 9 m/s² | SLIDE_MAX 7 m/s
//   CLIMB_GRADE 1.3 (~52°) | CLIMB_SPEED 1.2 m/s | CLIMB_COST 14 estamina/s
// Grau (grade) = |dh/ds|: 0 é plano, 1 é 45°, >1.3 é parede. Direção "morro acima" = ∇h normalizado.

const SWIM_DEPTH = 0.9;
const SWIM_MULT = 0.5;
const SLIDE_GRADE = 0.85;
const SLIDE_ACCEL = 9;
const SLIDE_MAX = 7;
const SLIDE_FRICTION = 3;
const CLIMB_GRADE = 1.3;
const CLIMB_SPEED = 1.2;
const CLIMB_COST = 14;

// Gradiente do terreno por diferença finita. heightAt(x, y) devolve a altura (m).
function gradientAt(heightAt, x, y, eps = 0.4) {
  const gx = (heightAt(x + eps, y) - heightAt(x - eps, y)) / (2 * eps);
  const gy = (heightAt(x, y + eps) - heightAt(x, y - eps)) / (2 * eps);
  const grade = Math.hypot(gx, gy);
  return { gx, gy, grade, up: grade > 1e-9 ? { x: gx / grade, y: gy / grade } : { x: 0, y: 0 } };
}

// Profundidade de água acima dos pés. waterZ = altura da superfície; groundZ = altura do chão.
const waterDepth = (groundZ, waterZ) => Math.max(0, waterZ - groundZ);
const isSwimming = (groundZ, waterZ) => waterDepth(groundZ, waterZ) >= SWIM_DEPTH;

// Modo do herói neste quadro. Prioridade: nado > escalada > deslize > andar.
// wantsForward: o jogador empurra o analógico/teclas na direção do morro. stamina: estamina atual.
function terrainMode({ grade, groundZ, waterZ, wantsForward, stamina }) {
  if (isSwimming(groundZ, waterZ)) return 'swim';
  if (grade >= CLIMB_GRADE && wantsForward && stamina > 0) return 'climb';
  if (grade >= SLIDE_GRADE) return 'slide';
  return 'walk';
}

// Velocidade de deslize: ganha velocidade morro abaixo; sem entrada, decai com atrito quando o declive suaviza.
// slideVel: {x,y}; down: direção morro abaixo normalizada ({x,y}); grade: grau atual.
function stepSlide(slideVel, down, grade, dt) {
  let { x, y } = slideVel;
  if (grade >= SLIDE_GRADE) {
    x += down.x * SLIDE_ACCEL * dt;
    y += down.y * SLIDE_ACCEL * dt;
  } else {
    const k = Math.max(0, 1 - SLIDE_FRICTION * dt);
    x *= k; y *= k;
  }
  const sp = Math.hypot(x, y);
  if (sp > SLIDE_MAX) { x *= SLIDE_MAX / sp; y *= SLIDE_MAX / sp; }
  if (Math.hypot(x, y) < 0.05) return { x: 0, y: 0 };
  return { x, y };
}

// Escalada: a cada quadro, consome estamina. Devolve { speed, cost, ok }.
// ok = false quando a estamina acabou: o herói solta a parede e vira deslize.
function stepClimb(stamina, dt) {
  const cost = CLIMB_COST * dt;
  if (stamina < cost) return { speed: 0, cost: Math.max(0, stamina), ok: false };
  return { speed: CLIMB_SPEED, cost, ok: true };
}

module.exports = {
  SWIM_DEPTH, SWIM_MULT, SLIDE_GRADE, SLIDE_ACCEL, SLIDE_MAX, CLIMB_GRADE, CLIMB_SPEED, CLIMB_COST,
  gradientAt, waterDepth, isSwimming, terrainMode, stepSlide, stepClimb,
};
