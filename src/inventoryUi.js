'use strict';
// Regras puras do inventário "grande" (sem DOM): categorias, slots de equipamento, equipar/desequipar, usar, separar, combinar, ordenar, descartar e comparar.
// Reutiliza src/inventory.js (pilhas/peso), src/equipment.js (requisitos e atributos de combate) e src/survival.js (efeitos de poção/comida); nenhum dado é duplicado.
// state = { inv, equipment }  (inv = inventário de src/inventory.js; equipment = { slot: itemId } com o MESMO objeto usado no herói do combate).
// Item equipado SAI da bolsa (fica só em `equipment`); desequipar devolve à bolsa. Toda operação é "tudo ou nada" (trabalha numa cópia e só então confirma),
// então a quantidade total de cada item (bolsa + equipado) é conservada, salvo uso/descarte explícitos.
//
// REGRA DE CATEGORIA (data/items.json não tem campo `category`; se um item passar a ter, ele vale):
//   1. def.category válida; 2. quest_item / type 'quest' / 'key' -> Itens de missão; 3. RELIC_* ou unique_per_server ou type 'special' -> Itens especiais;
//   4. type weapon -> Armas; armor -> Armaduras; accessory -> Acessórios;
//   5. potion/food ou material com efeito de sobrevivência (ex.: Água Purificada) -> Consumíveis;
//   6. material com `source` MOB_*/BOSS_* ou id com carne/couro/presa/olho/garra/escama/chifre/pele... -> Recursos de criaturas;
//   7. material com id de erva/cogumelo/fruta/raiz/flor/folha -> Ervas; de minério/pedra/mithril/cristal/gema/barra -> Minérios; demais -> Materiais.
//   "Magias" não é item: a aba mostra o Grimório (magias destravadas e bloqueadas), tratado pela interface.
// Slots de equipamento aceitos pelo motor = campo `slot` dos itens/relíquias; os demais ficam vazios (ver SLOTS[].supported).
const Inv = require('./inventory');
const Eq = require('./equipment');
const Surv = require('./survival');

const CATEGORIES = [
  { id: 'armas', name: 'Armas', icon: 'sword' },
  { id: 'armaduras', name: 'Armaduras', icon: 'armor' },
  { id: 'acessorios', name: 'Acessórios', icon: 'ring' },
  { id: 'magias', name: 'Magias', icon: 'book', virtual: true },
  { id: 'consumiveis', name: 'Consumíveis', icon: 'flask' },
  { id: 'materiais', name: 'Materiais', icon: 'cube' },
  { id: 'ervas', name: 'Ervas', icon: 'leaf' },
  { id: 'minerios', name: 'Minérios', icon: 'gem' },
  { id: 'criaturas', name: 'Recursos de criaturas', short: 'Criaturas', icon: 'fang' },
  { id: 'missao', name: 'Itens de missão', short: 'Missão', icon: 'scroll' },
  { id: 'especiais', name: 'Itens especiais', short: 'Especiais', icon: 'star' },
];
const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

// Slots do boneco. Os que nenhum item dos dados usa (ombros, mãos, pernas, amuleto) ficam vazios até existirem itens.
const SLOTS = [
  { id: 'head', name: 'Cabeça' }, { id: 'shoulders', name: 'Ombros' }, { id: 'chest', name: 'Peitoral' }, { id: 'hands', name: 'Mãos' },
  { id: 'legs', name: 'Pernas' }, { id: 'feet', name: 'Botas' }, { id: 'back', name: 'Capa' },
  { id: 'main_hand', name: 'Arma principal' }, { id: 'off_hand', name: 'Arma secundária' }, { id: 'shield', name: 'Escudo' },
  { id: 'ring', name: 'Anel' }, { id: 'amulet', name: 'Amuleto' },
];
const SLOT_NAME = Object.fromEntries(SLOTS.map((s) => [s.id, s.name]));
const ATTR_NAME = { strength: 'Força', vitality: 'Vitalidade', resistance: 'Resistência', agility: 'Agilidade', dexterity: 'Destreza', intelligence: 'Inteligência', wisdom: 'Sabedoria', perception: 'Percepção', spirit: 'Espírito', luck: 'Sorte' };
const RARITY_RANK = { comum: 0, incomum: 1, raro: 2, epico: 3, lendario: 4 };
const STACKABLE_TYPES = new Set(['potion', 'food', 'material']);

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rarityKey = (r) => norm(r) || 'comum';
const rarityRank = (r) => (RARITY_RANK[rarityKey(r)] === undefined ? 0 : RARITY_RANK[rarityKey(r)]);
const clone = (o) => JSON.parse(JSON.stringify(o));
const lookup = (db, id) => Inv.lookup(db, id);

