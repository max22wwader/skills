'use strict';
// Inventário, receitas (incl. reforja de relíquia do Dorn) e consumíveis.
// Personagem: { inventory:{itemId:qty}, copper, factionReputation:{FACTION_X:'respeitado'}, equipment, reforged, hp, mana, stats, satiety }
const St = require('./statuses');
const Eq = require('./equipment');

const qty = (char, id) => (char.inventory || {})[id] || 0;
function add(char, id, n) { char.inventory = char.inventory || {}; char.inventory[id] = qty(char, id) + n; }
function take(char, id, n) { char.inventory[id] -= n; if (char.inventory[id] <= 0) delete char.inventory[id]; }
const ownsRelic = (char, id) => qty(char, id) > 0 || Object.values(char.equipment || {}).includes(id);

function repIndex(data, level) { return data.raw.factions.reputation_scale.indexOf(level); }

// Reputação mínima exigida por uma receita (benefício da facção que referencia a receita).
function requiredReputation(data, recipe) {
  if (!recipe.faction_id) return null;
  const f = data.maps.factions.get(recipe.faction_id);
  const b = ((f && f.benefits) || []).find((x) => x.recipe_id === recipe.id);
  return b ? b.min_reputation : null;
}

function canCraft(data, char, recipeId) {
  const r = data.maps.recipes.get(recipeId);
  if (!r) return { ok: false, reason: 'receita_inexistente' };
  const need = requiredReputation(data, r);
  if (need && repIndex(data, (char.factionReputation || {})[r.faction_id]) < repIndex(data, need)) return { ok: false, reason: 'reputacao_insuficiente' };
  if (r.output.relic_id && (char.reforged || {})[r.output.relic_id]) return { ok: false, reason: 'ja_reforjada' };
  if ((char.copper || 0) < (r.fee_copper || 0)) return { ok: false, reason: 'cobre_insuficiente' };
  for (const g of r.ingredients) {
    if (g.item_id.startsWith('RELIC_')) { if (!ownsRelic(char, g.item_id)) return { ok: false, reason: `falta:${g.item_id}` }; }
    else if (qty(char, g.item_id) < g.qty) return { ok: false, reason: `falta:${g.item_id}` };
  }
  return { ok: true };
}

function craft(data, char, recipeId) {
  const chk = canCraft(data, char, recipeId);
  if (!chk.ok) return chk;
  const r = data.maps.recipes.get(recipeId);
  char.copper = (char.copper || 0) - (r.fee_copper || 0);
  for (const g of r.ingredients) if (!g.item_id.startsWith('RELIC_')) take(char, g.item_id, g.qty);
  if (r.output.relic_id) {
    char.reforged = char.reforged || {};
    char.reforged[r.output.relic_id] = true; // reduz a maldição da relíquia pela metade (Eq.tickCurses)
    return { ok: true, reforged: r.output.relic_id };
  }
  add(char, r.output.item_id, r.output.qty);
  return { ok: true, produced: { item_id: r.output.item_id, qty: r.output.qty } };
}

// Consome 1 unidade de poção/comida e aplica o efeito.
function useItem(data, char, itemId, now = 0) {
  const it = data.maps.items.get(itemId);
  if (!it || !it.effect) return { ok: false, reason: 'sem_efeito' };
  if (qty(char, itemId) < 1) return { ok: false, reason: 'sem_item' };
  const e = it.effect;
  const cs = char.equipment ? Eq.combatStats(data, char) : { potionHealMultiplier: 1 };
  const out = {};
  if (e.restore_hp) {
    const amount = Math.round(e.restore_hp * (it.type === 'potion' ? cs.potionHealMultiplier : 1));
    const before = char.hp; char.hp = Math.min(char.stats.hp, char.hp + amount); out.healed = char.hp - before;
  }
  if (e.restore_mana) { const b = char.mana; char.mana = Math.min(char.stats.mana, char.mana + e.restore_mana); out.mana = char.mana - b; }
  if (e.hunger_restore_percent) char.satiety = Math.min(1, (char.satiety || 0) + e.hunger_restore_percent);
  if (e.thirst_restore_percent) char.hydration = Math.min(1, (char.hydration ?? 1) + e.thirst_restore_percent);
  if (e.hp_regen_per_sec) St.addStatus(char, 'food_regen', { until: now + 600, regenFlatPerSec: e.hp_regen_per_sec });
  if (e.night_vision_seconds) St.addStatus(char, 'night_vision', { until: now + e.night_vision_seconds });
  if (e.cure && char.statuses) delete char.statuses[e.cure];
  take(char, itemId, 1);
  return { ok: true, ...out };
}

module.exports = { add, qty, canCraft, craft, useItem, requiredReputation };
