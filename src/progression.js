'use strict';
// Progressão: níveis 1 a 10000 em 12 faixas e 10 atributos primários (nível máximo 10000 definido pelo usuário em 2026-12-18).
// Provisórios (docs/STATUS.md): XP para o próximo nível = 100 x nível; 3 pontos de atributo por nível; atributo inicial 5 (aprovado pelo usuário, 2026-12-18).
const MAX_LEVEL = 10000;
const POINTS_PER_LEVEL = 3;
const BASE_ATTRIBUTE = 5;
const ATTRIBUTES = ['strength', 'vitality', 'resistance', 'agility', 'dexterity', 'intelligence', 'wisdom', 'perception', 'spirit', 'luck'];
const TIERS = [
  { id: 'iniciante', name: 'Iniciante', min: 1, max: 10 },
  { id: 'aprendiz', name: 'Aprendiz', min: 11, max: 20 },
  { id: 'experiente', name: 'Experiente', min: 21, max: 35 },
  { id: 'veterano', name: 'Veterano', min: 36, max: 50 },
  { id: 'especialista', name: 'Especialista', min: 51, max: 65 },
  { id: 'mestre', name: 'Mestre', min: 66, max: 80 },
  { id: 'lendario', name: 'Lendário', min: 81, max: 95 },
  { id: 'mitico', name: 'Mítico', min: 96, max: 100 },
  { id: 'ascendente', name: 'Ascendente', min: 101, max: 500 }, // faixas acima de 100: nomes provisórios
  { id: 'celestial', name: 'Celestial', min: 501, max: 2000 },
  { id: 'primordial', name: 'Primordial', min: 2001, max: 5000 },
  { id: 'arquimago', name: 'Arquimago', min: 5001, max: 10000 },
];

// XP dado por um monstro (provisório; reduzido a pedido do usuário): nível do monstro x multiplicador de raridade,
// -10% por nível do herói acima de (nível do monstro + 5) (mínimo 5%), +10% por nível do monstro acima do herói (máx. 150%).
const RARITY_XP = { comum: 1, incomum: 1.5, raro: 2.5, elite: 4, raro_alfa: 5, elite_chefe: 8, chefe_mundial: 15, chefe_final: 25 };
function monsterXp(monsterLevel, rarity, heroLevel) {
  const base = monsterLevel * (RARITY_XP[rarity] ?? 1);
  const diff = heroLevel - monsterLevel;
  let factor = 1;
  if (diff < 0) factor = Math.min(1.5, 1 - 0.1 * diff);
  else if (diff > 5) factor = Math.max(0.05, 1 - 0.1 * (diff - 5));
  return Math.max(1, Math.round(base * factor));
}

function createProgression() {
  return { level: 1, xp: 0, attributePoints: 0, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, BASE_ATTRIBUTE])) };
}

function getLevelTier(level) {
  if (!Number.isInteger(level)) return null;
  return TIERS.find((t) => level >= t.min && level <= t.max) || null;
}

const xpForNextLevel = (level) => (level >= MAX_LEVEL ? null : 100 * level);

// Soma XP, sobe quantos níveis couberem e dá pontos de atributo. No nível máximo o XP não acumula.
function addXp(character, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'quantidade_invalida' };
  const startLevel = character.level;
  if (character.level >= MAX_LEVEL) return { ok: true, levelsGained: 0, level: character.level, capped: true };
  character.xp += amount;
  while (character.level < MAX_LEVEL && character.xp >= xpForNextLevel(character.level)) {
    character.xp -= xpForNextLevel(character.level);
    character.level += 1;
    character.attributePoints += POINTS_PER_LEVEL;
  }
  const capped = character.level >= MAX_LEVEL;
  if (capped) character.xp = 0;
  return { ok: true, levelsGained: character.level - startLevel, level: character.level, capped };
}

function allocateAttributePoint(character, attrName, amount = 1) {
  if (!ATTRIBUTES.includes(attrName)) return { ok: false, reason: 'atributo_invalido' };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'quantidade_invalida' };
  if (character.attributePoints < amount) return { ok: false, reason: 'pontos_insuficientes' };
  character.attributePoints -= amount;
  character.attributes[attrName] += amount;
  return { ok: true, attribute: attrName, value: character.attributes[attrName], pointsLeft: character.attributePoints };
}

module.exports = {
  MAX_LEVEL, POINTS_PER_LEVEL, BASE_ATTRIBUTE, ATTRIBUTES, TIERS, RARITY_XP, monsterXp,
  createProgression, getLevelTier, xpForNextLevel, addXp, allocateAttributePoint,
};
