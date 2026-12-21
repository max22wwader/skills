'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadData } = require('../src/dataLoader');
const Inv = require('../src/inventory');
const Eq = require('../src/equipment');
const U = require('../src/inventoryUi');

const db = loadData();
U.applyStackDefaults(db);
const mk = () => ({ inv: Inv.createInventory(100, 30), equipment: {} });
const hero = (o = {}) => ({ level: 1, attributes: { strength: 5, vitality: 5, dexterity: 5, agility: 5, intelligence: 5 }, stats: { hp: 100, mana: 50, attack: 14, defense: 6, magic: 14, speed: 12 }, ...o });
const withEq = (st, c) => ({ ...c, equipment: st.equipment });

test('categorias: 11 abas e todo item real cai em uma categoria conhecida', () => {
  assert.strictEqual(U.CATEGORIES.length, 11);
  const ids = new Set(U.CATEGORIES.map((c) => c.id));
  const seen = {};
  for (const d of [...db.maps.items.values(), ...db.maps.relics.values()]) { const c = U.categoryOf(d); assert.ok(ids.has(c) && c !== 'magias', d.id); seen[c] = (seen[c] || 0) + 1; }
  for (const c of ['armas', 'armaduras', 'consumiveis', 'materiais', 'ervas', 'minerios', 'criaturas', 'especiais']) assert.ok(seen[c] > 0, 'categoria vazia: ' + c);
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_IRON_SWORD')), 'armas');
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_POCAO_DE_VIDA_SIMPLES')), 'consumiveis');
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_ERVA_SOLAR')), 'ervas');
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_MINERIO_DE_FERRO')), 'minerios');
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_WOLF_FANG')), 'criaturas');
  assert.strictEqual(U.categoryOf(db.maps.items.get('ITEM_OLHO_DO_KRAKEN')), 'criaturas');
  assert.strictEqual(U.categoryOf(db.maps.relics.get('RELIC_005')), 'especiais');
  assert.strictEqual(U.categoryOf({ id: 'X', type: 'material', quest_item: true }), 'missao');
});

test('ícones: categorias distintas não repetem o mesmo símbolo', () => {
  const ic = new Set(['ITEM_IRON_SWORD', 'ITEM_SACRED_WOOD_BOW', 'ITEM_RUSTY_KNIFE', 'ITEM_DWARF_MITHRIL_BREASTPLATE', 'ITEM_POCAO_DE_VIDA_SIMPLES', 'ITEM_ERVA_SOLAR', 'ITEM_MINERIO_DE_FERRO', 'ITEM_WOLF_FANG', 'ITEM_ENSOPADO_DE_CACA'].map((i) => U.iconOf(db.maps.items.get(i))));
  assert.ok(ic.size >= 8, [...ic].join());
});

test('slots: os de dados ficam suportados, os demais documentados como vazios', () => {
  const l = U.slotList(db), sup = (id) => l.find((s) => s.id === id).supported;
  for (const s of ['main_hand', 'off_hand', 'chest', 'feet', 'back', 'head', 'ring', 'shield']) assert.ok(sup(s), s);
  for (const s of ['shoulders', 'hands', 'legs', 'amulet']) assert.ok(!sup(s), s);
});

test('equipar: tira da bolsa, ocupa o slot e conserva a quantidade; trocar devolve o anterior', () => {
  const st = mk(), c = hero();
  Inv.addItem(st.inv, 'ITEM_RUSTY_KNIFE', 1, db); Inv.addItem(st.inv, 'ITEM_IRON_SWORD', 1, db);
  const before = U.countAll(st);
  let r = U.equipItem(st, db, withEq(st, c), 'ITEM_RUSTY_KNIFE');
  assert.ok(r.ok && r.slot === 'main_hand' && r.replaced === null);
  assert.strictEqual(st.equipment.main_hand, 'ITEM_RUSTY_KNIFE');
  assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_RUSTY_KNIFE'), 0);
  r = U.equipItem(st, db, withEq(st, c), 'ITEM_IRON_SWORD');
  assert.ok(r.ok && r.replaced === 'ITEM_RUSTY_KNIFE');
  assert.strictEqual(st.equipment.main_hand, 'ITEM_IRON_SWORD');
  assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_RUSTY_KNIFE'), 1);
  assert.ok(U.sameCounts(before, U.countAll(st)) && U.integrity(st, db));
  r = U.unequipSlot(st, db, 'main_hand');
  assert.ok(r.ok && !st.equipment.main_hand && Inv.getItemCount(st.inv, 'ITEM_IRON_SWORD') === 1);
  assert.ok(U.sameCounts(before, U.countAll(st)));
  assert.strictEqual(U.unequipSlot(st, db, 'main_hand').reason, 'slot_vazio');
});

