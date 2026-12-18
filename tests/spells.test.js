'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const C = require('../src/combat');

const data = loadData();
const sp = (id) => data.maps.spells.get(id);
const caster = (over = {}) => ({
  stats: { hp: 1000, mana: 9999, attack: 50, defense: 20, magic: 100, speed: 10 }, hp: 1000, mana: 9999,
  mastery: Object.fromEntries([...data.maps.elements.keys()].map((e) => [e, 7])), cooldowns: {}, rng: () => 0.99, ...over,
});

const EXPECT = {
  SPELL_013: ['ELEM_FIRE', 5, 75, 18, 95], SPELL_014: ['ELEM_WATER', 5, 70, 16, 85], SPELL_015: ['ELEM_ICE', 3, 42, 8, 55],
  SPELL_016: ['ELEM_ELECTRIC', 5, 80, 20, 100], SPELL_017: ['ELEM_EARTH', 4, 60, 14, 75], SPELL_018: ['ELEM_AIR', 4, 58, 15, 68],
  SPELL_019: ['ELEM_NATURE', 3, 38, 12, 45], SPELL_020: ['ELEM_LIGHT', 6, 95, 24, 120], SPELL_021: ['ELEM_DARK', 2, 28, 8, 0],
  SPELL_022: ['ELEM_SPIRIT', 6, 110, 35, 0], SPELL_023: ['ELEM_ARCANE', 7, 130, 40, 150], SPELL_024: ['ELEM_BLOOD', 3, 0.08, 10, 52],
};

test('24 magias: as 12 novas têm escola, grau, custo, recarga e poder-base do plano', () => {
  assert.strictEqual(data.maps.spells.size, 24);
  for (const [id, [school, grade, cost, cd, bp]] of Object.entries(EXPECT)) {
    const s = sp(id);
    assert.deepStrictEqual([s.school, s.grade, s.cost, s.cooldown_seconds, s.base_power], [school, grade, cost, cd, bp], id);
    assert.ok(s.effects.length > 0 && s.description, id);
  }
  assert.strictEqual(sp('SPELL_024').cost_type, 'hp_percent');
});

test('cada escola de elemento tem ao menos 2 magias (1 original + novas), exceto Físico', () => {
  const by = {};
  for (const s of data.maps.spells.values()) by[s.school] = (by[s.school] || 0) + 1;
  assert.ok(Object.values(by).every((n) => n >= 2), JSON.stringify(by));
});

test('domínio insuficiente bloqueia as magias de grau alto', () => {
  const c = caster({ mastery: { ELEM_ARCANE: 6 } });
  assert.strictEqual(C.castSpell(data, c, sp('SPELL_023'), C.spawnMonster(data, 'MOB_001'), 0).reason, 'dominio_insuficiente');
});

test('magias de dano causam dano; as de poder 0 (Passo das Sombras, Legião) não', () => {
  for (const id of ['SPELL_013', 'SPELL_014', 'SPELL_015', 'SPELL_017', 'SPELL_018', 'SPELL_023']) {
    const r = C.castSpell(data, caster(), sp(id), C.spawnMonster(data, 'MOB_001'), 0);
    assert.ok(r.ok && r.damage > 0, id);
  }
  for (const id of ['SPELL_021', 'SPELL_022']) assert.strictEqual(C.castSpell(data, caster(), sp(id), C.spawnMonster(data, 'MOB_001'), 0).damage, 0, id);
});

test('Dreno Vital: custa 8% do HP, causa dano e recupera 40% dele (limitado ao máximo)', () => {
  const c = caster({ hp: 500 });
  const r = C.castSpell(data, c, sp('SPELL_024'), C.spawnMonster(data, 'MOB_001'), 0);
  assert.ok(r.ok && r.damage > 0);
  const hp0 = data.maps.monsters.get('MOB_001').stats.hp;
  assert.strictEqual(r.lifesteal, Math.round(Math.min(r.damage, hp0) * 0.4)); // sobre o dano efetivo
  assert.strictEqual(c.hp, 500 - 80 + r.lifesteal);
  const full = caster({ hp: 1000 });
  const r2 = C.castSpell(data, full, sp('SPELL_024'), C.spawnMonster(data, 'MOB_001'), 0);
  assert.strictEqual(full.hp, 1000 - 80 + r2.lifesteal);
  assert.ok(full.hp <= 1000);
  const nearMax = caster({ hp: 1000 }); nearMax.stats.hp = 930; // teto menor que hp-80+cura: limita ao máximo
  C.castSpell(data, nearMax, sp('SPELL_024'), C.spawnMonster(data, 'MOB_001'), 0);
  assert.strictEqual(nearMax.hp, 930);
});

test('Dreno Vital não cura quando o alvo é imune (dano 0)', () => {
  const imune = C.spawnMonster(data, 'MOB_001');
  imune.elements = { primary: ['ELEM_BLOOD'], weak_to: [], resistant_to: [], immune_to: ['ELEM_BLOOD'] };
  const c = caster({ hp: 500 });
  const r = C.castSpell(data, c, sp('SPELL_024'), imune, 0);
  assert.strictEqual(r.damage, 0);
  assert.strictEqual(r.lifesteal, undefined);
});

