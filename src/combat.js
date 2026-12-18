'use strict';
const St = require('./statuses');
const Eq = require('./equipment');
const Pos = require('./position');
const Sm = require('./summons');
// Protótipo de combate: lógica pura (sem I/O), alimentada pelo banco em data/.
// Constantes marcadas como PROVISÓRIAS não constam no Compêndio Mestre v1.0.

// Valores definitivos vêm de data/elements.json (reactions, combat, reaction_window_seconds).
// Fórmula: bruto = base * maestria * elemento * reação * (crit ? 1.5 : 1)
//          final = elemento == 0 ? 0 : max(1, round(bruto - defesa * 0.5))
const DEFAULTS = { reactionWindowSeconds: 5, critChance: 0.10, critMultiplier: 1.5, defenseFactor: 0.5, minDamage: 1 };
function cfg(data) {
  const e = data.raw.elements, c = e.combat || {};
  return {
    reactionWindowSeconds: e.reaction_window_seconds || DEFAULTS.reactionWindowSeconds,
    critChance: c.crit_chance ?? DEFAULTS.critChance,
    critMultiplier: c.crit_multiplier ?? DEFAULTS.critMultiplier,
    defenseFactor: c.defense_factor ?? DEFAULTS.defenseFactor,
    minDamage: c.min_damage ?? DEFAULTS.minDamage,
  };
}

// Multiplicador de um elemento atacante contra um alvo (monstro).
// Usa as listas do alvo (immune_to > weak/resist); se não citado, 1.0.
function elementMultiplier(attackElement, target, scale = { weak: 1.5, neutral: 1.0, resist: 0.5, immune: 0.0 }, data) {
  const m = baseElementMultiplier(attackElement, target, scale);
  const res = data && target.equipment ? Eq.combatStats(data, target).resistances : target.resistances || {};
  return m * (1 - Math.min(1, res[attackElement] || 0)); // resistência de equipamento (ex.: Manto do Boitatá)
}

function baseElementMultiplier(attackElement, target, scale) {
  const zones = target.weak_zones;
  if (zones && zones.exposed_nature && zones.exposed_nature[attackElement] !== undefined) {
    // Ex.: Colosso de Ysmara. Carapaça de Terra: média até quebrar; depois, Natureza exposta (1.5x).
    const exposed = zones.exposed_nature[attackElement];
    const shell = (zones.earth_carapace || {})[attackElement] ?? scale.neutral;
    return target.state && target.state.carapaceBroken ? exposed : (exposed + shell) / 2;
  }
  const e = target.elements || {};
  if ((e.immune_to || []).includes(attackElement)) return scale.immune;
  const weak = (e.weak_to || []).includes(attackElement);
  const resist = (e.resistant_to || []).includes(attackElement);
  if (weak && resist) return scale.neutral;
  if (weak) return scale.weak;
  if (resist) return scale.resist;
  return scale.neutral;
}

// Multiplicador puro elemento vs elemento (tabela de elements.json).
function matrixMultiplier(elementsData, attackElement, defendElement) {
  const row = (elementsData.matrix || {})[attackElement] || {};
  return row[defendElement] !== undefined ? row[defendElement] : elementsData.multiplier_scale.neutral;
}

function masteryGrade(data, grade) {
  const g = data.raw.spells.mastery_grades.find((x) => x.grade === grade);
  if (!g) throw new Error(`Grau de maestria inválido: ${grade}`);
  return g;
}

// Custo final conforme o grau de domínio do conjurador na escola da magia.
function spellCost(data, spell, masteryLevel = 1) {
  const g = masteryGrade(data, masteryLevel);
  if (spell.cost_type === 'hp_percent') return { type: 'hp_percent', amount: spell.cost };
  return { type: 'mana', amount: Math.ceil(spell.cost * (1 - g.mana_cost_reduction)) };
}

function spellCooldown(data, spell, masteryLevel = 1) {
  return spell.cooldown_seconds * (1 - masteryGrade(data, masteryLevel).cooldown_reduction);
}