test('equipar: requisito de atributo/nível bloqueia sem alterar nada; sem o item também', () => {
  const st = mk(); Inv.addItem(st.inv, 'ITEM_DWARF_MITHRIL_BREASTPLATE', 1, db);
  const snap = JSON.stringify(st);
  let r = U.equipItem(st, db, hero(), 'ITEM_DWARF_MITHRIL_BREASTPLATE');
  assert.ok(!r.ok && /^atributo_insuficiente:/.test(r.reason)); assert.ok(/insuficiente/.test(U.reasonText(r.reason, db)));
  assert.strictEqual(JSON.stringify(st), snap);
  assert.strictEqual(U.equipItem(st, db, hero(), 'ITEM_IRON_SWORD').reason, 'nao_tem_item');
  assert.strictEqual(U.equipItem(st, db, hero(), 'ITEM_RAW_MEAT').reason, 'sem_slot');
  const ok = U.requirementsOf(db, hero({ attributes: { strength: 30, vitality: 25 } }), db.maps.items.get('ITEM_DWARF_MITHRIL_BREASTPLATE'));
  assert.ok(ok.length === 2 && ok.every((x) => x.ok));
  assert.ok(U.requirementsOf(db, hero(), db.maps.items.get('ITEM_DWARF_MITHRIL_BREASTPLATE')).every((x) => !x.ok));
});

test('equipar: desequipar com bolsa sem espaço falha e mantém o item equipado', () => {
  const st = { inv: Inv.createInventory(100, 1), equipment: { main_hand: 'ITEM_IRON_SWORD' } };
  Inv.addItem(st.inv, 'ITEM_WOLF_FANG', 1, db);
  const r = U.unequipSlot(st, db, 'main_hand');
  assert.ok(!r.ok && r.reason === 'sem_espaco'); assert.strictEqual(st.equipment.main_hand, 'ITEM_IRON_SWORD'); assert.strictEqual(st.inv.slots.length, 1);
});

test('equipar muda os números reais de combate (src/equipment) e a comparação mostra a diferença', () => {
  const st = mk(), c = hero();
  Inv.addItem(st.inv, 'ITEM_IRON_SWORD', 1, db);
  const c0 = withEq(st, c), base = U.totalStats(db, c0, st.equipment);
  assert.strictEqual(base.attack, 14);
  const cmp = U.compareEquip(db, c0, 'ITEM_IRON_SWORD');
  assert.strictEqual(cmp.current, null); assert.deepStrictEqual(cmp.rows.map((r) => [r.key, r.delta]), [['attack', 28]]);
  U.equipItem(st, db, c0, 'ITEM_IRON_SWORD');
  assert.strictEqual(U.totalStats(db, c0, st.equipment).attack, 42);
  assert.strictEqual(Eq.combatStats(db, { ...c, equipment: st.equipment }).attack, 42);
  const cmp2 = U.compareEquip(db, c0, 'ITEM_RUSTY_KNIFE');
  assert.strictEqual(cmp2.rows[0].delta, -22); assert.strictEqual(cmp2.current, 'ITEM_IRON_SWORD');
  assert.ok(U.compareEquip(db, c0, 'ITEM_IRON_SWORD').same);
  assert.strictEqual(U.compareEquip(db, c0, 'ITEM_RAW_MEAT'), null);
  const arm = U.compareEquip(db, c0, 'ITEM_QUETZAL_WIND_BOOTS');
  assert.ok(arm.rows.some((r) => r.key === 'defense' && r.delta === 50) && arm.rows.some((r) => r.key === 'speed' && r.delta > 0));
});