// Pilhas: o JSON só marca `stackable` em 4 itens. No jogo 3D, poção/comida/material sem a marca passam a empilhar (em memória; data/items.json não muda).
function applyStackDefaults(db) {
  let n = 0;
  for (const def of db.maps.items.values()) if (def.stackable === undefined && STACKABLE_TYPES.has(def.type)) { def.stackable = true; n++; }
  return n;
}

const usableFx = (e) => !!(e && (e.restore_hp || e.restore_mana || e.restore_stamina || e.hunger_restore_percent || e.thirst_restore_percent || e.hp_regen_per_sec));
const CREATURE_RE = /(MEAT|LEATHER|FANG|ASH_EYE|OLHO|PRESA|GARRA|ESCAMA|CHIFRE|PELE|CRINA|CAUDA|PENA|CORACAO|BANDAGEM|FERRADURA|TINTA|GAS_DO)/;
const HERB_RE = /(ERVA|COGUMELO|FRUTA|RAIZ|FLOR|FOLHA|MUSGO|SEIVA)/;
const MINERAL_RE = /(MINERIO|ORE|PEDRA|MITHRIL|CRISTAL|GEMA|JADE|PEROLA|BARRA_DE)/;

function categoryOf(def) {
  if (!def) return 'materiais';
  if (def.category && CAT_BY_ID[def.category] && !CAT_BY_ID[def.category].virtual) return def.category;
  if (def.quest_item || def.type === 'quest' || def.type === 'key') return 'missao';
  if (/^RELIC_/.test(def.id || '') || def.unique_per_server || def.type === 'special') return 'especiais';
  if (def.type === 'weapon') return 'armas';
  if (def.type === 'armor') return 'armaduras';
  if (def.type === 'accessory') return 'acessorios';
  if (def.type === 'potion' || def.type === 'food' || usableFx(def.effect)) return 'consumiveis';
  const id = String(def.id || '').toUpperCase(), src = String(def.source || '');
  if (/^(MOB|BOSS)_/.test(src) || /Oni/.test(src) || CREATURE_RE.test(id)) return 'criaturas';
  if (HERB_RE.test(id)) return 'ervas';
  if (MINERAL_RE.test(id)) return 'minerios';
  return 'materiais';
}

