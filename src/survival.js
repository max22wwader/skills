'use strict';
// Sobrevivência. Barras 0..100: stamina, hunger (saciedade: 100 = cheio; comer aumenta), thirst (idem),
// temperature (50 = confortável, <50 frio, >50 calor) e oxygen. hp e mana são absolutos, com maxHp e maxMana.
// Todas as taxas abaixo são PROVISÓRIAS (docs/STATUS.md).
const RATES = {
  hungerPerSec: 0.02, thirstPerSec: 0.03, effortExtra: 1,       // efeito do esforço: taxa x (1 + effort x effortExtra)
  tempShiftPerSec: 0.2, tempTarget: { temperate: 50, cold: 20, hot: 80 }, tempExtremeLow: 10, tempExtremeHigh: 90,
  oxygenDrainPerSec: 2, oxygenRegenPerSec: 10,
  staminaDrainPerSec: 5, staminaRegenPerSec: 3, hpRegenPerSec: 0.1, manaRegenPerSec: 0.2,
  hpDrainDrowningPerSec: 5, hpDrainExtremeTempPerSec: 0.5,
  zeroBarRegenMultiplier: 0.5,                                   // por barra zerada (fome e/ou sede)
};
const STEP = 1; // passo máximo de integração, em segundos (resultado igual para qualquer deltaSeconds)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function createSurvival({ maxHp = 100, maxMana = 100 } = {}) {
  return { hp: maxHp, maxHp, mana: maxMana, maxMana, stamina: 100, hunger: 100, thirst: 100, temperature: 50, oxygen: 100, buffs: [], dead: false };
}

// Penalidades atuais. regenMultiplier vale para regeneração de stamina e HP.
function getPenalties(state) {
  const zeros = (state.hunger <= 0 ? 1 : 0) + (state.thirst <= 0 ? 1 : 0);
  return {
    starving: state.hunger <= 0,
    dehydrated: state.thirst <= 0,
    drowning: state.oxygen <= 0,
    hypothermia: state.temperature <= RATES.tempExtremeLow,
    overheating: state.temperature >= RATES.tempExtremeHigh,
    regenMultiplier: Math.pow(RATES.zeroBarRegenMultiplier, zeros),
  };
}

// env = { effort: 0..1, climate: 'temperate'|'cold'|'hot', warm: bool (fogueira/abrigo), underwater: bool }
function tickSurvival(state, deltaSeconds, env = {}) {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) return state;
  const effort = clamp(env.effort || 0, 0, 1);
  const target = env.warm ? RATES.tempTarget.temperate : (RATES.tempTarget[env.climate] ?? RATES.tempTarget.temperate);
  let left = deltaSeconds;
  while (left > 1e-9 && !state.dead) {
    const dt = Math.min(STEP, left);
    left -= dt;
    const pen = getPenalties(state);
    const drain = 1 + effort * RATES.effortExtra;
    state.hunger = clamp(state.hunger - RATES.hungerPerSec * drain * dt, 0, 100);
    state.thirst = clamp(state.thirst - RATES.thirstPerSec * drain * dt, 0, 100);
    const shift = Math.min(Math.abs(target - state.temperature), RATES.tempShiftPerSec * dt);
    state.temperature = clamp(state.temperature + Math.sign(target - state.temperature) * shift, 0, 100);
    state.oxygen = clamp(state.oxygen + (env.underwater ? -RATES.oxygenDrainPerSec : RATES.oxygenRegenPerSec) * dt, 0, 100);
    if (effort > 0) state.stamina = clamp(state.stamina - RATES.staminaDrainPerSec * effort * dt, 0, 100);
    else state.stamina = clamp(state.stamina + RATES.staminaRegenPerSec * pen.regenMultiplier * dt, 0, 100);
    let hpDelta = RATES.hpRegenPerSec * pen.regenMultiplier * dt;
    for (const b of state.buffs) {
      const t = Math.min(dt, b.remaining);
      hpDelta += (b.hpRegenPerSec || 0) * t;
      b.remaining -= t;
    }
    state.buffs = state.buffs.filter((b) => b.remaining > 1e-9);
    if (pen.drowning) hpDelta -= RATES.hpDrainDrowningPerSec * dt;
    if (pen.hypothermia || pen.overheating) hpDelta -= RATES.hpDrainExtremeTempPerSec * dt;
    state.hp = clamp(state.hp + hpDelta, 0, state.maxHp);
    state.mana = clamp(state.mana + RATES.manaRegenPerSec * dt, 0, state.maxMana);
    if (state.hp <= 0) state.dead = true;
  }
  return state;
}

// Aplica só os efeitos de sobrevivência de um item. Não retira o item do inventário (use Inventory.removeItem).
function consumeFoodOrPotion(state, itemId, db) {
  if (state.dead) return { ok: false, reason: 'morto' };
  const it = db.maps.items.get(itemId);
  if (!it) return { ok: false, reason: 'item_inexistente' };
  const e = it.effect;
  if (!e) return { ok: false, reason: 'sem_efeito' };
  const applied = {};
  if (e.restore_hp) { const b = state.hp; state.hp = Math.min(state.maxHp, state.hp + e.restore_hp); applied.hp = state.hp - b; }
  if (e.restore_mana) { const b = state.mana; state.mana = Math.min(state.maxMana, state.mana + e.restore_mana); applied.mana = state.mana - b; }
  if (e.hunger_restore_percent) { const b = state.hunger; state.hunger = Math.min(100, state.hunger + e.hunger_restore_percent * 100); applied.hunger = state.hunger - b; }
  if (e.thirst_restore_percent) { const b = state.thirst; state.thirst = Math.min(100, state.thirst + e.thirst_restore_percent * 100); applied.thirst = state.thirst - b; }
  if (e.hp_regen_per_sec) { state.buffs.push({ source: itemId, hpRegenPerSec: e.hp_regen_per_sec, remaining: 600 }); applied.hpRegenPerSec = e.hp_regen_per_sec; }
  if (Object.keys(applied).length === 0) return { ok: false, reason: 'sem_efeito_de_sobrevivencia' };
  return { ok: true, applied };
}

module.exports = { RATES, createSurvival, getPenalties, tickSurvival, consumeFoodOrPotion };
