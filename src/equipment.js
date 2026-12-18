'use strict';
// Equipamentos e relíquias no combate: requisitos, atributos, resistências, bônus e maldições.
// Personagem: { level, attributes:{strength..luck}, stats:{hp,attack,defense,magic,speed}, equipment:{slot:id},
//               deityReputation:{DEITY_X:'hostil'}, hydration, curseState, blockedSpells }

function itemOf(data, id) {
  return data.maps.items.get(id) || data.maps.relics.get(id) || null;
}

function canEquip(data, char, id) {
  const it = itemOf(data, id);
  if (!it) return { ok: false, reason: 'item_inexistente' };
  const req = it.requirements || {};
  if (req.level && (char.level || 1) < req.level) return { ok: false, reason: 'nivel_insuficiente' };
  // Ordem alfabética: o motivo reportado é determinístico (o port Lua não preserva a ordem do JSON).
  for (const [a, v] of Object.entries(req.attributes || {}).sort(([x], [y]) => (x < y ? -1 : 1))) {
    if (((char.attributes || {})[a] || 0) < v) return { ok: false, reason: `atributo_insuficiente:${a}` };
  }
  const rep = req.reputation;
  if (rep && rep.deity_id && (char.deityReputation || {})[rep.deity_id] !== rep.state) return { ok: false, reason: 'reputacao_divina' };
  if (rep && rep.faction_id && (char.factionReputation || {})[rep.faction_id] !== rep.state) return { ok: false, reason: 'reputacao_faccao' };
  return { ok: true };
}

function equip(data, char, id) {
  const chk = canEquip(data, char, id);
  if (!chk.ok) return chk;
  const it = itemOf(data, id);
  if (!it.slot) return { ok: false, reason: 'sem_slot' };
  char.equipment = char.equipment || {};
  char.equipment[it.slot] = id;
  return { ok: true, slot: it.slot };
}

const equipped = (data, char) => Object.values(char.equipment || {}).map((id) => itemOf(data, id)).filter(Boolean);
const isRelic = (it) => it && it.id.startsWith('RELIC_');
const curseOf = (it) => (isRelic(it) ? it.curse : null);

// Estatísticas de combate = base + equipamentos (+ modificadores de maldições/efeitos).
function combatStats(data, char) {
  const base = char.stats || {};
  const out = {
    hp: base.hp, mana: base.mana, attack: base.attack || 0, defense: base.defense || 0, magic: base.magic || 0, speed: base.speed || 0,
    speedMultiplier: 1, resistances: {}, manaCostReduction: 0, staminaCostMultiplier: 1,
    potionHealMultiplier: 1, blessingsBlocked: false, damageBonus: {}, attributeBonuses: {},
  };
  const mana = [];
  for (const it of equipped(data, char)) {
    const s = it.stats || {};
    out.attack += s.attack || 0; out.defense += s.defense || 0; out.magic += s.magic || 0;
    if (s.speed) out.speed += s.speed;
    if (s.speed_percent) out.speedMultiplier *= 1 + s.speed_percent;
    const sp = it.special || {};
    if (sp.speed_percent) out.speedMultiplier *= 1 + sp.speed_percent;
    for (const [e, v] of Object.entries({ ...(it.resistances || {}), ...(sp.resistances || {}) })) out.resistances[e] = (out.resistances[e] || 0) + v;
    mana.push(Math.max(s.mana_cost_reduction || 0, sp.mana_cost_reduction || 0));
    for (const [e, v] of Object.entries(sp.damage_bonus || {})) out.damageBonus[e] = (out.damageBonus[e] || 0) + v;
    for (const a of ['intelligence', 'wisdom', 'spirit']) if (s[a]) out.attributeBonuses[a] = (out.attributeBonuses[a] || 0) + s[a];
    const c = curseOf(it);
    if (c) {
      if (c.speed_percent) out.speedMultiplier *= 1 + c.speed_percent;
      if (c.swim_dodge_stamina_multiplier) out.staminaCostMultiplier *= c.swim_dodge_stamina_multiplier;
      if (c.potion_heal_percent) out.potionHealMultiplier *= 1 + c.potion_heal_percent;
      if (c.effect === 'block_light_blessings_and_potion_heal_penalty') out.blessingsBlocked = true;
    }
  }
  out.manaCostReduction = mana.reduce((a, b) => a + b, 0);
  for (const k of Object.keys(out.resistances)) out.resistances[k] = Math.min(1, out.resistances[k]);
  return out;
}