// Forma do item (modelo no chão quando cai de um monstro/animal e ícone na bolsa), por palavra-chave do id, na ordem (rodada 16).
const DROP_KINDS = [
  ['fang', /(PRESA|FANG|GARRA|CLAW|DENTE)/], ['horn', /CHIFRE/], ['heart', /CORACAO/], ['eye', /(OLHO|_EYE)/],
  ['hide', /(PELE|LEATHER|COURO|CRINA|BANDAGEM)/], ['meat', /(MEAT|CARNE)/], ['scale', /ESCAMA/], ['feather', /PENA/],
  ['tail', /CAUDA/], ['essence', /(ESSENCIA|GAS_|TINTA)/], ['horseshoe', /FERRADURA/], ['rune', /RUNA/],
  ['pearl', /PEROLA/], ['crystal', /(CRISTAL|GEMA|JADE|FRAGMENTO)/], ['mushroom', /COGUMELO/], ['wood', /(MADEIRA|RAIZ)/],
  ['herb', /(ERVA|FOLHA|FLOR|MUSGO|FRUTA|SEIVA)/], ['ore', /(MINERIO|_ORE|FERRO|PEDRA|MITHRIL|BARRA_DE)/],
];
const GEAR_KINDS = ['sword', 'dagger', 'bow', 'staff', 'hammer', 'spear', 'book', 'helm', 'armor', 'boots', 'cloak', 'shield', 'ring'];
const DROP_KIND_LIST = ['fang', 'horn', 'heart', 'eye', 'hide', 'meat', 'scale', 'feather', 'tail', 'essence', 'horseshoe', 'rune', 'pearl', 'crystal', 'mushroom', 'wood', 'herb', 'ore', 'flask', 'gem', 'coin'].concat(GEAR_KINDS);
// Cor por palavra do id (material) ou, sem palavra, a cor típica da forma.
const DROP_TINTS = [
  [/VERMELH|SANGUE/, '#b8432f'], [/GELO|NEVE/, '#a8d4ec'], [/DOURAD|OURO|SOLAR/, '#e0b84a'], [/ESMERALDA|JADE|VIVA|MAIA/, '#3fae6a'],
  [/FOGO|INCANDESC|BRASA|VULCAN|FURIA|BOITATA/, '#ff7a2a'], [/ABISSAL|KRAKEN|LEVIATA|PROFUNDEZA/, '#5a4fa0'], [/CELEST|AURORA|ETEREA|ARCO_IRIS|VENTO/, '#9fd6ff'],
  [/ASH|CINZ|SCORCHED|MALDIT|AMALDI/, '#6a5f55'], [/ESPECTRO|FATUO/, '#bfc7ff'], [/MITHRIL/, '#cfe3ea'], [/TRAMA/, '#b05cff'], [/PANTANO/, '#7f9a4a'],
];
const KIND_COLOR = { fang: '#ece2c6', horn: '#cbb894', heart: '#a8323a', eye: '#efe7d2', hide: '#8a5a36', meat: '#b0413a', scale: '#5f8a6a', feather: '#e2dacb', tail: '#a07850',
  essence: '#ffb44a', horseshoe: '#7a7570', rune: '#9a968e', pearl: '#f2eee6', crystal: '#8fd0ff', mushroom: '#c8a070', wood: '#8a6440', herb: '#5f9a42', ore: '#8a7f74', flask: '#d65a5a' };
function dropKind(def) {
  if (!def) return 'gem';
  if (def.type === 'potion') return 'flask';
  if (def.type === 'food') return 'meat';
  if (def.slot || def.weapon_class || def.type === 'weapon' || def.type === 'armor' || def.type === 'accessory') { const ic = iconOf(def); return GEAR_KINDS.includes(ic) ? ic : 'gem'; } // arma/equipamento: modelo 3D pela classe
  const id = String(def.id || '').toUpperCase();
  for (const [k, re] of DROP_KINDS) if (re.test(id)) return k;
  return 'gem';
}
// { kind, color }: color null = usar a cor da raridade (gema genérica).
function dropLook(def) {
  const kind = dropKind(def), id = String((def && def.id) || '').toUpperCase();
  if (kind === 'gem') return { kind, color: null };
  if (GEAR_KINDS.includes(kind)) return { kind, color: '#ffffff' }; // arma/equipamento: cores do próprio modelo; raridade no anel
  for (const [re, c] of DROP_TINTS) if (re.test(id)) return { kind, color: c };
  return { kind, color: KIND_COLOR[kind] || null };
}
const DROP_ICON = { fang: 'fang', horn: 'horn', heart: 'heart', eye: 'eye', hide: 'hide', meat: 'meat', scale: 'scale', feather: 'feather', tail: 'tail', essence: 'essence',
  horseshoe: 'horseshoe', rune: 'rune', pearl: 'pearl', crystal: 'gem', mushroom: 'mushroom', wood: 'wood', herb: 'leaf', ore: 'ore' };

