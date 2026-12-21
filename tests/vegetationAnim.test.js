'use strict';
const test = require('node:test');
const assert = require('node:assert');
const V = require('../src/vegetationAnim');
const ZERO = { x: 0, y: 0, z: 0 };

const leafAt = (y, extra) => Object.assign({ x: 0, y, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, drag: V.LEAF_DRAG, spin: 0, rot: 0, age: 0, landed: false, restT: 0, alpha: 1, dead: false }, extra || {});

test('vegetação: folha solta cai com gravidade e chega ao chão (sem vento)', () => {
  const l = leafAt(5);
  let t = 0;
  while (!l.landed && t < 30) { V.stepFalling(l, 1 / 30, { x: 0, y: 0, z: 0 }); t += 1 / 30; }
  assert.ok(l.landed, 'pousou');
  assert.strictEqual(l.y, 0, 'exatamente no chão');
  assert.ok(t > 2, 'queda não é instantânea (arrasto até a velocidade terminal): ' + t.toFixed(2));
  assert.ok(t < 10, 'mas cai em tempo razoável: ' + t.toFixed(2));
});

test('vegetação: folha dentro de rajada é carregada pelo vento e pousa mais longe', () => {
  const calm = leafAt(4), gust = leafAt(4);
  for (let i = 0; i < 180 && !(calm.landed && gust.landed); i++) {
    V.stepFalling(calm, 1 / 60, { x: 0, y: 0, z: 0 });
    V.stepFalling(gust, 1 / 60, { x: 3, y: 0, z: 0 });
  }
  assert.ok(gust.x > calm.x + 0.5, 'deriva com o vento: ' + gust.x.toFixed(2) + ' x ' + calm.x.toFixed(2));
});

test('vegetação: giro acompanha a queda e para ao pousar', () => {
  const l = leafAt(3, { spin: 4 });
  V.stepFalling(l, 0.5, { x: 0, y: 0, z: 0 });
  assert.ok(l.rot > 1.5, 'girou enquanto caía');
  while (!l.landed) V.stepFalling(l, 1 / 30, { x: 0, y: 0, z: 0 });
  assert.strictEqual(l.spin, 0, 'parou de girar no chão');
});

test('vegetação: folha pousada fica ~20 s, some com fade nos últimos 5 s e então morre', () => {
  const l = leafAt(0.2);
  V.stepFalling(l, 1, { x: 0, y: 0, z: 0 });
  assert.ok(l.landed);
  let t = 0;
  while (!l.dead && t < 40) { V.stepFalling(l, 0.5, { x: 0, y: 0, z: 0 }); t += 0.5; }
  assert.ok(l.dead, 'morreu');
  assert.ok(Math.abs(t - V.LEAF_LIFE) <= 1.5, 'vida pousada ~20 s: ' + t);
  const fresh = leafAt(0); fresh.landed = true; fresh.restT = 1; fresh.alpha = 1;
  V.stepFalling(fresh, 0.1, ZERO);
  assert.strictEqual(fresh.alpha, 1, 'sem fade no começo do repouso');
  const late = leafAt(0); late.landed = true; late.restT = V.LEAF_LIFE - 2; V.stepFalling(late, 0.1, ZERO);
  assert.ok(late.alpha > 0 && late.alpha < 0.6, 'fade nos últimos segundos: ' + late.alpha);
});
test('vegetação: limite de folhas em cena por perfil (celular baixo) e descarte da mais distante', () => {
  assert.strictEqual(V.leafCap('verylow'), 0, 'Muito baixa: nenhuma folha');
  assert.ok(V.leafCap('low') < V.leafCap('medium') && V.leafCap('medium') < V.leafCap('high'), 'cresce com o perfil');
  assert.strictEqual(V.leafCap('high'), 120, 'alto: até 120 folhas');
  const f = new V.FoliageFall(3);
  const focus = { x: 0, z: 0 };
  const mk = (x) => ({ x, y: 2, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, drag: V.LEAF_DRAG, spin: 0, rot: 0, age: 0, landed: false, restT: 0, alpha: 1, dead: false });
  assert.ok(f.spawn(mk(1), focus) && f.spawn(mk(9), focus) && f.spawn(mk(2), focus));
  assert.ok(f.spawn(mk(0.5), focus), 'lotado: aceita e descarta a mais distante');
  assert.strictEqual(f.count, 3, 'nunca passa do limite');
  assert.ok(!f.items.some((it) => it.x === 9), 'a mais distante (x=9) saiu');
  assert.strictEqual(f.dropped, 1);
  assert.strictEqual(new V.FoliageFall(0).spawn(mk(1), focus), false, 'cap 0 recusa tudo');
});