// Detecta reação entre o elemento recebido e auras ativas no alvo (janela de 5s).
function findReaction(data, target, element, now) {
  const window = cfg(data).reactionWindowSeconds;
  const auras = target.auras || {};
  for (const reaction of data.raw.elements.reactions) {
    const [a, b] = reaction.elements;
    const other = element === a ? b : element === b ? a : null;
    if (other && auras[other] !== undefined && now - auras[other] <= window) {
      return { reaction, consumed: other };
    }
  }
  return null;
}

// Aplica o elemento ao alvo: dispara reação (consumindo a aura) ou registra a aura.
function applyElement(data, target, element, now) {
  target.auras = target.auras || {};
  const hit = findReaction(data, target, element, now);
  if (hit) {
    delete target.auras[hit.consumed];
    return hit.reaction;
  }
  target.auras[element] = now;
  return null;
}

// Fórmula oficial. rng() em [0,1) é injetável para testes determinísticos.
function computeDamage(data, { base, masteryMult = 1, elemMult = 1, reactionMult = 1, defense = 0, rng = Math.random, forceCrit }) {
  const c = cfg(data);
  if (elemMult === 0) return { damage: 0, isCrit: false };
  const isCrit = forceCrit !== undefined ? forceCrit : (rng || Math.random)() < c.critChance;
  const raw = base * masteryMult * elemMult * reactionMult * (isCrit ? c.critMultiplier : 1);
  return { damage: Math.max(c.minDamage, Math.round(raw - defense * c.defenseFactor)), isCrit };
}

// Multiplicador da reação, com bônus por família do alvo (Purificação Divina vs undead/demon).
function reactionMultiplier(reaction, target) {
  if (!reaction) return 1;
  let m = reaction.damage_multiplier;
  const b = reaction.bonus_vs_tags;
  if (b && (target.tags || []).some((t) => b.tags.includes(t))) m *= b.damage_multiplier;
  return m;
}

// Congelamento Profundo: +50% no 1º golpe contundente/Terra contra alvo congelado.
function takeShatter(target, now) {
  const f = St.getStatus(target, 'frozen', now);
  if (f && f.shatterAvailable) { f.shatterAvailable = false; return 1 + f.shatterBonus; }
  return 1;
}

// Ataque físico/de arma: base = attack do atacante; element padrão = físico.
function physicalAttack(data, attacker, target, { element: elementArg, now = 0, rng, damageType, allies = [], nearby = [], ranged = false, environment = 'open', distance } = {}) {
  const elementGiven = elementArg !== undefined;
  let element = elementArg || 'ELEM_PHYSICAL';
  if (ranged && !St.canHitAtRange(attacker, now)) return { damage: 0, isCrit: false, missed: true, reason: 'cegado', reaction: null, effects: [] };
  if (ranged && !St.canHitAtRange(target, now)) return { damage: 0, isCrit: false, missed: true, reason: 'alvo_cego', reaction: null, effects: [] };
  if (distance !== undefined && attacker.equipment && distance > Eq.attackRange(data, attacker)) return { damage: 0, isCrit: false, outOfRange: true, reaction: null, effects: [] };
  const prof = attacker.equipment ? Eq.attackProfile(data, attacker, target, { environment, element: elementGiven ? element : undefined }) : { element, damageMult: 1, ignoreDefensePercent: 0 };
  if (prof.blocked) return { damage: 0, isCrit: false, blocked: prof.blocked, reaction: null, effects: [] };
  element = prof.element;
  const att = attacker.equipment ? Eq.combatStats(data, attacker) : attacker.stats;
  const tdef = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * (1 - prof.ignoreDefensePercent) * St.armorShredMultiplier(target, now);
  const mult = elementMultiplier(element, target, data.raw.elements.multiplier_scale, data);
  const reaction = element === 'ELEM_PHYSICAL' ? null : applyElement(data, target, element, now);
  // `damageType` explícito (opção do golpe) substitui o damage_type da arma, tanto para estilhaçar quanto para fraqueza/resistência.
  const dtype = damageType || prof.damageType;
  const shatter = dtype === 'blunt' || element === 'ELEM_EARTH' ? takeShatter(target, now) : 1;
  const sc = data.raw.elements.multiplier_scale;
  const typeMult = dtype && (target.weak_to_damage_types || []).includes(dtype) ? sc.weak : dtype && (target.resistant_to_damage_types || []).includes(dtype) ? sc.resist : 1;
  const r = computeDamage(data, { base: att.attack, elemMult: mult, reactionMult: reactionMultiplier(reaction, target) * shatter * typeMult * prof.damageMult * (attacker.equipment ? Eq.damageBonusFor(data, attacker, element) : 1), defense: tdef, rng: rng || attacker.rng });
  target.hp -= r.damage;
  const effects = St.applyReactionEffects(reaction, { caster: attacker, target, now, damage: r.damage, allies, nearby });
  const propagated = propagateReaction(data, reaction, target, nearby, { caster: attacker, now, damage: r.damage });
  let bleeding = false;
  if (prof.bleedChance > 0 && r.damage > 0 && (rng || attacker.rng || Math.random)() < prof.bleedChance) {
    const b = data.raw.elements.combat.bleed;
    St.addStatus(target, 'bleeding', { until: now + b.duration_seconds, debuff: true, dotPerSec: Math.max(1, Math.round(r.damage * b.dps_percent_of_hit)) });
    bleeding = true;
  }
  if (r.damage > 0) St.breakStealth(attacker);
  return { ...r, elementMultiplier: mult, reaction, effects, bleeding, propagated };
}

