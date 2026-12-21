'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');
const St = require('../src/statuses');
const data = loadData();
const spell = (e) => data.raw.spells.spells.find((s) => s.school === e);
const caster = () => ({ stats: { hp: 1000, mana: 9999, attack: 50, defense: 20, magic: 100 }, hp: 1000, mana: 9999, mastery: Object.fromEntries([...data.maps.elements.keys()].map((e) => [e, 7])), cooldowns: {}, rng: () => 0.99 });
const foe = (id, x, y, hp = 500) => ({ id, hp, stats: { hp, defense: 5 }, pos: { x, y }, auras: {} });
const trio = () => [foe('perto', 1, 1), foe('medio', 4, 2), foe('longe', 9, 0)];
const mon = () => ({ ...C.spawnMonster(data, 'MOB_001'), pos: { x: 0, y: 0 } });

test('toda reação tem vfx válido e todo elemento tem cor e nome de aura', () => {
  for (const r of data.raw.elements.reactions) {
    assert.match(r.vfx.color, /^#[0-9a-f]{6}$/i, r.id); assert.ok(r.vfx.particle && r.vfx.label.endsWith('!'), r.id);
    assert.ok(r.vfx.screen_shake >= 0 && r.vfx.screen_shake <= 1, r.id);
  }
  for (const e of data.raw.elements.elements) assert.ok(/^#[0-9a-f]{6}$/i.test(e.color) && e.aura_name, e.id);
});
test('Descarga em Área: só vizinhos dentro do raio de 6 m ficam chocados', () => {
  const n = trio(), t = mon(), c = caster();
  C.castSpell(data, c, spell('ELEM_WATER'), t, 0, { nearby: n }); C.castSpell(data, c, spell('ELEM_ELECTRIC'), t, 1, { nearby: n });
  assert.ok(St.getStatus(n[0], 'shocked', 2) && St.getStatus(n[1], 'shocked', 2)); assert.ok(!St.getStatus(n[2], 'shocked', 2));
});
test('Tempestade de Chamas: raio 5 m, dano propagado de 50%, aura de Fogo e vizinhos fora intactos', () => {
  const n = trio(), t = mon(), c = caster();
  C.castSpell(data, c, spell('ELEM_AIR'), t, 0, { nearby: n });
  const r = C.castSpell(data, c, spell('ELEM_FIRE'), t, 1, { nearby: n });
  assert.equal(r.reaction.id, 'REACT_003'); assert.equal(r.propagated.length, 2);
  assert.equal(r.propagated[0].damage, Math.max(1, Math.round(r.damage * 0.5)));
  assert.equal(n[0].hp, 500 - r.propagated[0].damage); assert.equal(n[2].hp, 500);
  assert.equal(n[0].auras.ELEM_FIRE, 1);
});
test('Colapso Estelar puxa vizinhos até 2 m em direção ao centro', () => {
  const n = trio(), t = mon(), c = caster();
  C.castSpell(data, c, spell('ELEM_GRAVITY'), t, 0, { nearby: n });
  const r = C.castSpell(data, c, spell('ELEM_FIRE'), t, 1, { nearby: n });
  assert.equal(r.reaction.id, 'REACT_010');
  const d = (e) => Math.hypot(e.pos.x, e.pos.y);
  assert.ok(Math.abs(d(n[1]) - (Math.hypot(4, 2) - 2)) < 1e-9); assert.equal(n[2].pos.x, 9);
  assert.equal(n[0].pos.x, 0); assert.equal(r.propagated[0].pulled, Math.hypot(1, 1));
});
test('Ressonância Estilhaçante: -25% de armadura de verdade no golpe seguinte e propaga o efeito', () => {
  const n = trio(), t = mon(), c = caster();
  const base = C.physicalAttack(data, c, mon(), { now: 0, rng: () => 0.99 }).damage;
  C.castSpell(data, c, spell('ELEM_SOUND'), t, 0, { nearby: n });
  const r = C.castSpell(data, c, spell('ELEM_CRYSTAL'), t, 1, { nearby: n });
  assert.equal(r.reaction.id, 'REACT_009');
  assert.ok(St.getStatus(t, 'armor_shred', 2) && St.getStatus(n[0], 'armor_shred', 2)); assert.ok(!St.getStatus(n[2], 'armor_shred', 2));
  assert.equal(St.armorShredMultiplier(t, 2), 0.75);
  const fresh = mon(), shred = mon(); St.addStatus(shred, 'armor_shred', { until: 99, debuff: true, armorShred: 0.25 });
  const a = { stats: { attack: 80 }, rng: () => 0.99 };
  assert.ok(C.physicalAttack(data, a, shred, { now: 0, rng: () => 0.99 }).damage > C.physicalAttack(data, a, fresh, { now: 0, rng: () => 0.99 }).damage);
  assert.ok(base > 0);
});
test('sem posição nada se propaga; reação sem raio não propaga', () => {
  const n = [{ id: 'x', hp: 100, stats: { hp: 100, defense: 0 } }], t = { ...C.spawnMonster(data, 'MOB_001') }, c = caster();
  C.castSpell(data, c, spell('ELEM_AIR'), t, 0, { nearby: n }); const r = C.castSpell(data, c, spell('ELEM_FIRE'), t, 1, { nearby: n });
  assert.deepEqual(r.propagated, []); assert.equal(n[0].hp, 100);
  const t2 = mon(), n2 = trio(), c2 = caster();
  C.castSpell(data, c2, spell('ELEM_WATER'), t2, 0, { nearby: n2 }); const r2 = C.castSpell(data, c2, spell('ELEM_ICE'), t2, 1, { nearby: n2 });
  assert.equal(r2.reaction.id, 'REACT_002'); assert.deepEqual(r2.propagated, []);
});
test('validador exige vfx e cor de elemento', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'data'))) fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(dir, f));
  const file = path.join(dir, 'elements.json'), j = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete j.reactions[0].vfx; j.reactions[1].vfx.screen_shake = 5; delete j.elements[0].color;
  fs.writeFileSync(file, JSON.stringify(j));
  const e = loadData(dir).errors.join('|');
  assert.ok(e.includes('REACT_001.vfx: ausente') && e.includes('screen_shake') && e.includes('elements.ELEM_PHYSICAL'), e);
});