// Ícone (chave em web3d/main3d.js) por item: categoria + subtipo (classe da arma, slot da armadura); materiais, ervas, minérios e partes de criatura pela forma.
function iconOf(def) {
  const cat = categoryOf(def);
  if (def && def.weapon_class) {
    const c = String(def.weapon_class);
    if (/bow|arco/.test(c)) return 'bow';
    if (/staff|cajado|wand|varinha/.test(c)) return 'staff';
    if (/hammer|martelo|axe|machado/.test(c)) return 'hammer';
    if (/dagger|knife|adaga|faca/.test(c)) return 'dagger';
    if (/tome|grim|book/.test(c)) return 'book';
    if (/spear|lan/.test(c)) return 'spear';
    return 'sword';
  }
  if (def && def.slot) return { head: 'helm', chest: 'armor', back: 'cloak', feet: 'boots', shield: 'shield', ring: 'ring', main_hand: 'sword', off_hand: 'book' }[def.slot] || (CAT_BY_ID[cat] || {}).icon;
  if (def && def.type === 'food') return 'meat';
  if (cat === 'criaturas' || cat === 'ervas' || cat === 'minerios' || cat === 'materiais') { const k = DROP_ICON[dropKind(def)]; if (k) return k; }
  return (CAT_BY_ID[cat] || CAT_BY_ID.materiais).icon;
}

const isEquippable = (def) => !!(def && def.slot && (def.type === 'weapon' || def.type === 'armor' || def.type === 'accessory'));
const slotsInUse = (db) => new Set([...db.maps.items.values(), ...(db.maps.relics ? db.maps.relics.values() : [])].map((d) => d.slot).filter(Boolean));
const slotList = (db) => { const used = slotsInUse(db); return SLOTS.map((s) => ({ ...s, supported: used.has(s.id) })); };
const slotName = (id) => SLOT_NAME[id] || id;

function weightOfDef(def) {
  const ok = !!(def && Number.isFinite(def.weight) && def.weight >= 0);
  return { value: ok ? def.weight : Inv.DEFAULT_WEIGHT, provisional: !ok };
}
const maxStackOfDef = (def) => (def && def.stackable && !def.unique_per_server ? (Number.isInteger(def.max_stack) && def.max_stack > 0 ? def.max_stack : Inv.DEFAULT_MAX_STACK) : 1);

// ---------- contagem e conservação ----------
function countAll(state) {
  const out = {};
  for (const s of state.inv.slots) out[s.itemId] = (out[s.itemId] || 0) + s.qty;
  for (const id of Object.values(state.equipment || {})) out[id] = (out[id] || 0) + 1;
  return out;
}
function sameCounts(a, b) {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of ks) if ((a[k] || 0) !== (b[k] || 0)) return false;
  return true;
}
function integrity(state, db) { // true se as pilhas respeitam limites e não há quantidade inválida
  const seen = {};
  for (const s of state.inv.slots) {
    const def = lookup(db, s.itemId);
    if (!Number.isInteger(s.qty) || s.qty < 1 || s.qty > maxStackOfDef(def)) return false;
    seen[s.itemId] = true;
  }
  for (const [slot, id] of Object.entries(state.equipment || {})) { const d = lookup(db, id); if (!d || d.slot !== slot) return false; }
  return state.inv.slots.length <= state.inv.maxSlots;
}

// ---------- trabalho em cópia (tudo ou nada) ----------
function work(state) { return { inv: { maxWeight: state.inv.maxWeight, maxSlots: state.inv.maxSlots, slots: clone(state.inv.slots) }, equipment: { ...(state.equipment || {}) } }; }
function commit(state, w) {
  state.inv.slots.length = 0; for (const s of w.inv.slots) state.inv.slots.push(s);
  for (const k of Object.keys(state.equipment)) delete state.equipment[k];
  Object.assign(state.equipment, w.equipment);
}
const fail = (reason) => ({ ok: false, reason });