// Cura: (magic + base_power) * maestria, sobre conjurador e aliados, limitada ao HP máximo.
// Se a magia também purifica maldições (cleanse), remove status marcados como curse.
function castHeal(data, caster, spell, g, allies, cost, cs) {
  const amount = Math.round((cs.magic + spell.base_power) * g.damage_multiplier);
  const healed = [];
  for (const a of [caster, ...allies]) {
    const max = a.stats.hp;
    const before = a.hp;
    a.hp = Math.min(max, a.hp + amount);
    if ((spell.effects || []).some((e) => e.type === 'cleanse' && e.target === 'curse')) {
      for (const [k, s] of Object.entries(a.statuses || {})) if (s.curse) delete a.statuses[k];
    }
    if ((spell.effects || []).some((e) => e.type === 'cleanse' && e.target === 'poison')) {
      for (const [k, s] of Object.entries(a.statuses || {})) if (s.poison || k === 'poison') delete a.statuses[k];
    }
    healed.push({ target: a, amount: a.hp - before });
  }
  return { ok: true, cost, damage: 0, healed, effects: [], reaction: null, cooldownUntil: caster.cooldowns[spell.id] };
}

// Conjura uma magia. caster: { stats:{magic,hp}, hp, mana, mastery:{ELEM_X:grau}, cooldowns:{} }
function castSpell(data, caster, spell, target, now = 0, { allies = [], nearby = [], ...opts } = {}) {
  const level = (caster.mastery && caster.mastery[spell.school]) || 1;
  if (level < spell.grade) return { ok: false, reason: 'dominio_insuficiente' };
  if ((caster.cooldowns || {})[spell.id] > now) return { ok: false, reason: 'em_recarga' };
  if ((caster.blockedSpells || {})[spell.id] > now) return { ok: false, reason: 'magia_bloqueada' };
  const cs = caster.equipment ? Eq.combatStats(data, caster) : caster.stats;
  if (caster.equipment && cs.blessingsBlocked && spell.school === 'ELEM_LIGHT' && (spell.effects || []).some((e) => e.type === 'heal_allies' || e.type === 'cleanse')) return { ok: false, reason: 'bencao_bloqueada' };
  const summonEff = (spell.effects || []).find((e) => e.type === 'summon');
  if (summonEff && !Sm.canSummon(data, caster, summonEff)) return { ok: false, reason: 'sem_criatura_derrotada' };
  const cost = spellCost(data, spell, level);
  if (cost.type === 'mana' && cs.manaCostReduction) cost.amount = Math.ceil(Math.round(cost.amount * (1 - cs.manaCostReduction) * 1e6) / 1e6);
  if (cost.type === 'mana') {
    if (caster.mana < cost.amount) return { ok: false, reason: 'mana_insuficiente' };
  } else if (caster.hp <= Math.ceil(caster.stats.hp * cost.amount)) {
    return { ok: false, reason: 'hp_insuficiente' };
  }
  if (cost.type === 'mana') caster.mana -= cost.amount;
  else caster.hp -= Math.ceil(caster.stats.hp * cost.amount);
  caster.cooldowns = caster.cooldowns || {};
  caster.cooldowns[spell.id] = now + spellCooldown(data, spell, level);

  const g = masteryGrade(data, level);
  if ((spell.effects || []).some((e) => e.type === 'heal_allies')) return castHeal(data, caster, spell, g, allies, cost, cs);
  const mult = elementMultiplier(spell.school, target, data.raw.elements.multiplier_scale, data);
  const dealsDamage = spell.base_power !== undefined
    ? spell.base_power > 0 && !(spell.effects || []).some((e) => e.type === 'heal_allies')
    : (spell.effects || []).some((e) => e.type.startsWith('damage') || e.type === 'dot' || e.type === 'chain');
  // Bônus da própria magia, conferidos ANTES de aplicar o elemento (que pode consumir a aura): contra alvo com aura (ex.: molhado) e contra tags (undead/demon).
  let spellBonus = 1;
  const win = cfg(data).reactionWindowSeconds;
  for (const e of spell.effects || []) {
    if (e.bonus_vs_aura && e.bonus_value && (target.auras || {})[e.bonus_vs_aura] !== undefined && now - target.auras[e.bonus_vs_aura] <= win) spellBonus *= 1 + e.bonus_value;
    if (e.type === 'bonus_vs_tags' && (target.tags || []).some((t) => (e.tags || []).includes(t))) spellBonus *= 1 + e.value;
  }
  const reaction = applyElement(data, target, spell.school, now);
  let damage = 0, isCrit = false;
  const hpBefore = target.hp;
  if (dealsDamage) {
    const shatter = spell.school === 'ELEM_EARTH' ? takeShatter(target, now) : 1;
    const defense = (target.equipment ? Eq.combatStats(data, target).defense : target.stats.defense) * St.magicDefenseMultiplier(target, now) * St.armorShredMultiplier(target, now);
    ({ damage, isCrit } = computeDamage(data, { base: cs.magic + (spell.base_power || 0), masteryMult: g.damage_multiplier, elemMult: mult, reactionMult: reactionMultiplier(reaction, target) * shatter * spellBonus * (caster.equipment ? Eq.damageBonusFor(data, caster, spell.school) : 1), defense, rng: caster.rng }));
    target.hp -= damage;
  }
  // Dano efetivo = limitado ao HP restante do alvo (não cura sobre excesso de dano).
  const dealt = Math.min(damage, Math.max(0, hpBefore));
  // Dano contínuo (`dot` com duração): fração do golpe por segundo, no mesmo molde do sangramento.
  const dotEff = (spell.effects || []).find((e) => e.type === 'dot' && e.duration && e.dps_percent_of_hit);
  if (dotEff && damage > 0) St.addStatus(target, `dot_${dotEff.damage_type || 'generic'}`, { until: now + dotEff.duration, debuff: true, dotPerSec: Math.max(1, Math.round(damage * dotEff.dps_percent_of_hit)) });
  // Roubo de vida: recupera parte do dano efetivo, limitado ao HP máximo.
  let lifesteal;
  const ls = (spell.effects || []).find((e) => e.type === 'lifesteal');
  if (ls && damage > 0) { const before = caster.hp; caster.hp = Math.min(caster.stats.hp, caster.hp + Math.round(dealt * ls.value)); lifesteal = caster.hp - before; }
  // Dano em área: inimigos próximos com posição dentro do raio em torno do alvo (só multiplicador elemental, sem reações).
  const aoe = [];
  const aoeEff = (spell.effects || []).find((e) => e.type === 'damage_aoe' && e.radius);
  if (aoeEff && dealsDamage && Pos.has(target)) {
    for (const o of nearby) {
      if (o === target || !o.stats || o.hp <= 0 || !Pos.inRadius(target.pos, o, aoeEff.radius)) continue;
      const om = elementMultiplier(spell.school, o, data.raw.elements.multiplier_scale, data);
      const od = computeDamage(data, { base: cs.magic + (spell.base_power || 0), masteryMult: g.damage_multiplier, elemMult: om, defense: o.equipment ? Eq.combatStats(data, o).defense : o.stats.defense, rng: caster.rng });
      o.hp -= od.damage; aoe.push({ target: o.id, damage: od.damage });
    }
  }
  // Posição: teletransportes e invocações.
  let teleport, summoned;
  for (const e of spell.effects || []) {
    if (e.type === 'teleport' && e.position === 'behind_target') teleport = Pos.teleportBehind(caster, target, e.behind_distance);
    if (e.type === 'teleport_or_range_boost') {
      const dest = opts.destination || (Pos.has(caster) && Pos.has(target) ? Pos.retreatPoint(caster, target.pos, e.default_retreat) : null);
      teleport = dest ? Pos.blink(caster, dest, e.max_distance) : { ok: false, reason: 'sem_posicao' };
    }
    if (e.type === 'status' && e.status === 'stealth') St.addStatus(caster, 'stealth', { until: now + (e.duration || 3) });
    if (e.type === 'summon') summoned = Sm.summon(data, caster, spell, e, now, cs.magic);
  }
  if (damage > 0 || aoe.length) St.breakStealth(caster);
  const effects = St.applyReactionEffects(reaction, { caster, target, now, damage, allies, nearby });
  const propagated = propagateReaction(data, reaction, target, nearby, { caster, now, damage });
  return { ok: true, propagated, cost, damage, isCrit, elementMultiplier: mult, reaction, effects, lifesteal, aoe, teleport, summoned, cooldownUntil: caster.cooldowns[spell.id] };
}