test('usar: poção cura, consome 1 e respeita o máximo; sem necessidade não consome; sem efeito não consome', () => {
  const st = mk(); Inv.addItem(st.inv, 'ITEM_POCAO_DE_VIDA_SIMPLES', 3, db);
  assert.strictEqual(st.inv.slots.length, 1, 'poção empilha');
  const v = { hp: 50, maxHp: 400, mana: 10, maxMana: 40, stamina: 50, maxStamina: 100 };
  let r = U.useItem(st, db, 'ITEM_POCAO_DE_VIDA_SIMPLES', v, 0);
  assert.ok(r.ok && r.applied.hp === 120 && v.hp === 170); assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_POCAO_DE_VIDA_SIMPLES'), 2);
  v.hp = 400; r = U.useItem(st, db, 'ITEM_POCAO_DE_VIDA_SIMPLES', v, 0);
  assert.ok(!r.ok && r.reason === 'sem_necessidade'); assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_POCAO_DE_VIDA_SIMPLES'), 2);
  Inv.addItem(st.inv, 'ITEM_ENSOPADO_DE_CACA', 1, db);
  r = U.useItem(st, db, 'ITEM_ENSOPADO_DE_CACA', v);
  assert.ok(r.ok && r.regen && r.regen.rate === 5 && r.regen.left === 600); assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_ENSOPADO_DE_CACA'), 0);
  Inv.addItem(st.inv, 'ITEM_WOLF_FANG', 1, db);
  assert.strictEqual(U.useItem(st, db, 'ITEM_WOLF_FANG', v).reason, 'sem_efeito'); assert.strictEqual(Inv.getItemCount(st.inv, 'ITEM_WOLF_FANG'), 1);
  assert.strictEqual(U.useItem(st, db, 'ITEM_ERVA_SOLAR', v).reason, 'nao_tem_item');
});

test('separar e combinar pilhas conservam a quantidade', () => {
  const st = mk(); Inv.addItem(st.inv, 'ITEM_RAW_MEAT', 10, db);
  const before = U.countAll(st);
  assert.strictEqual(U.splitStack(st, db, 0, 0).reason, 'quantidade_invalida');
  assert.strictEqual(U.splitStack(st, db, 0, 10).reason, 'quantidade_invalida');
  assert.strictEqual(U.splitStack(st, db, 5, 1).reason, 'pilha_inexistente');
  let r = U.splitStack(st, db, 0, 4);
  assert.ok(r.ok && r.index === 1); assert.deepStrictEqual(st.inv.slots.map((s) => s.qty), [6, 4]);
  assert.ok(U.sameCounts(before, U.countAll(st)));
  assert.strictEqual(U.mergeStacks(st, db, 'ITEM_RAW_MEAT').after, 1); assert.deepStrictEqual(st.inv.slots.map((s) => s.qty), [10]);
  assert.strictEqual(U.mergeStacks(st, db, 'ITEM_RAW_MEAT').reason, 'ja_combinado');
  assert.ok(U.sameCounts(before, U.countAll(st)) && U.integrity(st, db));
  Inv.addItem(st.inv, 'ITEM_RUSTY_KNIFE', 1, db);
  assert.strictEqual(U.splitStack(st, db, 1, 1).reason, 'nao_empilhavel');
  const full = { inv: Inv.createInventory(100, 2), equipment: {} }; Inv.addItem(full.inv, 'ITEM_RAW_MEAT', 5, db); Inv.addItem(full.inv, 'ITEM_RUSTY_KNIFE', 1, db);
  assert.strictEqual(U.splitStack(full, db, 0, 2).reason, 'sem_espaco'); assert.strictEqual(full.inv.slots[0].qty, 5);
});

test('combinar tudo e pilhas acima do máximo respeitam o limite', () => {
  const st = mk(); const max = Inv.DEFAULT_MAX_STACK;
  st.inv.slots.push({ itemId: 'ITEM_RAW_MEAT', qty: 90 }, { itemId: 'ITEM_WOLF_FANG', qty: 3 }, { itemId: 'ITEM_RAW_MEAT', qty: 20 }, { itemId: 'ITEM_WOLF_FANG', qty: 4 });
  const before = U.countAll(st);
  const r = U.mergeAll(st, db);
  assert.ok(r.ok); assert.ok(U.sameCounts(before, U.countAll(st)) && U.integrity(st, db));
  assert.deepStrictEqual(st.inv.slots.filter((s) => s.itemId === 'ITEM_RAW_MEAT').map((s) => s.qty), [max, 110 - max]);
  assert.strictEqual(st.inv.slots.filter((s) => s.itemId === 'ITEM_WOLF_FANG').length, 1);
  assert.strictEqual(U.mergeAll(st, db).ok, false);
});