test('vegetação: folhas que caem e pousam saem da lista; as de fora do alcance de LOD são descartadas', () => {
  const f = new V.FoliageFall(10);
  f.spawn({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, drag: V.LEAF_DRAG, spin: 0, rot: 0, age: 0, landed: false, restT: 0, alpha: 1, dead: false }, { x: 0, z: 0 });
  f.spawn({ x: 60, y: 1, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, drag: V.LEAF_DRAG, spin: 0, rot: 0, age: 0, landed: false, restT: 0, alpha: 1, dead: false }, { x: 0, z: 0 });
  f.update(0.1, null, { x: 0, z: 0 }, V.FULL_DETAIL_DIST);
  assert.strictEqual(f.count, 1, 'a longe de Kael (60 m) foi descartada');
  for (let i = 0; i < 1200 && f.count; i++) f.update(1 / 30, null, { x: 0, z: 0 }, V.FULL_DETAIL_DIST);
  assert.strictEqual(f.count, 0, 'depois de pousar e sumir, a lista esvazia');
});

test('vegetação: dobra da grama só nas lâminas dentro de ~1,2 m de Kael', () => {
  const kael = { x: 10, y: 0, z: 10 };
  assert.strictEqual(V.grassBend(kael, { x: 10, y: 0, z: 10 }), 1, 'no pé de Kael: dobra total');
  assert.strictEqual(V.grassBend(kael, { x: 10 + V.GRASS_RADIUS + 0.01, y: 0, z: 10 }), 0, 'fora do raio: nada');
  const inside = V.grassBend(kael, { x: 10.6, y: 0, z: 10 });
  const edge = V.grassBend(kael, { x: 11.1, y: 0, z: 10 });
  assert.ok(inside > edge && edge > 0, 'mais perto, mais dobra');
  const blades = [];
  for (let i = 0; i < 400; i++) blades.push({ x: 10 + (i % 20 - 10) * 0.2, y: 0, z: 10 + (Math.floor(i / 20) - 10) * 0.2 });
  const bent = blades.filter((b) => V.grassBend(kael, b) > 0);
  assert.ok(bent.length > 0 && bent.length < blades.length, 'só um subconjunto curva');
  assert.ok(bent.every((b) => Math.hypot(b.x - kael.x, b.z - kael.z) < V.GRASS_RADIUS), 'todas dentro do raio');
});

test('vegetação: retorno da grama é gradual (~0,6 s) e a subida é rápida', () => {
  let v = 0;
  for (let i = 0; i < 10; i++) v = V.relaxBend(v, 1, 1 / 60);
  assert.ok(v > 0.8, 'sobe rápido: ' + v.toFixed(2));
  let r = 1;
  for (let t = 0; t < 0.6; t += 1 / 60) r = V.relaxBend(r, 0, 1 / 60);
  assert.ok(r < 0.1 && r > 0.001, 'volta quase toda em 0,6 s e não instantaneamente: ' + r.toFixed(3));
  let mid = 1; for (let t = 0; t < 0.1; t += 1 / 60) mid = V.relaxBend(mid, 0, 1 / 60);
  assert.ok(mid > 0.5, 'no começo, ainda quase dobrada (retorno gradual)');
});

test('vegetação: LOD: animação completa só até ~25 m; perfil Muito baixa desliga folhas e pétalas', () => {
  const near = V.lodFor(10, 'high');
  assert.strictEqual(near.tier, 'full'); assert.ok(near.fallingLeaves && near.petals);
  const far = V.lodFor(40, 'high');
  assert.strictEqual(far.tier, 'simple'); assert.strictEqual(far.fallingLeaves, false); assert.strictEqual(far.petals, false);
  const vlow = V.lodFor(5, 'verylow');
  assert.strictEqual(vlow.fallingLeaves, false, 'Muito baixa: sem folhas caindo');
  assert.strictEqual(vlow.petals, false, 'Muito baixa: sem pétalas');
  assert.strictEqual(V.lodFor(NaN, 'high').tier, 'simple', 'distância inválida cai no simples');
  assert.ok(V.lodFor(25, 'medium').tier === 'full' && V.lodFor(25.01, 'medium').tier === 'simple', 'limite exato em 25 m');
});

test('vegetação: chance de soltar folhas só em rajada (acima do limiar)', () => {
  assert.strictEqual(V.releaseChance(2), 0, 'vento calmo não solta');
  assert.strictEqual(V.releaseChance(V.RELEASE_SPEED), 0, 'no limiar, nada');
  const mid = V.releaseChance(V.RELEASE_SPEED * 1.5), strong = V.releaseChance(V.RELEASE_SPEED * 3);
  assert.ok(mid > 0 && strong > mid && strong <= V.RELEASE_MAX + 1e-9, 'cresce com a rajada e tem teto');
});