// Propagação de reação de área: vizinhos com posição dentro de radius_m recebem parte do dano, o efeito da reação,
// a aura de Fogo (Tempestade de Chamas) e, no Colapso Estelar, puxão em direção ao centro. Sem `pos`, nada muda.
function propagateReaction(data, reaction, origin, entities, { caster, now = 0, damage = 0 } = {}) {
  const out = [];
  if (!reaction || !origin || !origin.pos) return out;
  const sp = (data.raw.elements.combat || {}).reaction_spread || {};
  const radius = reaction.radius_m || 0;
  if (!(radius > 0)) return out;
  const ratio = sp.damage_ratio ?? 0.5, pullDist = sp.pull_distance_m ?? 2;
  for (const e of entities) {
    if (e === origin || !e.pos || !e.stats || e.hp <= 0) continue;
    const d = Math.hypot(e.pos.x - origin.pos.x, e.pos.y - origin.pos.y);
    if (d > radius) continue;
    const dmg = damage > 0 ? Math.max(1, Math.round(damage * ratio)) : 0;
    e.hp -= dmg;
    let fx = [];
    if (reaction.effect !== 'area_shock') fx = St.applyReactionEffects(reaction, { caster, target: e, now, damage: dmg, allies: [], nearby: [] });
    if (reaction.effect === 'area_fire') { e.auras = e.auras || {}; e.auras.ELEM_FIRE = now; }
    let pulled = 0;
    if (reaction.effect === 'stellar_collapse' && d > 0) { pulled = Math.min(pullDist, d); const k = pulled / d; e.pos = { x: e.pos.x + (origin.pos.x - e.pos.x) * k, y: e.pos.y + (origin.pos.y - e.pos.y) * k }; }
    out.push({ target: e.id, damage: dmg, pulled, effects: fx.map((x) => x.type) });
  }
  return out;
}

// Cria a instância de combate de um monstro a partir do banco.
function spawnMonster(data, monsterId) {
  const m = data.maps.monsters.get(monsterId);
  if (!m) throw new Error(`Monstro inexistente: ${monsterId}`);
  return { ...m, hp: m.stats.hp, auras: {}, state: { carapaceBroken: false } };
}

module.exports = { equipment: Eq, reactionMultiplier, statuses: St, cfg, computeDamage, physicalAttack, elementMultiplier, matrixMultiplier, spellCost, spellCooldown, findReaction, applyElement, castSpell, spawnMonster, propagateReaction };