test('ordenar por nome, raridade e quantidade não perde nem duplica itens', () => {
  const st = mk();
  for (const [id, q] of [['ITEM_WOLF_FANG', 3], ['ITEM_OLHO_DO_KRAKEN', 1], ['ITEM_RAW_MEAT', 9], ['ITEM_ERVA_SOLAR', 2], ['ITEM_CORACAO_DE_ESMERALDA_VIVA', 1]]) Inv.addItem(st.inv, id, q, db);
  const before = U.countAll(st);
  for (const m of ['name', 'rarity', 'qty', 'category']) { assert.ok(U.sortInventory(st, db, m).ok); assert.ok(U.sameCounts(before, U.countAll(st)) && st.inv.slots.length === 5, m); }
  U.sortInventory(st, db, 'rarity'); assert.strictEqual(st.inv.slots[0].itemId, 'ITEM_CORACAO_DE_ESMERALDA_VIVA');
  U.sortInventory(st, db, 'qty'); assert.strictEqual(st.inv.slots[0].itemId, 'ITEM_RAW_MEAT');
  U.sortInventory(st, db, 'name'); const names = st.inv.slots.map((s) => db.maps.items.get(s.itemId).name); assert.deepStrictEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'pt')));
  assert.strictEqual(U.sortInventory(st, db, 'x').ok, false);
});

test('descartar remove só o pedido; item de missão é protegido', () => {
  const st = mk(); Inv.addItem(st.inv, 'ITEM_RAW_MEAT', 5, db);
  assert.strictEqual(U.discardSlot(st, db, 0, 9).reason, 'quantidade_invalida');
  let r = U.discardSlot(st, db, 0, 2); assert.ok(r.ok && r.qty === 2 && st.inv.slots[0].qty === 3);
  r = U.discardSlot(st, db, 0, 3); assert.ok(r.ok && st.inv.slots.length === 0);
  assert.strictEqual(U.discardSlot(st, db, 0, 1).reason, 'pilha_inexistente');
  const q = { inv: Inv.createInventory(100, 5), equipment: {} }; q.inv.slots.push({ itemId: 'ITEM_RAW_MEAT', qty: 1 });
  const orig = db.maps.items.get('ITEM_RAW_MEAT'); orig.quest_item = true;
  try { assert.strictEqual(U.discardSlot(q, db, 0, 1).reason, 'item_de_missao'); } finally { delete orig.quest_item; }
});

test('conservação: sequência aleatória de operações nunca perde nem cria itens', () => {
  const st = mk(), c = hero({ level: 30, attributes: { strength: 40, vitality: 40, dexterity: 40, agility: 40, intelligence: 40 } });
  let seed = 12345; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const pool = ['ITEM_RAW_MEAT', 'ITEM_WOLF_FANG', 'ITEM_RUSTY_KNIFE', 'ITEM_IRON_SWORD', 'ITEM_POCAO_DE_VIDA_SIMPLES', 'ITEM_QUETZAL_WIND_BOOTS', 'ITEM_BOITATA_CLOAK'];
  for (const id of pool) Inv.addItem(st.inv, id, 1 + rnd(4) * (db.maps.items.get(id).stackable ? 1 : 0), db);
  const total = U.countAll(st), v = { hp: 1, maxHp: 1e9, mana: 1, maxMana: 1e9, stamina: 1, maxStamina: 100 };
  let consumed = 0, discarded = 0;
  for (let i = 0; i < 400; i++) {
    const n = st.inv.slots.length, k = rnd(8), ix = n ? rnd(n) : 0, s = st.inv.slots[ix];
    if (k === 0 && s) U.equipItem(st, db, withEq(st, c), s.itemId);
    else if (k === 1) { const sl = Object.keys(st.equipment); if (sl.length) U.unequipSlot(st, db, sl[rnd(sl.length)]); }
    else if (k === 2 && s) U.splitStack(st, db, ix, 1 + rnd(3));
    else if (k === 3) U.mergeAll(st, db);
    else if (k === 4) U.sortInventory(st, db, ['name', 'rarity', 'qty', 'category'][rnd(4)]);
    else if (k === 5 && s) { const r = U.discardSlot(st, db, ix, 1); if (r.ok) { discarded++; total[r.itemId]--; } }
    else if (k === 6 && s) { const r = U.useItem(st, db, s.itemId, v, ix); if (r.ok) { consumed++; total[s.itemId]--; } }
    assert.ok(U.sameCounts(Object.fromEntries(Object.entries(total).filter(([, x]) => x > 0)), Object.fromEntries(Object.entries(U.countAll(st)).filter(([, x]) => x > 0))), 'passo ' + i + ' op ' + k);
    assert.ok(U.integrity(st, db), 'integridade ' + i);
  }
  assert.ok(consumed + discarded >= 0);
});

test('save antigo (sem equipamento) e save com equipamento inválido são tratados', () => {
  assert.deepStrictEqual(U.sanitizeEquipment(db, undefined), {});
  assert.deepStrictEqual(U.sanitizeEquipment(db, { main_hand: 'ITEM_IRON_SWORD', head: 'ITEM_IRON_SWORD', back: 'NADA' }), { main_hand: 'ITEM_IRON_SWORD' });
});