const weapon = (data, char) => itemOf(data, (char.equipment || {}).main_hand);

// Perfil do ataque com arma: elemento, multiplicadores e penalidades de maldição.
function attackProfile(data, char, target, { environment = 'open', element } = {}) {
  const w = weapon(data, char);
  let el = element || 'ELEM_PHYSICAL';
  if (!element && w) {
    const alt = (w.special || {}).alternates_elements;
    if (alt) { char.attackCount = (char.attackCount || 0) + 1; el = alt[(char.attackCount - 1) % alt.length]; }
    else if (isRelic(w) && w.elements && w.elements.length) el = w.elements[0];
    else if (w.element) el = w.element;
  }
  let damageMult = 1, ignoreDefensePercent = 0;
  const sp = (w && w.special) || {};
  if (sp.damage_bonus_vs_corrupted && target && target.statuses && target.statuses.corrupted) damageMult *= 1 + sp.damage_bonus_vs_corrupted;
  for (const [e, v] of Object.entries(sp.ignore_defense_percent || {})) {
    if (((target.elements || {}).primary || []).includes(e)) ignoreDefensePercent = Math.max(ignoreDefensePercent, v);
  }
  if (sp.damage_bonus_vs_dimensional && ((target && target.tags) || []).includes('dimensional')) damageMult *= 1 + sp.damage_bonus_vs_dimensional;
  // Bônus contra alvos com certo status ou elemento primário (aplica uma vez, ex.: Martelo de Ferroprofundo vs congelado/Terra).
  const vs = sp.damage_bonus_vs;
  if (vs && target) {
    const byStatus = (vs.statuses || []).some((s) => target.statuses && target.statuses[s]);
    const byElement = (vs.elements || []).some((e) => ((target.elements || {}).primary || []).includes(e));
    if (byStatus || byElement) damageMult *= 1 + vs.value;
  }
  const c = curseOf(w);
  if (c && c.effect === 'damage_penalty_in_caves_or_underwater') {
    if ((char.hydration ?? 1) <= c.requires_hydration_above) return { blocked: 'hidratacao_insuficiente', element: el };
    if (environment === 'cave' || environment === 'underwater') damageMult *= 1 + c.damage_percent;
  }
  return { element: el, damageMult, ignoreDefensePercent, bleedChance: sp.bleed_bonus || 0, damageType: w ? w.damage_type : undefined };
}

// Alcance (m) = alcance da classe da arma * (1 + bônus de alcance da arma, ex.: Arco de Penas +40%).
function attackRange(data, char) {
  const w = weapon(data, char);
  const cls = w && w.weapon_class;
  const base = ((data.raw.items.weapon_classes || {})[cls] || { range_m: 1.0 }).range_m;
  return base * (1 + (((w && w.special) || {}).range_bonus || 0));
}

// Bônus de dano por elemento (ex.: Anel do Rei Partido: +30% Trevas/Sangue).
const damageBonusFor = (data, char, element) => 1 + (combatStats(data, char).damageBonus[element] || 0);

// Maldições com tempo: Lâmina do Crepúsculo drena Vitalidade por hora de uso (reforja de Dorn reduz pela metade).
function tickCurses(data, char, dtSeconds) {
  char.curseState = char.curseState || { drained: 0 };
  for (const it of equipped(data, char)) {
    const c = curseOf(it);
    if (c && c.effect === 'drain_max_vitality_per_hour') {
      const rate = c.value * ((char.reforged || {})[it.id] ? 0.5 : 1);
      const loss = (dtSeconds / 3600) * rate;
      char.curseState.drained += loss;
      char.attributes.vitality = Math.max(0, (char.attributes.vitality || 0) - loss);
    }
  }
}

// Coroa das Mil Vozes: ao morrer, bloqueia 1 magia aleatória por 1 hora.
function onDeath(data, char, now, rng = Math.random) {
  for (const it of equipped(data, char)) {
    const c = curseOf(it);
    if (c && c.effect === 'block_random_spell_on_death') {
      const spells = [...data.maps.spells.keys()];
      const pick = spells[Math.floor(rng() * spells.length)];
      char.blockedSpells = char.blockedSpells || {};
      char.blockedSpells[pick] = now + c.duration_seconds;
      return pick;
    }
  }
  return null;
}

module.exports = { attackRange, itemOf, canEquip, equip, combatStats, attackProfile, damageBonusFor, tickCurses, onDeath };