test('Tempestade de Raios: +25% em alvo com Aura de Água dentro da janela; sem bônus fora dela', () => {
  const base = (now, aura) => {
    const t = C.spawnMonster(data, 'MOB_002'); t.auras = aura === undefined ? {} : { ELEM_WATER: aura };
    return C.castSpell(data, caster(), sp('SPELL_016'), t, now);
  };
  const dry = base(10, undefined);
  const wet = base(10, 8); // aura há 2s
  const stale = base(100, 8); // aura há 92s
  assert.strictEqual(stale.damage, dry.damage);
  assert.ok(wet.damage > dry.damage);
  const noReact = (a) => ({ ...a, reaction: null });
  assert.ok(noReact(wet).damage >= Math.floor(dry.damage * 1.2));
});

test('Julgamento de Solara: +25% contra mortos-vivos e demônios (tags)', () => {
  const tagged = [...data.maps.monsters.values()].find((m) => (m.tags || []).some((t) => ['undead', 'demon'].includes(t)));
  const plain = [...data.maps.monsters.values()].find((m) => !(m.tags || []).some((t) => ['undead', 'demon'].includes(t)));
  assert.ok(tagged && plain);
  const hit = (m, bonus) => {
    const s = JSON.parse(JSON.stringify(sp('SPELL_020')));
    if (!bonus) s.effects = s.effects.filter((e) => e.type !== 'bonus_vs_tags');
    return C.castSpell(data, caster(), s, C.spawnMonster(data, m.id), 0).damage;
  };
  assert.strictEqual(hit(plain, true), hit(plain, false));
  assert.ok(hit(tagged, true) > hit(tagged, false));
});

test('Sopro da Floresta cura o conjurador e aliados', () => {
  const ally = { stats: { hp: 300 }, hp: 100 };
  const c = caster({ hp: 400 });
  const r = C.castSpell(data, c, sp('SPELL_019'), C.spawnMonster(data, 'MOB_001'), 0, { allies: [ally] });
  assert.ok(r.ok && ally.hp > 100 && c.hp > 400);
});

test('Dreno Vital cura só o dano efetivo, não o excesso sobre o HP restante do alvo', () => {
  const t = C.spawnMonster(data, 'MOB_001'); t.hp = 5;
  const c = caster({ hp: 500 });
  const r = C.castSpell(data, c, sp('SPELL_024'), t, 0);
  assert.ok(r.damage > 100);
  assert.strictEqual(r.lifesteal, Math.round(5 * 0.4));
});

test('Olho do Furacão deixa dano contínuo de 10% do golpe por segundo por 6s', () => {
  const t = C.spawnMonster(data, 'MOB_001');
  const r = C.castSpell(data, caster(), sp('SPELL_018'), t, 0);
  const dps = Math.max(1, Math.round(r.damage * 0.1));
  assert.strictEqual(t.statuses.dot_wind.dotPerSec, dps);
  const St = require('../src/statuses');
  const hp = t.hp;
  St.tick(t, 1, 1);
  assert.strictEqual(t.hp, hp - dps);
  St.tick(t, 6, 1); // expira em now = 6
  assert.strictEqual(t.statuses.dot_wind, undefined);
});

test('Sopro da Floresta remove veneno (não outros estados) do conjurador e dos aliados', () => {
  const ally = { stats: { hp: 300 }, hp: 100, statuses: { poison: { until: 99, debuff: true }, other: { until: 99, debuff: true } } };
  const c = caster({ hp: 400, statuses: { poison: { until: 99, debuff: true } } });
  C.castSpell(data, c, sp('SPELL_019'), C.spawnMonster(data, 'MOB_001'), 0, { allies: [ally] });
  assert.strictEqual(ally.statuses.poison, undefined);
  assert.ok(ally.statuses.other);
  assert.strictEqual(c.statuses.poison, undefined);
});

test('validador confere os formatos de lifesteal, bonus_vs_tags, bonus_vs_aura e dot', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const errs = (fn) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
    for (const f of fs.readdirSync(path.join(__dirname, '..', 'data'))) fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(dir, f));
    const p = path.join(dir, 'spells.json'); const j = JSON.parse(fs.readFileSync(p, 'utf8')); fn(j); fs.writeFileSync(p, JSON.stringify(j));
    return loadData(dir).errors;
  };
  const eff = (j, id, type) => j.spells.find((s) => s.id === id).effects.find((e) => e.type === type || e[type] !== undefined);
  assert.ok(errs((j) => { eff(j, 'SPELL_024', 'lifesteal').value = 2; }).some((e) => e.includes('lifesteal')));
  assert.ok(errs((j) => { delete eff(j, 'SPELL_020', 'bonus_vs_tags').tags; }).some((e) => e.includes('bonus_vs_tags')));
  assert.ok(errs((j) => { delete eff(j, 'SPELL_016', 'bonus_vs_aura').bonus_value; }).some((e) => e.includes('bonus_vs_aura')));
  assert.ok(errs((j) => { delete eff(j, 'SPELL_018', 'dot').dps_percent_of_hit; }).some((e) => e.includes('dps_percent_of_hit')));
  assert.deepStrictEqual(errs(() => {}), []);
});