// ---------- requisitos e equipar ----------
const REASON_TEXT = {
  item_inexistente: 'Item inexistente.', sem_slot: 'Este item não pode ser equipado.', nivel_insuficiente: 'Nível insuficiente.', reputacao_divina: 'Reputação divina insuficiente.',
  reputacao_faccao: 'Reputação de facção insuficiente.', nao_tem_item: 'Você não possui este item.', slot_vazio: 'Nada equipado neste espaço.', peso_excedido: 'Peso excedido na bolsa.',
  sem_espaco: 'Bolsa cheia.', item_unico: 'Item único já na bolsa.', quantidade_invalida: 'Quantidade inválida.', nao_empilhavel: 'Este item não empilha.', item_de_missao: 'Itens de missão não podem ser descartados.',
  ja_combinado: 'Nada para combinar.', sem_efeito: 'Sem efeito no protótipo.', sem_necessidade: 'Não há o que recuperar agora.', morto: 'Indisponível agora.', pilha_inexistente: 'Pilha inexistente.',
};
function reasonText(reason, db) {
  const m = /^atributo_insuficiente:(.+)$/.exec(String(reason));
  if (m) return `${ATTR_NAME[m[1]] || m[1]} insuficiente.`;
  void db;
  return REASON_TEXT[reason] || `Não foi possível (${reason}).`;
}

// Lista de requisitos com situação: [{ text, ok }]. char = { level, attributes, deityReputation?, factionReputation? }.
function requirementsOf(db, char, def) {
  const req = (def && def.requirements) || {}, out = [];
  if (req.level) out.push({ text: `Nível ${req.level}`, ok: (char.level || 1) >= req.level });
  for (const [a, v] of Object.entries(req.attributes || {}).sort(([x], [y]) => (x < y ? -1 : 1))) out.push({ text: `${ATTR_NAME[a] || a} ${v}`, ok: ((char.attributes || {})[a] || 0) >= v });
  const rep = req.reputation;
  if (rep && rep.deity_id) out.push({ text: `Reputação divina: ${rep.state}`, ok: (char.deityReputation || {})[rep.deity_id] === rep.state });
  if (rep && rep.faction_id) out.push({ text: `Reputação de facção: ${rep.state}`, ok: (char.factionReputation || {})[rep.faction_id] === rep.state });
  return out;
}

function equipItem(state, db, char, itemId) {
  const def = lookup(db, itemId);
  if (!def) return fail('item_inexistente');
  if (!isEquippable(def)) return fail('sem_slot');
  if (Inv.getItemCount(state.inv, itemId) < 1) return fail('nao_tem_item');
  const chk = Eq.canEquip(db, char, itemId);
  if (!chk.ok) return fail(chk.reason);
  const w = work(state), slot = def.slot, prev = w.equipment[slot];
  if (!Inv.removeItem(w.inv, itemId, 1).ok) return fail('nao_tem_item');
  if (prev) { const a = Inv.addItem(w.inv, prev, 1, db); if (!a.ok) return fail(a.reason); }
  w.equipment[slot] = itemId;
  commit(state, w);
  return { ok: true, slot, replaced: prev || null };
}

function unequipSlot(state, db, slot) {
  const id = (state.equipment || {})[slot];
  if (!id) return fail('slot_vazio');
  const w = work(state), a = Inv.addItem(w.inv, id, 1, db);
  if (!a.ok) return fail(a.reason);
  delete w.equipment[slot];
  commit(state, w);
  return { ok: true, itemId: id, slot };
}

// Carga de save: só mantém slot -> id existente cujo `slot` no dado seja o mesmo (saves antigos não têm equipamento).
function sanitizeEquipment(db, eq) {
  const out = {};
  for (const [slot, id] of Object.entries(eq || {})) { const d = lookup(db, id); if (d && d.slot === slot) out[slot] = id; }
  return out;
}

