'use strict';
// Carrega os 11 arquivos de data/ e valida IDs únicos e referências cruzadas.
const fs = require('fs');
const path = require('path');

const FILES = {
  elements: { file: 'elements.json', lists: ['elements'] },
  items: { file: 'items.json', lists: ['currencies', 'items'] },
  relics: { file: 'relics.json', lists: ['relics'] },
  spells: { file: 'spells.json', lists: ['spells'] },
  monsters: { file: 'monsters.json', lists: ['monsters'] },
  recipes: { file: 'recipes.json', lists: ['recipes', 'services'] },
  factions: { file: 'factions.json', lists: ['factions', 'regions', 'deities'] },
  quests: { file: 'quests.json', lists: ['quests', 'endings'] },
  fauna: { file: 'fauna.json', lists: ['biomes', 'fauna'] },
  npcs: { file: 'npcs.json', lists: ['npcs'] },
  structures: { file: 'structures.json', lists: ['structures', 'magic_constructions'] },
};

function loadRaw(dataDir) {
  const raw = {};
  const errors = [];
  for (const [key, { file }] of Object.entries(FILES)) {
    const p = path.join(dataDir, file);
    try {
      raw[key] = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (e) {
      errors.push(`${file}: ${e.message}`);
    }
  }
  return { raw, errors };
}

function buildMaps(raw, errors) {
  const maps = {};
  for (const [key, { file, lists }] of Object.entries(FILES)) {
    if (!raw[key]) continue;
    for (const list of lists) {
      const map = new Map();
      for (const rec of raw[key][list] || []) {
        if (!rec.id) { errors.push(`${file}/${list}: registro sem id`); continue; }
        if (map.has(rec.id)) errors.push(`${file}/${list}: ID duplicado ${rec.id}`);
        map.set(rec.id, rec);
      }
      maps[list] = map;
    }
  }
  // IDs de itens e relíquias não podem colidir entre si
  if (maps.items && maps.relics) {
    for (const id of maps.relics.keys()) if (maps.items.has(id)) errors.push(`ID repetido em items e relics: ${id}`);
  }
  if (raw.elements) {
    const grades = new Set();
    for (const g of (raw.spells || {}).mastery_grades || []) {
      if (grades.has(g.grade)) errors.push(`spells.json: grau duplicado ${g.grade}`);
      grades.add(g.grade);
    }
  }
  return maps;
}

const TAGS = ['undead', 'demon', 'spirit', 'dimensional'];

function validateRefs(raw, maps, errors) {
  const has = (list, id) => maps[list] && maps[list].has(id);
  const check = (where, list, id) => {
    if (id == null) return;
    if (!has(list, id)) errors.push(`${where}: ${list} inexistente "${id}"`);
  };
  const checkElems = (where, ids) => (ids || []).forEach((e) => check(where, 'elements', e));
  const itemOrRelic = (where, id) => {
    if (!has('items', id) && !has('relics', id)) errors.push(`${where}: item/relíquia inexistente "${id}"`);
  };
  const scale = (raw.factions || {}).reputation_scale || [];
  const checkRep = (where, r) => {
    if (r != null && !scale.includes(r)) errors.push(`${where}: nível de reputação inválido "${r}"`);
  };
  const npcIds = new Set();
  for (const f of (raw.factions || {}).factions || []) if (f.leader && f.leader.id) npcIds.add(f.leader.id);
  for (const n of (raw.npcs || {}).npcs || []) {
    if (npcIds.has(n.id)) errors.push(`npcs.${n.id}: ID colide com líder de facção`);
    npcIds.add(n.id);
  }
  const checkActor = (where, id) => {
    if (!id) return;
    if (id.startsWith('MOB_') || id.startsWith('BOSS_')) check(where, 'monsters', id);
    else if (id.startsWith('DEITY_')) check(where, 'deities', id);
    else if (id.startsWith('NPC_')) { if (!npcIds.has(id)) errors.push(`${where}: NPC inexistente "${id}"`); }
  };

  // elements
  const ELEM = (raw.elements || {});
  for (const [atk, row] of Object.entries(ELEM.matrix || {})) {
    if (atk.startsWith('_')) continue;
    check(`elements.matrix.${atk}`, 'elements', atk);
    for (const def of Object.keys(row)) check(`elements.matrix.${atk}`, 'elements', def);
  }
  for (const r of ELEM.reactions || []) {
    checkElems(`elements.reactions.${r.id}`, r.elements);
    const v = r.vfx, w = `elements.reactions.${r.id}.vfx`;
    if (!v) errors.push(`${w}: ausente`);
    else {
      if (!/^#[0-9a-fA-F]{6}$/.test(v.color || '')) errors.push(`${w}: color inválida`);
      if (!v.particle || !v.label) errors.push(`${w}: particle e label são obrigatórios`);
      if (!(v.screen_shake >= 0 && v.screen_shake <= 1)) errors.push(`${w}: screen_shake deve estar em [0,1]`);
    }
  }
  for (const e of ELEM.elements || []) if (!/^#[0-9a-fA-F]{6}$/.test(e.color || '') || !e.aura_name) errors.push(`elements.${e.id}: color e aura_name são obrigatórios`);

  // items
  const wclasses = (raw.items || {}).weapon_classes || {};
  for (const it of (raw.items || {}).items || []) {
    if (it.type === 'weapon') {
      if (!wclasses[it.weapon_class]) errors.push(`items.${it.id}: weapon_class sem alcance em weapon_classes`);
      if (!it.slot) errors.push(`items.${it.id}: arma sem slot`);
      if (!it.stats || (typeof it.stats.attack !== 'number' && typeof it.stats.magic !== 'number')) errors.push(`items.${it.id}: arma sem stats.attack ou stats.magic`);
      if (!((raw.items || {}).damage_types || []).includes(it.damage_type)) errors.push(`items.${it.id}: damage_type inválido ou ausente`);
    }
    if (it.type === 'material' && typeof it.value_copper !== 'number') errors.push(`items.${it.id}: material sem value_copper`);
    if (it.element) check(`items.${it.id}`, 'elements', it.element);
    const vs = (it.special || {}).damage_bonus_vs;
    if (vs) {
      if (typeof vs.value !== 'number') errors.push(`items.${it.id}.special.damage_bonus_vs: value numérico obrigatório`);
      checkElems(`items.${it.id}.special.damage_bonus_vs`, vs.elements);
    }
    Object.keys(it.resistances || {}).forEach((e) => check(`items.${it.id}.resistances`, 'elements', e));
    Object.keys(((it.special || {}).ignore_defense_percent) || {}).forEach((e) => check(`items.${it.id}.special`, 'elements', e));
  }

  // spells: formato dos efeitos executados pelo combate
  for (const s of (raw.spells || {}).spells || []) {
    for (const e of s.effects || []) {
      const w = `spells.${s.id}.effects`;
      if (e.type === 'lifesteal' && !(e.value > 0 && e.value <= 1)) errors.push(`${w}: lifesteal.value deve estar em (0,1]`);
      if (e.type === 'bonus_vs_tags' && (!Array.isArray(e.tags) || !e.tags.length || typeof e.value !== 'number')) errors.push(`${w}: bonus_vs_tags exige tags[] e value numérico`);
      if (e.bonus_vs_aura) { check(w, 'elements', e.bonus_vs_aura); if (typeof e.bonus_value !== 'number') errors.push(`${w}: bonus_vs_aura exige bonus_value numérico`); }
      if (e.type === 'damage_aoe' && e.radius !== undefined && !(e.radius > 0)) errors.push(`${w}: damage_aoe.radius deve ser > 0`);
      if (e.type === 'summon' && !['defeated_creature', 'abyss_shadows'].includes(e.source)) errors.push(`${w}: summon.source inválido`);
      if (e.type === 'summon' && !(e.duration > 0)) errors.push(`${w}: summon exige duration`);
      if (e.type === 'dot' && e.duration && !(e.dps_percent_of_hit > 0)) errors.push(`${w}: dot com duration exige dps_percent_of_hit`);
    }
  }

  // relics
  for (const r of (raw.relics || {}).relics || []) {
    const w = `relics.${r.id}`;
    if (r.type === 'weapon' && !(((raw.items || {}).weapon_classes || {})[r.weapon_class])) errors.push(`${w}: weapon_class sem alcance em weapon_classes`);
    if (r.type === 'weapon' && !((raw.items || {}).damage_types || []).includes(r.damage_type)) errors.push(`${w}: damage_type inválido ou ausente`);
    checkElems(w, r.elements);
    Object.keys(((r.special || {}).resistances) || {}).forEach((e) => check(w, 'elements', e));
    checkElems(w, (r.special || {}).alternates_elements);
    checkElems(w, (r.special || {}).projectile_elements);
    Object.keys(((r.special || {}).damage_bonus) || {}).forEach((e) => check(w, 'elements', e));
    const rep = (r.requirements || {}).reputation;
    if (rep) { check(w, 'factions', rep.faction_id); check(w, 'deities', rep.deity_id); }
  }

  // spells
  const catIds = new Set((((raw.spells || {}).categories) || []).map((c) => c.id));
  for (const s of (raw.spells || {}).spells || []) {
    if (!catIds.has(s.category)) errors.push(`spells.${s.id}: categoria inexistente (${s.category})`);
    check(`spells.${s.id}`, 'elements', s.school);
    if (typeof s.base_power !== 'number' || s.base_power < 0) errors.push(`spells.${s.id}: base_power inválido`);
  }

  // monsters
  for (const m of (raw.monsters || {}).monsters || []) {
    const w = `monsters.${m.id}`;
    for (const k of ['primary', 'weak_to', 'resistant_to', 'immune_to']) checkElems(`${w}.${k}`, (m.elements || {})[k]);
    // Tipos de dano de monstros: os 4 de `damage_types` + 'cold_metal' (material; ainda sem arma que o use).
    const known = [...((raw.items || {}).damage_types || []), 'cold_metal'];
    for (const k of ['weak_to_damage_types', 'resistant_to_damage_types']) {
      for (const t of m[k] || []) if (!known.includes(t)) errors.push(`${w}.${k}: tipo de dano desconhecido ${t}`);
    }
    for (const d of m.drops || []) {
      itemOrRelic(`${w}.drops`, d.item_id);
      if (!(d.chance > 0 && d.chance <= 1)) errors.push(`${w}.drops ${d.item_id}: chance fora de (0,1]`);
      if (d.min > d.max) errors.push(`${w}.drops ${d.item_id}: min > max`);
    }
    for (const rg of m.regions || []) check(`${w}.regions`, 'regions', rg);
    for (const t of m.tags || []) if (!TAGS.includes(t)) errors.push(`${w}: tag desconhecida "${t}"`);
    if (typeof m.respawn_seconds !== 'number') errors.push(`${w}: respawn_seconds ausente`);
  }

  // recipes
  for (const r of (raw.recipes || {}).recipes || []) {
    const w = `recipes.${r.id}`;
    for (const g of r.ingredients || []) itemOrRelic(`${w}.ingredients`, g.item_id);
    if (r.output.item_id) itemOrRelic(`${w}.output`, r.output.item_id);
    if (r.output.relic_id) check(`${w}.output`, 'relics', r.output.relic_id);
    if (r.faction_id) check(w, 'factions', r.faction_id);
  }

  // factions
  for (const f of (raw.factions || {}).factions || []) {
    const w = `factions.${f.id}`;
    if (f.deity_id) check(w, 'deities', f.deity_id);
    for (const rel of f.relations || []) if (rel.faction_id !== '*') check(`${w}.relations`, 'factions', rel.faction_id);
    for (const b of f.benefits || []) {
      checkRep(`${w}.benefits`, b.min_reputation);
      if (b.recipe_id) check(`${w}.benefits`, 'recipes', b.recipe_id);
    }
    checkElems(`${w}.forbids_schools`, f.forbids_schools);
  }

  // quests
  const checkRepList = (w, list) => (list || []).forEach((x) => check(w, 'factions', x.faction_id));
  for (const q of (raw.quests || {}).quests || []) {
    const w = `quests.${q.id}`;
    (q.regions || []).forEach((r) => check(w, 'regions', r));
    (q.monsters || []).forEach((m) => check(w, 'monsters', m));
    check(w, 'factions', q.faction_id);
    check(w, 'recipes', q.recipe_id);
    check(w, 'relics', q.relic_id);
    checkActor(`${w}.giver`, q.giver);
    for (const g of q.requires_items || []) itemOrRelic(w, g.item_id);
    for (const g of (q.rewards && q.rewards.items) || []) itemOrRelic(w, g.item_id);
    if (q.boss && q.boss.boss_id) check(w, 'monsters', q.boss.boss_id);
    (q.start_items || []).forEach((i) => itemOrRelic(w, i));
    (q.npcs || []).forEach((n) => check(w, 'npcs', n));
    (q.structures || []).forEach((x) => check(w, 'structures', x));
    (q.fauna || []).forEach((x) => check(w, 'fauna', x));
    checkRepList(`${w}.reputation_effects`, q.reputation_effects);
    const seen = new Set();
    for (const c of q.choices || []) {
      if (seen.has(c.id)) errors.push(`${w}: choice duplicada ${c.id}`);
      seen.add(c.id);
      const e = c.effects || {};
      checkRepList(`${w}.choices.${c.id}`, e.reputation);
      (e.deity_reputation || []).forEach((d) => check(`${w}.choices.${c.id}`, 'deities', d.deity_id));
      if (e.deity_id) check(`${w}.choices.${c.id}`, 'deities', e.deity_id);
      Object.keys(e.monster_state || {}).forEach((m) => check(`${w}.choices.${c.id}`, 'monsters', m));
    }
  }
  for (const e of (raw.quests || {}).endings || []) check(`quests.${e.id}`, 'relics', e.relic_id);

  validateWorld(raw, maps, errors, { check, checkElems });
}

// Mundo vivo (fauna.json, npcs.json, structures.json): referências cruzadas e marcação `provisional`.
function validateWorld(raw, maps, errors, { check, checkElems }) {
  const W = ['fauna', 'npcs', 'structures'];
  if (!W.every((k) => raw[k])) return;
  const has = (list, id) => maps[list] && maps[list].has(id);
  const prov = (w, rec) => { if (rec.provisional !== true) errors.push(`${w}: provisional deve ser true`); };
  const checkDrops = (w, drops) => {
    for (const d of drops || []) {
      if (!has('items', d.item_id)) errors.push(`${w}: item inexistente "${d.item_id}"`);
      if (!(d.chance > 0 && d.chance <= 1)) errors.push(`${w} ${d.item_id}: chance fora de (0,1]`);
      if (!(d.min >= 1 && d.min <= d.max)) errors.push(`${w} ${d.item_id}: min/max inválidos`);
    }
  };
  const WEATHERS = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
  const PHASES = ['dawn', 'day', 'dusk', 'night'];

  // fauna
  const F = raw.fauna;
  for (const b of F.biomes || []) {
    prov(`fauna.${b.id}`, b);
    (b.regions || []).forEach((r) => check(`fauna.${b.id}`, 'regions', r));
  }
  for (const f of F.fauna || []) {
    const w = `fauna.${f.id}`;
    prov(w, f);
    (f.regions || []).forEach((r) => check(w, 'regions', r));
    if (!f.regions || !f.regions.length) errors.push(`${w}: sem regiões`);
    const biome = (maps.biomes || new Map()).get(f.biome);
    if (!biome) errors.push(`${w}: bioma inexistente "${f.biome}"`);
    else if (!(f.regions || []).some((r) => biome.regions.includes(r))) errors.push(`${w}: bioma ${f.biome} não existe nas regiões da fauna`);
    if (!(F.behaviors || []).includes(f.behavior)) errors.push(`${w}: behavior inválido "${f.behavior}"`);
    if (!(F.habits || []).includes(f.habit)) errors.push(`${w}: habit inválido "${f.habit}"`);
    const t = f.preferred_temperature || {};
    if (!(t.min >= 0 && t.max <= 100 && t.min <= t.max)) errors.push(`${w}: preferred_temperature inválida`);
    if (!(f.hp > 0 && f.hp <= 200)) errors.push(`${w}: hp deve estar em (0,200]`);
    if (!f.diet) errors.push(`${w}: diet ausente`);
    checkDrops(`${w}.drops`, f.drops);
    for (const r of f.reacts_to || []) {
      const rw = `${w}.reacts_to`;
      if (!(F.effects_vocabulary || []).includes(r.effect)) errors.push(`${rw}: effect inválido "${r.effect}"`);
      if (r.type === 'weather') { if (!WEATHERS.includes(r.value)) errors.push(`${rw}: clima inválido "${r.value}"`); }
      else if (r.type === 'phase') { if (!PHASES.includes(r.value)) errors.push(`${rw}: fase inválida "${r.value}"`); }
      else if (r.type === 'element') check(rw, 'elements', r.value);
      else if (r.type === 'spell') check(rw, 'spells', r.value);
      else errors.push(`${rw}: type inválido "${r.type}"`);
    }
  }

  // estruturas
  const S = raw.structures;
  for (const s of S.structures || []) {
    const w = `structures.${s.id}`;
    prov(w, s);
    check(w, 'regions', s.region);
    const biome = (maps.biomes || new Map()).get(s.biome);
    if (!biome) errors.push(`${w}: bioma inexistente "${s.biome}"`);
    else if (!biome.regions.includes(s.region)) errors.push(`${w}: bioma ${s.biome} não existe na região ${s.region}`);
    if (!(S.kinds || []).includes(s.kind)) errors.push(`${w}: kind inválido "${s.kind}"`);
    const pos = (o) => o && o.x > 0 && o.y > 0 && o.z > 0;
    if (!pos(s.size)) errors.push(`${w}: size deve ter x,y,z > 0`);
    if (!s.collision || s.collision.type !== 'box' || !pos(s.collision.size)) errors.push(`${w}: collision deve ser box com size > 0`);
    const m = s.material || {};
    if (!m.type || !(m.durability > 0) || typeof m.flammable !== 'boolean') errors.push(`${w}: material exige type, durability > 0 e flammable`);
    Object.entries(m.resistances || {}).forEach(([e, v]) => { check(`${w}.material`, 'elements', e); if (!(v > 0)) errors.push(`${w}.material: multiplicador inválido ${e}`); });
    if (s.loot) checkDrops(`${w}.loot`, s.loot.items);
    for (const id of s.npcs || []) {
      const n = (maps.npcs || new Map()).get(id);
      if (!n) errors.push(`${w}: npcs inexistente "${id}"`);
      else if (n.region !== s.region) errors.push(`${w}: NPC ${id} em outra região`);
    }
    for (const id of s.fauna || []) {
      const f = (maps.fauna || new Map()).get(id);
      if (!f) errors.push(`${w}: fauna inexistente "${id}"`);
      else if (!f.regions.includes(s.region)) errors.push(`${w}: fauna ${id} não ocorre na região ${s.region}`);
    }
    for (const id of s.monsters || []) {
      const mo = (maps.monsters || new Map()).get(id);
      if (!mo) errors.push(`${w}: monsters inexistente "${id}"`);
      else if (!(mo.regions || []).includes(s.region)) errors.push(`${w}: monstro ${id} não ocorre na região ${s.region}`);
    }
  }
  for (const c of S.magic_constructions || []) {
    const w = `structures.${c.id}`;
    prov(w, c);
    if (!(S.magic_construction_types || []).includes(c.type)) errors.push(`${w}: type inválido "${c.type}"`);
    check(w, 'elements', c.school);
    check(w, 'elements', c.min_school);
    const sp = (maps.spells || new Map()).get(c.spell_id);
    if (!sp) errors.push(`${w}: spells inexistente "${c.spell_id}"`);
    else {
      if (sp.school !== c.school) errors.push(`${w}: escola difere da magia ${c.spell_id}`);
      if (!(c.min_grade >= sp.grade)) errors.push(`${w}: min_grade menor que o grau da magia ${c.spell_id}`);
    }
    if (!((raw.spells.mastery_grades || []).some((g) => g.grade === c.min_grade))) errors.push(`${w}: min_grade inexistente`);
    for (const k of ['mana_cost', 'max_mass_kg', 'max_duration_s', 'cooldown_s', 'structure_hp']) if (!(c[k] > 0)) errors.push(`${w}: ${k} deve ser > 0`);
    const sz = c.max_size_m || {};
    if (!(sz.x > 0 && sz.y > 0 && sz.z > 0)) errors.push(`${w}: max_size_m deve ter x,y,z > 0`);
    checkElems(`${w}.weak_to`, c.weak_to);
  }

  // NPCs
  const N = raw.npcs;
  for (const n of N.npcs || []) {
    const w = `npcs.${n.id}`;
    prov(w, n);
    check(w, 'regions', n.region);
    check(w, 'factions', n.faction_id);
    check(w, 'deities', n.deity_id);
    if (!(N.roles || []).includes(n.role)) errors.push(`${w}: role inválido "${n.role}"`);
    const home = (maps.structures || new Map()).get(n.home_structure_id);
    if (!home) errors.push(`${w}: structures inexistente "${n.home_structure_id}"`);
    else {
      if (home.region !== n.region) errors.push(`${w}: estrutura base em outra região`);
      if (!(home.npcs || []).includes(n.id)) errors.push(`${w}: estrutura ${home.id} não lista o NPC`);
    }
    for (const slot of N.routine_slots || []) {
      const r = (n.routine || {})[slot];
      if (!r || !r.activity) { errors.push(`${w}.routine: slot "${slot}" ausente ou sem activity`); continue; }
      const st = (maps.structures || new Map()).get(r.structure_id);
      if (!st) errors.push(`${w}.routine.${slot}: structures inexistente "${r.structure_id}"`);
      else if (st.region !== n.region) errors.push(`${w}.routine.${slot}: estrutura em outra região`);
    }
    for (const k of ['saudacao', 'rumor', 'despedida']) if (!((n.dialogue || {})[k] || '').trim()) errors.push(`${w}.dialogue: ${k} ausente`);
    if (n.shop !== null && n.shop !== undefined) {
      if (!Array.isArray(n.shop.sells) || !n.shop.sells.length) errors.push(`${w}.shop: sells vazio`);
      if (!(n.shop.buys_percent >= 0 && n.shop.buys_percent <= 1)) errors.push(`${w}.shop: buys_percent fora de [0,1]`);
      for (const s of n.shop.sells || []) {
        if (!has('items', s.item_id)) errors.push(`${w}.shop: item inexistente "${s.item_id}"`);
        if (!has('currencies', s.currency)) errors.push(`${w}.shop: moeda inexistente "${s.currency}"`);
        if (!(Number.isInteger(s.price) && s.price > 0)) errors.push(`${w}.shop ${s.item_id}: price deve ser inteiro > 0`);
      }
    }
    for (const sv of n.services || []) if (!has('services', sv)) errors.push(`${w}: serviço inexistente "${sv}"`);
  }
}

function loadData(dataDir = path.join(__dirname, '..', 'data')) {
  const { raw, errors } = loadRaw(dataDir);
  const maps = buildMaps(raw, errors);
  if (errors.length === 0) validateRefs(raw, maps, errors);
  const counts = {
    elementos: (maps.elements || new Map()).size,
    itens: ((maps.items || new Map()).size) + ((maps.currencies || new Map()).size),
    reliquias: (maps.relics || new Map()).size,
    magias: (maps.spells || new Map()).size,
    monstros: (maps.monsters || new Map()).size,
    receitas: (maps.recipes || new Map()).size,
    faccoes: (maps.factions || new Map()).size,
    missoes: (maps.quests || new Map()).size,
    biomas: (maps.biomes || new Map()).size,
    fauna: (maps.fauna || new Map()).size,
    npcs: (maps.npcs || new Map()).size,
    estruturas: (maps.structures || new Map()).size,
    construcoes_magicas: (maps.magic_constructions || new Map()).size,
  };
  return { raw, maps, errors, counts };
}

module.exports = { loadData, FILES };