test('linhas de texto e entradas por aba incluem equipados e pilhas', () => {
  const st = { inv: Inv.createInventory(100, 30), equipment: { main_hand: 'ITEM_IRON_SWORD' } };
  Inv.addItem(st.inv, 'ITEM_RUSTY_KNIFE', 1, db); Inv.addItem(st.inv, 'ITEM_RAW_MEAT', 2, db);
  const arm = U.entriesFor(st, db, 'armas'); assert.deepStrictEqual(arm.map((e) => e.kind + ':' + e.itemId), ['eq:ITEM_IRON_SWORD', 'bag:ITEM_RUSTY_KNIFE']);
  const cnt = U.categoryCounts(st, db); assert.strictEqual(cnt.armas, 2); assert.strictEqual(cnt.criaturas, 1);
  assert.ok(U.statLines(db.maps.items.get('ITEM_IRON_SWORD')).includes('Ataque +28'));
  assert.ok(U.statLines(db.maps.items.get('ITEM_POCAO_DE_VIDA_SIMPLES')).some((l) => /120/.test(l)));
});

test('drops: forma e cor por item (rodada 16)', () => {
  const k = (id) => U.dropKind(db.maps.items.get(id));
  assert.strictEqual(k('ITEM_WOLF_FANG'), 'fang');
  assert.strictEqual(k('ITEM_GARRAS_DE_RAIZ'), 'fang', 'garra vem antes de raiz');
  assert.strictEqual(k('ITEM_PELE_VERMELHA_ESPESSA'), 'hide');
  assert.strictEqual(k('ITEM_RAW_MEAT'), 'meat');
  assert.strictEqual(k('ITEM_CORACAO_DE_MITHRIL_FUNDIDO'), 'heart', 'coração vem antes de mithril');
  assert.strictEqual(k('ITEM_PEDRA_DE_RUNAS'), 'rune', 'runa vem antes de pedra');
  assert.strictEqual(k('ITEM_MINERIO_DE_FERRO'), 'ore');
  assert.strictEqual(k('ITEM_POCAO_DE_VIDA_SIMPLES'), 'flask');
  assert.strictEqual(k('ITEM_IRON_SWORD'), 'sword', 'arma tem modelo pela classe');
  assert.strictEqual(k('ITEM_RUSTY_KNIFE'), 'dagger');
  assert.strictEqual(k('ITEM_CAJADO_DE_MADEIRA_SIMPLES'), 'staff');
  assert.strictEqual(U.dropLook(db.maps.items.get('ITEM_PELE_VERMELHA_ESPESSA')).color, '#b8432f');
  assert.strictEqual(U.dropLook(db.maps.items.get('ITEM_IRON_SWORD')).color, '#ffffff', 'arma usa as cores do modelo');
  // todo item que cai de monstro ou animal tem forma própria (não a gema genérica)
  const ids = new Set();
  for (const m of db.raw.monsters.monsters) for (const d of m.drops || []) ids.add(d.item_id);
  for (const f of db.raw.fauna.fauna || []) for (const d of f.drops || []) ids.add(d.item_id);
  const gen = [...ids].filter((id) => db.maps.items.has(id) && U.dropKind(db.maps.items.get(id)) === 'gem');
  assert.deepStrictEqual(gen, [], 'sem forma: ' + gen.join(','));
  for (const id of ids) if (db.maps.items.has(id)) assert.ok(U.DROP_KIND_LIST.includes(U.dropKind(db.maps.items.get(id))), id);
});

test('equipar outra arma devolve o cajado para a bolsa', () => {
  const state = { inv: Inv.createInventory ? Inv.createInventory() : { maxWeight: 200, maxSlots: 40, slots: [] }, equipment: { main_hand: 'ITEM_CAJADO_DE_MADEIRA_SIMPLES' } };
  Inv.addItem(state.inv, 'ITEM_RUSTY_KNIFE', 1, db);
  const r = U.equipItem(state, db, { level: 1, attributes: {}, stats: {}, equipment: state.equipment }, 'ITEM_RUSTY_KNIFE');
  assert.ok(r.ok, r.reason);
  assert.strictEqual(r.replaced, 'ITEM_CAJADO_DE_MADEIRA_SIMPLES');
  assert.strictEqual(state.equipment.main_hand, 'ITEM_RUSTY_KNIFE');
  assert.strictEqual(Inv.getItemCount(state.inv, 'ITEM_CAJADO_DE_MADEIRA_SIMPLES'), 1, 'cajado volta para a bolsa');
});
