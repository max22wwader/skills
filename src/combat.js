'use strict';
// Protótipo de combate: lógica pura (sem I/O), alimentada pelo banco em data/.
// Constantes marcadas como PROVISÓRIAS não constam no Compêndio Mestre v1.0.

const CONFIG = {
  reactionWindowSeconds: 5,   // Compêndio: "Reações Elementais (até 5s)"
  reactionDamageMultiplier: 1.0, // PROVISÓRIO: valores das reações ainda não definidos
  defenseConstant: 100,       // PROVISÓRIO: dano *= C / (C + defesa)
  minDamage: 1,
};

// Multiplicador de um elemento atacante contra um alvo (monstro).
// Usa as listas do alvo (immune_to > weak/resist); se não citado, 1.0.
function elementMultiplier(attackElement, target, scale = { weak: 1.5, neutral: 1.0, resist: 0.5, immune: 0.0 }) {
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
  const auras = target.auras || {};
  for (const reaction of data.raw.elements.reactions) {
    const [a, b] = reaction.elements;
    const other = element === a ? b : element === b ? a : null;
    if (other && auras[other] !== undefined && now - auras[other] <= CONFIG.reactionWindowSeconds) {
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

// Conjura uma magia. caster: { stats:{magic,hp}, hp, mana, mastery:{ELEM_X:grau}, cooldowns:{} }
function castSpell(data, caster, spell, target, now = 0) {
  const level = (caster.mastery && caster.mastery[spell.school]) || 1;
  if (level < spell.grade) return { ok: false, reason: 'dominio_insuficiente' };
  if ((caster.cooldowns || {})[spell.id] > now) return { ok: false, reason: 'em_recarga' };
  const cost = spellCost(data, spell, level);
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
  const mult = elementMultiplier(spell.school, target, data.raw.elements.multiplier_scale);
  const defFactor = CONFIG.defenseConstant / (CONFIG.defenseConstant + target.stats.defense);
  const dealsDamage = (spell.effects || []).some((e) => e.type.startsWith('damage') || e.type === 'dot' || e.type === 'chain');
  let damage = 0;
  let reaction = null;
  if (dealsDamage) {
    damage = Math.max(CONFIG.minDamage, Math.round(caster.stats.magic * g.damage_multiplier * mult * defFactor));
    if (mult === 0) damage = 0;
    reaction = applyElement(data, target, spell.school, now);
    if (reaction) damage = Math.round(damage * CONFIG.reactionDamageMultiplier);
    target.hp -= damage;
  } else {
    reaction = applyElement(data, target, spell.school, now);
  }
  return { ok: true, cost, damage, elementMultiplier: mult, reaction, cooldownUntil: caster.cooldowns[spell.id] };
}

// Cria a instância de combate de um monstro a partir do banco.
function spawnMonster(data, monsterId) {
  const m = data.maps.monsters.get(monsterId);
  if (!m) throw new Error(`Monstro inexistente: ${monsterId}`);
  return { ...m, hp: m.stats.hp, auras: {} };
}

module.exports = { CONFIG, elementMultiplier, matrixMultiplier, spellCost, spellCooldown, findReaction, applyElement, castSpell, spawnMonster };