// ---------- usar ----------
// vitals = { hp, maxHp, mana, maxMana, stamina, maxStamina } (alterado no sucesso). Consome 1 unidade da pilha `index` (ou da última pilha do item).
function useItem(state, db, itemId, vitals, index) {
  const def = lookup(db, itemId);
  if (!def) return fail('item_inexistente');
  if (Inv.getItemCount(state.inv, itemId) < 1) return fail('nao_tem_item');
  const e = def.effect;
  if (!usableFx(e)) return fail('sem_efeito');
  const sv = Surv.createSurvival({ maxHp: vitals.maxHp, maxMana: vitals.maxMana });
  sv.hp = vitals.hp; sv.mana = vitals.mana; sv.hunger = 40; sv.thirst = 40;
  const r = db.maps.items.has(itemId) ? Surv.consumeFoodOrPotion(sv, itemId, db) : { ok: false, reason: 'sem_efeito' };
  const applied = r.ok ? { ...r.applied } : {};
  let stamina = 0;
  if (e.restore_stamina && Number.isFinite(vitals.stamina)) { stamina = Math.max(0, Math.min(vitals.maxStamina - vitals.stamina, e.restore_stamina)); applied.stamina = stamina; }
  const regen = sv.buffs && sv.buffs[0] ? { rate: sv.buffs[0].hpRegenPerSec, left: sv.buffs[0].remaining } : null;
  const useful = (applied.hp || 0) > 0 || (applied.mana || 0) > 0 || stamina > 0 || !!regen;
  if (!useful) return fail(e.restore_hp || e.restore_mana || e.restore_stamina ? 'sem_necessidade' : 'sem_efeito');
  const w = work(state);
  const i = Number.isInteger(index) && w.inv.slots[index] && w.inv.slots[index].itemId === itemId ? index : -1;
  if (i >= 0) { w.inv.slots[i].qty -= 1; if (w.inv.slots[i].qty <= 0) w.inv.slots.splice(i, 1); } else if (!Inv.removeItem(w.inv, itemId, 1).ok) return fail('nao_tem_item');
  commit(state, w);
  vitals.hp = sv.hp; vitals.mana = sv.mana; if (stamina) vitals.stamina += stamina;
  return { ok: true, applied: { hp: applied.hp || 0, mana: applied.mana || 0, stamina }, regen };
}

// ---------- separar / combinar / ordenar / descartar ----------
function splitStack(state, db, index, qty) {
  const s = state.inv.slots[index];
  if (!s) return fail('pilha_inexistente');
  if (maxStackOfDef(lookup(db, s.itemId)) < 2) return fail('nao_empilhavel');
  if (!Number.isInteger(qty) || qty < 1 || qty >= s.qty) return fail('quantidade_invalida');
  if (state.inv.slots.length >= state.inv.maxSlots) return fail('sem_espaco');
  s.qty -= qty;
  state.inv.slots.splice(index + 1, 0, { itemId: s.itemId, qty });
  return { ok: true, index: index + 1 };
}

// Junta todas as pilhas de um item em pilhas cheias (a primeira posição é mantida). { ok:false, reason:'ja_combinado' } se nada muda.
function mergeStacks(state, db, itemId) {
  const idx = []; state.inv.slots.forEach((s, i) => { if (s.itemId === itemId) idx.push(i); });
  if (idx.length < 2) return fail('ja_combinado');
  const max = maxStackOfDef(lookup(db, itemId));
  if (max < 2) return fail('nao_empilhavel');
  const total = idx.reduce((n, i) => n + state.inv.slots[i].qty, 0), packs = Math.ceil(total / max);
  if (packs >= idx.length && idx.slice(0, -1).every((i) => state.inv.slots[i].qty === max)) return fail('ja_combinado');
  let rest = total;
  idx.forEach((i, k) => { if (k < packs) { const n = Math.min(max, rest); state.inv.slots[i].qty = n; rest -= n; } else state.inv.slots[i].qty = 0; });
  for (let i = state.inv.slots.length - 1; i >= 0; i--) if (state.inv.slots[i].qty === 0) state.inv.slots.splice(i, 1);
  return { ok: true, before: idx.length, after: packs };
}
function mergeAll(state, db) {
  const ids = [...new Set(state.inv.slots.map((s) => s.itemId))]; let merged = 0;
  for (const id of ids) { const r = mergeStacks(state, db, id); if (r.ok) merged += r.before - r.after; }
  return { ok: merged > 0, reason: merged > 0 ? undefined : 'ja_combinado', merged };
}

