'use strict';
// Animação natural da vegetação (fase 4a). Funções puras e determinísticas (sem THREE, sem DOM).
// Usado por web3d/main3d.js: folhas e pétalas que se soltam em rajadas, dobra da grama perto de Kael e LOD por distância.
// Eixos: x, z = plano do chão; y = altura (m). Velocidades em m/s; tempos em s.
// Valores PROVISÓRIOS (ajustar em playtest).

const GRAVITY = 9.8;            // m/s²
const LEAF_DRAG = 9;            // 1/s: folha arrasta-se rápido até a velocidade terminal (~1 m/s)
const PETAL_DRAG = 6;           // 1/s: pétala um pouco mais leve que folha
const SUBSTEP = 1 / 60;         // passo interno da física (estável mesmo com frame longo)
const LEAF_LIFE = 20;           // s pousada antes de sumir
const LEAF_FADE = 5;            // s finais de fade (alpha cai de 1 a 0)
const FULL_DETAIL_DIST = 25;    // m: animação completa (folhas/pétalas) só até aqui de Kael
const GRASS_RADIUS = 1.2;       // m: raio da dobra da grama ao redor de Kael
const GRASS_RISE_TAU = 0.05;    // s: a grama se dobra rápido...
const GRASS_RETURN_TAU = 0.2;   // s: ...e volta devagar (~5% após 0,6 s)
const RELEASE_SPEED = 5.5;      // m/s do vento (já escalado) acima do qual a copa solta folhas
const RELEASE_MAX = 0.35;       // chance máxima de soltar uma folha por checagem
const LEAF_WIND_SCALE = 0.35;   // folha é mais leve que o ar: fração da velocidade do vento global
const LEAF_CAP = { verylow: 0, low: 30, medium: 60, high: 120 }; // folhas e pétalas simultâneas (celular: baixo)

const ZERO = { x: 0, y: 0, z: 0 };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (t) => { const u = clamp01(t); return u * u * (3 - 2 * u); };

// Limite de folhas/pétalas em cena pelo perfil gráfico (Muito baixa = nenhuma).
function leafCap(profile) {
  return Object.prototype.hasOwnProperty.call(LEAF_CAP, profile) ? LEAF_CAP[profile] : LEAF_CAP.low;
}

// Nível de detalhe por distância de Kael. Tier 'full' anima folhas/pétalas; 'simple' só recebe o vento global.
function lodFor(distance, profile) {
  const cap = leafCap(profile);
  const full = Number.isFinite(distance) && distance <= FULL_DETAIL_DIST;
  return { tier: full ? 'full' : 'simple', fallingLeaves: full && cap > 0, petals: full && cap > 0, cap };
}

// Peso 0..1 da dobra de uma lâmina de grama: 1 no pé de Kael, 0 a partir de GRASS_RADIUS (só o plano x/z conta).
function grassBend(kaelPos, blade, radius = GRASS_RADIUS) {
  const dx = blade.x - kaelPos.x, dz = blade.z - kaelPos.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d >= radius) return 0;
  return smooth01(1 - d / radius);
}

// Aproxima `cur` de `target` com constantes de tempo diferentes para subir (rápido) e descer (retorno gradual).
function relaxBend(cur, target, dt) {
  const tau = target > cur ? GRASS_RISE_TAU : GRASS_RETURN_TAU;
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return cur + (target - cur) * k;
}

// Passo de uma folha/pétala: arrasto em direção ao vento, gravidade, giro, pouso e desaparecimento.
// leaf: { x, y, z, vx, vy, vz, ground, drag, spin, rot, age, landed, restT, alpha, dead }. Devolve o próprio leaf (muta).
function stepFalling(leaf, dt, wind) {
  if (leaf.dead) return leaf;
  const w = wind || ZERO;
  let remain = Math.max(0, dt);
  const drag = leaf.drag != null ? leaf.drag : LEAF_DRAG;
  while (remain > 1e-9) {
    if (leaf.landed) { leaf.restT += remain; break; } // o tempo que sobra depois do pouso conta como repouso
    const h = Math.min(SUBSTEP, remain);
    remain -= h;
    leaf.vx += drag * (w.x - leaf.vx) * h;
    leaf.vz += drag * (w.z - leaf.vz) * h;
    leaf.vy += (-GRAVITY - drag * (leaf.vy - w.y)) * h;
    leaf.x += leaf.vx * h; leaf.y += leaf.vy * h; leaf.z += leaf.vz * h;
    leaf.rot += leaf.spin * h;
    leaf.age += h;
    if (leaf.y <= leaf.ground) {
      leaf.y = leaf.ground; leaf.landed = true; leaf.vx = leaf.vy = leaf.vz = 0; leaf.spin = 0; leaf.restT = 0;
    }
  }
  if (leaf.landed) {
    leaf.alpha = leaf.restT > LEAF_LIFE - LEAF_FADE ? clamp01((LEAF_LIFE - leaf.restT) / LEAF_FADE) : 1;
    if (leaf.restT >= LEAF_LIFE) { leaf.dead = true; leaf.alpha = 0; }
  }
  return leaf;
}

// Conjunto de folhas/pétalas em cena, com limite. Ao lotar, a mais distante de Kael é descartada.
class FoliageFall {
  constructor(cap) {
    this.cap = Math.max(0, Math.floor(cap || 0));
    this.items = [];
    this.dropped = 0; // descartadas por limite ou distância (estatística de teste)
  }
  get count() { return this.items.length; }
  // Aceita um item (folha/pétala). Devolve false se o perfil não permite (cap 0) ou se não há lugar.
  spawn(item, focus) {
    if (this.cap <= 0) return false;
    if (this.items.length >= this.cap) {
      const k = farthestIndex(this.items, focus);
      if (k < 0) return false;
      this.items.splice(k, 1); this.dropped++;
    }
    this.items.push(item);
    return true;
  }
  // Avança todos; remove os mortos e os que passaram de maxDist de focus (animação só perto de Kael).
  update(dt, windAt, focus, maxDist) {
    const lim = maxDist != null ? maxDist * maxDist : Infinity;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (focus && lim !== Infinity) {
        const dx = it.x - focus.x, dz = it.z - focus.z;
        if (dx * dx + dz * dz > lim) { this.items.splice(i, 1); this.dropped++; continue; }
      }
      const w = windAt ? windAt(it.x, it.y, it.z) : ZERO;
      stepFalling(it, dt, w);
      if (it.dead) this.items.splice(i, 1);
    }
  }
}

function farthestIndex(items, focus) {
  if (!focus) return items.length ? 0 : -1;
  let best = -1, bd = -1;
  for (let i = 0; i < items.length; i++) {
    const dx = items[i].x - focus.x, dz = items[i].z - focus.z, d = dx * dx + dz * dz;
    if (d > bd) { bd = d; best = i; }
  }
  return best;
}

// Chance de uma copa soltar folha numa checagem, a partir da velocidade do vento (rajada = acima do limiar).
function releaseChance(speed, threshold = RELEASE_SPEED) {
  if (!(speed > threshold)) return 0;
  return Math.min(1, (speed - threshold) / threshold) * RELEASE_MAX;
}

module.exports = {
  GRAVITY, LEAF_DRAG, PETAL_DRAG, LEAF_LIFE, LEAF_FADE, FULL_DETAIL_DIST, GRASS_RADIUS, GRASS_RISE_TAU, GRASS_RETURN_TAU,
  RELEASE_SPEED, RELEASE_MAX, LEAF_WIND_SCALE, LEAF_CAP,
  leafCap, lodFor, grassBend, relaxBend, stepFalling, FoliageFall, releaseChance,
};
