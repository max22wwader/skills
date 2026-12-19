'use strict';
// Efeitos de status das reações elementais. Lógica pura; tempo em segundos (now).

function addStatus(entity, name, { until, debuff = false, ...props }) {
  entity.statuses = entity.statuses || {};
  entity.statuses[name] = { until, debuff, ...props };
  return entity.statuses[name];
}
function getStatus(entity, name, now) {
  const s = (entity.statuses || {})[name];
  return s && s.until > now ? s : null;
}
function cleanseDebuffs(entity) {
  let n = 0;
  for (const [k, s] of Object.entries(entity.statuses || {})) if (s.debuff) { delete entity.statuses[k]; n++; }
  return n;
}
const isStealthed = (e, now) => !!getStatus(e, 'stealth', now);
function breakStealth(e) { if (e.statuses && e.statuses.stealth) { delete e.statuses.stealth; return true; } return false; }
const isImmobilized = (e, now) => !!getStatus(e, 'frozen', now);
const canDodge = (e, now) => !isImmobilized(e, now) && !getStatus(e, 'mud_locked', now);
const canHitAtRange = (e, now) => !getStatus(e, 'blinded', now); // alvo cegado: ataques à distância falham
function moveSpeedMultiplier(e, now) {
  if (isImmobilized(e, now)) return 0;
  const s = getStatus(e, 'slowed', now);
  return s ? 1 - s.slowPercent : 1;
}
const armorShredMultiplier = (e, now) => { const s = getStatus(e, 'armor_shred', now); return s ? 1 - s.armorShred : 1; };
const magicDefenseMultiplier = (e, now) => {
  const s = getStatus(e, 'corrupted', now);
  return s ? 1 - s.magicDefenseReduction : 1;
};

// Avança o tempo: aplica regeneração e remove status expirados.
function tick(entity, now, dt = 1) {
  const max = (entity.stats && entity.stats.hp) || entity.hp;
  for (const [k, s] of Object.entries(entity.statuses || {})) {
    if (s.until <= now) { delete entity.statuses[k]; continue; }
    if (s.regenPercentPerSec) entity.hp = Math.min(max, entity.hp + Math.round(max * s.regenPercentPerSec * dt));
    if (s.regenFlatPerSec) entity.hp = Math.min(max, entity.hp + Math.round(s.regenFlatPerSec * dt));
    if (s.dotPerSec) entity.hp -= Math.round(s.dotPerSec * dt); // sangramento
  }
}

// Aplica os efeitos da reação. ctx: { caster, target, now, damage, allies = [], nearby = [] }
function applyReactionEffects(reaction, ctx) {
  if (!reaction) return [];
  const { caster, target, now, damage = 0, allies = [], nearby = [] } = ctx;
  const until = now + (reaction.duration_seconds || 0);
  const out = [];
  switch (reaction.effect) {
    case 'area_shock':
      // Vizinhos com posição só são atingidos dentro do raio; sem posição, comportamento antigo (todos).
      const hit = nearby.filter((o) => !(o.pos && target.pos) || Math.hypot(o.pos.x - target.pos.x, o.pos.y - target.pos.y) <= (reaction.radius_m || Infinity));
      for (const t of [target, ...hit]) addStatus(t, 'shocked', { until, debuff: true });
      out.push({ type: 'area_shock', radius_m: reaction.radius_m, targets: 1 + hit.length });
      break;
    case 'freeze':
      addStatus(target, 'frozen', { until, debuff: true, shatterAvailable: true, shatterBonus: reaction.shatter_bonus });
      out.push({ type: 'freeze', seconds: reaction.duration_seconds });
      break;
    case 'area_fire':
      out.push({ type: 'area_fire', knockback: !!reaction.knockback });
      break;
    case 'slow':
      addStatus(target, 'slowed', { until, debuff: true, slowPercent: reaction.slow_percent });
      addStatus(target, 'mud_locked', { until, debuff: true });
      out.push({ type: 'slow', slowPercent: reaction.slow_percent });
      break;
    case 'blind':
      addStatus(target, 'blinded', { until, debuff: true });
      out.push({ type: 'blind', seconds: reaction.duration_seconds });
      break;
    case 'overgrowth':
      for (const a of [caster, ...allies]) addStatus(a, 'regen', { until, regenPercentPerSec: reaction.ally_hp_regen_percent_per_sec });
      out.push({ type: 'overgrowth', allies: allies.length + 1 });
      break;
    case 'purify': {
      let removed = 0;
      for (const a of [caster, ...allies]) removed += cleanseDebuffs(a);
      out.push({ type: 'purify', removed });
      break;
    }
    case 'corrupt': {
      addStatus(target, 'corrupted', { until, debuff: true, magicDefenseReduction: reaction.magic_defense_reduction });
      const leech = Math.round(damage * (reaction.mana_leech_percent || 0));
      const cap = caster.stats && caster.stats.mana !== undefined ? caster.stats.mana : Infinity;
      caster.mana = Math.min(cap, (caster.mana || 0) + leech);
      out.push({ type: 'corrupt', manaLeeched: leech });
      break;
    }
    // Reações das escolas novas (2026-12-18). Armadura reduzida, silêncio e puxão ficam registrados como estado/efeito (ainda não aplicados no cálculo).
    case 'shatter_resonance':
      addStatus(target, 'armor_shred', { until, debuff: true, armorShred: reaction.armor_shred });
      out.push({ type: 'armor_shred', percent: reaction.armor_shred });
      break;
    case 'stellar_collapse':
      out.push({ type: 'pull' });
      break;
    case 'dimension_drain': {
      addStatus(target, 'silenced', { until, debuff: true });
      let burned = 0;
      if (target.mana !== undefined && target.stats && target.stats.mana) { burned = Math.min(target.mana, Math.round(target.stats.mana * (reaction.mana_burn_percent || 0))); target.mana -= burned; }
      out.push({ type: 'dimension_drain', manaBurned: burned });
      break;
    }
    case 'nightmare':
      addStatus(target, 'blinded', { until, debuff: true });
      out.push({ type: 'fear_or_blind', seconds: reaction.duration_seconds });
      break;
    default:
      break;
  }
  return out;
}

module.exports = { isStealthed, breakStealth, addStatus, getStatus, cleanseDebuffs, isImmobilized, canDodge, canHitAtRange, moveSpeedMultiplier, magicDefenseMultiplier, armorShredMultiplier, tick, applyReactionEffects };