const nameOf = (db, id) => { const d = lookup(db, id); return (d && d.name) || id; };
const SORTS = {
  name: (db) => (a, b) => nameOf(db, a.itemId).localeCompare(nameOf(db, b.itemId), 'pt'),
  rarity: (db) => (a, b) => rarityRank((lookup(db, b.itemId) || {}).rarity) - rarityRank((lookup(db, a.itemId) || {}).rarity),
  qty: () => (a, b) => b.qty - a.qty,
  category: (db) => (a, b) => CATEGORIES.findIndex((c) => c.id === categoryOf(lookup(db, a.itemId))) - CATEGORIES.findIndex((c) => c.id === categoryOf(lookup(db, b.itemId))),
};
function sortInventory(state, db, mode) {
  const mk = SORTS[mode]; if (!mk) return fail('modo_invalido');
  const cmp = mk(db), by = SORTS.name(db);
  const arr = state.inv.slots.map((s, i) => ({ s, i }));
  arr.sort((x, y) => cmp(x.s, y.s) || by(x.s, y.s) || x.i - y.i);
  state.inv.slots.splice(0, state.inv.slots.length, ...arr.map((x) => x.s));
  return { ok: true };
}

function discardSlot(state, db, index, qty) {
  const s = state.inv.slots[index];
  if (!s) return fail('pilha_inexistente');
  if (categoryOf(lookup(db, s.itemId)) === 'missao') return fail('item_de_missao');
  if (!Number.isInteger(qty) || qty < 1 || qty > s.qty) return fail('quantidade_invalida');
  const itemId = s.itemId;
  s.qty -= qty; if (s.qty === 0) state.inv.slots.splice(index, 1);
  return { ok: true, itemId, qty };
}

// ---------- estatísticas e comparação ----------
// char = { stats (base), level, attributes, equipment }. Totais de combate = Eq.combatStats (base + equipamentos).
function totalStats(db, char, equipment) {
  const cs = Eq.combatStats(db, { ...char, equipment: equipment || char.equipment || {} });
  const res = {}; for (const [k, v] of Object.entries(cs.resistances)) res[k] = Math.round(v * 1000) / 1000;
  return {
    attack: cs.attack, defense: cs.defense, magic: cs.magic, speed: Math.round(cs.speed * cs.speedMultiplier * 10) / 10,
    manaCostReduction: Math.round(cs.manaCostReduction * 1000) / 1000, resistances: res,
  };
}
const STAT_ROWS = [['attack', 'Ataque'], ['defense', 'Defesa'], ['magic', 'Magia'], ['speed', 'Velocidade'], ['manaCostReduction', 'Redução de mana', true]];

// Diferença de equipar `itemId` em vez do que está no slot. Retorna { slot, current (id|null), rows:[{ key,label,cur,next,delta,pct }] }; só linhas com diferença.
function compareEquip(db, char, itemId, elemName) {
  const def = lookup(db, itemId);
  if (!isEquippable(def)) return null;
  const eq = char.equipment || {}, cur = eq[def.slot] || null;
  if (cur === itemId) return { slot: def.slot, current: cur, same: true, rows: [] };
  const a = totalStats(db, char, eq), b = totalStats(db, char, { ...eq, [def.slot]: itemId }), rows = [];
  const push = (key, label, x, y, pct) => { const d = Math.round((y - x) * 1000) / 1000; if (d !== 0) rows.push({ key, label, cur: x, next: y, delta: d, pct: !!pct }); };
  for (const [k, label, pct] of STAT_ROWS) push(k, label, a[k], b[k], pct);
  for (const e of new Set([...Object.keys(a.resistances), ...Object.keys(b.resistances)])) push('res:' + e, 'Resistência ' + (elemName ? elemName(e) : e), a.resistances[e] || 0, b.resistances[e] || 0, true);
  return { slot: def.slot, current: cur, same: false, rows };
}

