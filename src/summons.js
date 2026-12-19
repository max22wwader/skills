'use strict';
// Invocações (Convocar Sombra, Legião do Abismo). owner.summons = [{ id, spellId, name, hp, maxHp, attack, element,
// attackInterval, expiresAt, nextActionAt, createdAt, source }]. Provisórios (docs/STATUS.md): atributos e intervalo de ataque.
const DEFAULTS = { attackInterval: 2, statPercent: 0.4, hpPercentOfCaster: 0.25, attackPercentOfMagic: 0.5, maxActive: 1, count: 1 };

const active = (owner, now) => (owner.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);

// Registra a criatura derrotada (o web chama ao matar o monstro). Guarda as últimas 5.
function recordDefeat(owner, monsterId) {
  owner.defeated = [...(owner.defeated || []), monsterId].slice(-5);
}
const lastDefeated = (data, owner) => {
  const id = (owner.defeated || []).slice(-1)[0];
  return id ? data.maps.monsters.get(id) || null : null;
};
const canSummon = (data, owner, effect) => effect.source !== 'defeated_creature' || !!lastDefeated(data, owner);

// Cria as invocações do efeito `summon` e dispensa as mais antigas se passar de max_active.
function summon(data, caster, spell, effect, now, magic) {
  const duration = effect.duration || 30;
  const count = effect.count || DEFAULTS.count;
  const interval = effect.attack_interval || DEFAULTS.attackInterval;
  const created = [];
  caster.summons = (caster.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);
  for (let i = 0; i < count; i++) {
    let name, hp, attack, element;
    if (effect.source === 'defeated_creature') {
      const m = lastDefeated(data, caster);
      const pct = effect.stat_percent || DEFAULTS.statPercent;
      name = `Sombra de ${m.name}`;
      hp = Math.max(1, Math.round(m.stats.hp * pct));
      attack = Math.max(1, Math.round(Math.max(m.stats.attack || 0, m.stats.magic || 0) * pct));
      element = (m.elements && m.elements.primary && m.elements.primary[0]) || 'ELEM_PHYSICAL';
    } else {
      name = 'Sombra do Abismo';
      hp = Math.max(1, Math.round(caster.stats.hp * (effect.hp_percent_of_caster || DEFAULTS.hpPercentOfCaster)));
      attack = Math.max(1, Math.round(magic * (effect.attack_percent_of_magic || DEFAULTS.attackPercentOfMagic)));
      element = effect.element || spell.school;
    }
    caster.summonSeq = (caster.summonSeq || 0) + 1;
    const s = { id: `${spell.id}#${caster.summonSeq}`, spellId: spell.id, name, hp, maxHp: hp, attack, element, attackInterval: interval, expiresAt: now + duration, nextActionAt: now + interval, createdAt: caster.summonSeq, source: effect.source };
    caster.summons.push(s);
    created.push(s.id);
  }
  const max = effect.max_active || DEFAULTS.maxActive;
  let dismissed = 0;
  while (caster.summons.filter((s) => s.spellId === spell.id).length > max) {
    const i = caster.summons.findIndex((s) => s.spellId === spell.id);
    caster.summons.splice(i, 1); dismissed++;
  }
  return { created, dismissed, active: caster.summons.filter((s) => s.spellId === spell.id).length };
}

// Cada invocação ativa ataca o alvo a cada `attackInterval` s (nos instantes agendados, mesmo que `now` salte).
function tickSummons(data, owner, target, now) {
  const C = require('./combat'); const Eq = require('./equipment');
  const log = [];
  for (const s of (owner.summons || []).filter((x) => x.hp > 0)) {
    while (target.hp > 0 && s.nextActionAt <= now && s.nextActionAt < s.expiresAt) {
      const mult = C.elementMultiplier(s.element, target, data.raw.elements.multiplier_scale, data);
      const defense = target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense;
      const r = C.computeDamage(data, { base: s.attack, elemMult: mult, defense, rng: owner.rng });
      target.hp -= r.damage;
      log.push({ summon: s.id, damage: r.damage, isCrit: r.isCrit, at: s.nextActionAt });
      s.nextActionAt += s.attackInterval;
    }
  }
  owner.summons = (owner.summons || []).filter((s) => s.hp > 0 && s.expiresAt > now);
  return log;
}

function hitSummon(owner, id, damage) {
  const s = (owner.summons || []).find((x) => x.id === id);
  if (!s) return { ok: false, reason: 'invocacao_inexistente' };
  s.hp = Math.max(0, s.hp - damage);
  if (s.hp === 0) owner.summons = owner.summons.filter((x) => x !== s);
  return { ok: true, hp: s.hp, dead: s.hp === 0 };
}

// Quem o monstro ataca: o dono ou uma de suas invocações ativas (uniforme). Devolve { kind, id }.
function pickMonsterTarget(owner, now, rng = Math.random) {
  const list = [{ kind: 'owner', id: null }, ...active(owner, now).map((s) => ({ kind: 'summon', id: s.id }))];
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

module.exports = { DEFAULTS, active, recordDefeat, lastDefeated, canSummon, summon, tickSummons, hitSummon, pickMonsterTarget };
