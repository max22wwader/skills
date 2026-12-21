'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const P = require('../src/position');
const St = require('../src/statuses');
const data = loadData();
const spell = (id) => data.maps.spells.get(id);
const mkHero = (extra = {}) => ({ stats: { hp: 200, magic: 40, attack: 20, defense: 5 }, hp: 200, mana: 500, mastery: { ELEM_DARK: 5, ELEM_ARCANE: 5, ELEM_FIRE: 5, ELEM_SPIRIT: 6 }, auras: {}, rng: () => 0.99, ...extra });
const mkMon = (extra = {}) => ({ id: 'M', stats: { hp: 500, defense: 0, attack: 10 }, hp: 500, auras: {}, elements: { primary: [], weak: [], resist: [], immune: [] }, ...extra });

test('behindOf usa facing; sem facing, oposto a quem se aproxima', () => {
  const b = P.behindOf({ pos: { x: 10, y: 0 }, facing: { x: 1, y: 0 } }, { x: 0, y: 0 });
  assert.deepEqual(b, { x: 8.5, y: 0 });
  assert.deepEqual(P.behindOf({ pos: { x: 10, y: 0 } }, { x: 0, y: 0 }), { x: 11.5, y: 0 });
});
test('blink limita a distância máxima', () => {
  const e = { pos: { x: 0, y: 0 } };
  const r = P.blink(e, { x: 30, y: 0 }, 10);
  assert.ok(r.ok && r.clamped); assert.deepEqual(e.pos, { x: 10, y: 0 });
  assert.equal(P.blink({}, { x: 1, y: 1 }).reason, 'sem_posicao');
});
test('Passo das Sombras: vai para trás do alvo e fica furtivo; atacar quebra a furtividade', () => {
  const h = mkHero({ pos: { x: 0, y: 0 } }), m = mkMon({ pos: { x: 6, y: 0 }, facing: { x: -1, y: 0 } });
  const r = C.castSpell(data, h, spell('SPELL_021'), m, 0);
  assert.ok(r.ok && r.teleport.ok);
  assert.deepEqual(h.pos, { x: 7.5, y: 0 });
  assert.ok(St.isStealthed(h, 1)); assert.ok(!St.isStealthed(h, 4));
  C.physicalAttack(data, h, m, { now: 1 });
  assert.ok(!St.isStealthed(h, 1));
});
test('sem posição o teleporte falha sem quebrar a magia', () => {
  const r = C.castSpell(data, mkHero(), spell('SPELL_021'), mkMon(), 0);
  assert.ok(r.ok); assert.equal(r.teleport.reason, 'sem_posicao');
});
test('Fenda Dimensional: usa destino, limitado a 10 m; padrão recua 5 m', () => {
  const h = mkHero({ pos: { x: 0, y: 0 } });
  C.castSpell(data, h, spell('SPELL_011'), mkMon({ pos: { x: 3, y: 0 } }), 0, { destination: { x: 0, y: 40 } });
  assert.deepEqual(h.pos, { x: 0, y: 10 });
  const h2 = mkHero({ pos: { x: 0, y: 0 } });
  C.castSpell(data, h2, spell('SPELL_011'), mkMon({ pos: { x: 3, y: 0 } }), 0);
  assert.deepEqual(h2.pos, { x: -5, y: 0 });
});
test('AoE atinge apenas inimigos com posição dentro do raio', () => {
  const sp = [...data.maps.spells.values()].find((s) => s.effects.some((e) => e.type === 'damage_aoe'));
  const h = mkHero({ mastery: { [sp.school]: 6 } });
  const t = mkMon({ pos: { x: 0, y: 0 } }), near = mkMon({ id: 'N', pos: { x: 3, y: 0 } }), far = mkMon({ id: 'F', pos: { x: 9, y: 0 } }), nopos = mkMon({ id: 'X' });
  const r = C.castSpell(data, h, sp, t, 0, { nearby: [near, far, nopos] });
  assert.ok(r.ok);
  assert.equal(r.aoe.length, 1); assert.equal(r.aoe[0].target, 'N');
  assert.ok(near.hp < 500); assert.equal(far.hp, 500); assert.equal(nopos.hp, 500);
  const r2 = C.castSpell(data, mkHero({ mastery: { [sp.school]: 6 } }), sp, mkMon(), 0, { nearby: [near] });
  assert.deepEqual(r2.aoe, []);
});