// Linhas de texto do item (atributos e efeitos) para tooltip/detalhes. elemName: id de elemento -> nome.
function statLines(def, elemName) {
  const out = [], s = (def && def.stats) || {}, en = elemName || ((x) => x), pc = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
  if (s.attack) out.push(`Ataque +${s.attack}`);
  if (s.defense) out.push(`Defesa +${s.defense}`);
  if (s.magic) out.push(`Magia +${s.magic}`);
  if (s.speed) out.push(`Velocidade ${s.speed > 0 ? '+' : ''}${s.speed}`);
  if (s.speed_percent) out.push(`Velocidade ${pc(s.speed_percent)}`);
  if (s.mana_cost_reduction) out.push(`Custo de mana -${Math.round(s.mana_cost_reduction * 100)}%`);
  for (const a of ['intelligence', 'wisdom', 'spirit']) if (s[a]) out.push(`${ATTR_NAME[a]} +${s[a]}`);
  const sp = (def && def.special) || {};
  if (sp.speed_percent) out.push(`Velocidade ${pc(sp.speed_percent)}`);
  for (const [e, v] of Object.entries({ ...((def && def.resistances) || {}), ...(sp.resistances || {}) })) out.push(`Resistência ${en(e)} ${pc(v)}`);
  for (const [e, v] of Object.entries(sp.damage_bonus || {})) out.push(`Dano ${en(e)} ${pc(v)}`);
  if (sp.bleed_bonus) out.push(`Sangramento +${Math.round(sp.bleed_bonus * 100)}%`);
  if (sp.damage_bonus_vs_corrupted) out.push(`Contra corrompidos ${pc(sp.damage_bonus_vs_corrupted)}`);
  if (sp.range_bonus) out.push(`Alcance ${pc(sp.range_bonus)}`);
  const c = def && def.curse; if (c && c.description) out.push('Maldição: ' + c.description);
  const e = def && def.effect;
  if (e) {
    if (e.restore_hp) out.push(`Restaura ${e.restore_hp} de vida`);
    if (e.restore_mana) out.push(`Restaura ${e.restore_mana} de mana`);
    if (e.restore_stamina) out.push(`Restaura ${e.restore_stamina} de estamina`);
    if (e.hp_regen_per_sec) out.push(`Regenera ${e.hp_regen_per_sec} de vida por segundo (10 min)`);
    if (e.hunger_restore_percent) out.push(`Fome -${Math.round(e.hunger_restore_percent * 100)}% (ainda sem efeito no protótipo)`);
    if (e.thirst_restore_percent) out.push(`Sede -${Math.round(e.thirst_restore_percent * 100)}% (ainda sem efeito no protótipo)`);
  }
  return out;
}

// Entradas de uma aba: equipados primeiro (kind 'eq'), depois as pilhas da bolsa (kind 'bag', com índice real em inv.slots).
function entriesFor(state, db, categoryId) {
  const out = [];
  for (const [slot, id] of Object.entries(state.equipment || {})) { const def = lookup(db, id); if (categoryOf(def) === categoryId) out.push({ kind: 'eq', slot, itemId: id, qty: 1, def }); }
  state.inv.slots.forEach((s, index) => { const def = lookup(db, s.itemId); if (categoryOf(def) === categoryId) out.push({ kind: 'bag', index, itemId: s.itemId, qty: s.qty, def }); });
  return out;
}
function categoryCounts(state, db) {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
  for (const [, id] of Object.entries(state.equipment || {})) out[categoryOf(lookup(db, id))]++;
  for (const s of state.inv.slots) out[categoryOf(lookup(db, s.itemId))]++;
  return out;
}

module.exports = {
  CATEGORIES, SLOTS, ATTR_NAME, STAT_ROWS, categoryOf, iconOf, dropKind, dropLook, DROP_KIND_LIST, isEquippable, usableFx, applyStackDefaults, slotList, slotName, weightOfDef, maxStackOfDef, rarityKey, rarityRank,
  countAll, sameCounts, integrity, reasonText, requirementsOf, equipItem, unequipSlot, sanitizeEquipment, useItem, splitStack, mergeStacks, mergeAll, sortInventory, discardSlot,
  totalStats, compareEquip, statLines, entriesFor, categoryCounts,
};
