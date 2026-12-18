'use strict';
// Persistência independente de plataforma. Adaptador = { getItem(k), setItem(k,v), removeItem(k) } (localStorage, Godot Web via JavaScriptBridge, memória).
// Gravação segura: o save anterior vira cópia (`.bak`) e só é substituído por texto que o próprio carregador aceita.
// Se o save principal estiver corrompido, o carregamento recupera a cópia. Exportar/importar = texto JSON do save.
const Save = require('./save');
const PREFIX = 'aethelgard:save:';
const key = (slot) => `${PREFIX}${slot}`;
const validSlot = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(s);

function memoryAdapter(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, keys: () => [...m.keys()] };
}

function saveGame(adapter, slot, state, db, { gameTime = 0, savedAt } = {}) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const text = Save.serialize(state, { gameTime, ...(savedAt ? { savedAt } : {}) });
  const check = Save.load(text, db, { now: gameTime });
  if (!check.ok) return { ok: false, reason: check.reason };
  const prev = adapter.getItem(key(slot));
  try {
    if (prev && Save.load(prev, db).ok) adapter.setItem(key(slot) + '.bak', prev);
    adapter.setItem(key(slot), text);
  } catch (e) { return { ok: false, reason: 'falha_armazenamento' }; }
  return { ok: true, bytes: text.length };
}

function loadGame(adapter, slot, db, { now = 0 } = {}) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const main = adapter.getItem(key(slot));
  if (main === null || main === undefined) return { ok: false, reason: 'sem_save' };
  const r = Save.load(main, db, { now });
  if (r.ok) return r;
  const bak = adapter.getItem(key(slot) + '.bak');
  if (bak) { const b = Save.load(bak, db, { now }); if (b.ok) return { ...b, recovered: true, warnings: [...b.warnings, `save principal inválido (${r.reason}); usada a cópia`] }; }
  return r;
}

function exportSave(adapter, slot) {
  const t = adapter.getItem(key(slot));
  return t === null || t === undefined ? { ok: false, reason: 'sem_save' } : { ok: true, text: t };
}
// Importa só se o texto for um save válido; não toca no slot se for inválido.
function importSave(adapter, slot, text, db) {
  if (!validSlot(slot)) return { ok: false, reason: 'slot_invalido' };
  const r = Save.load(text, db);
  if (!r.ok) return { ok: false, reason: r.reason };
  const prev = adapter.getItem(key(slot));
  if (prev && Save.load(prev, db).ok) adapter.setItem(key(slot) + '.bak', prev);
  adapter.setItem(key(slot), text);
  return { ok: true, warnings: r.warnings };
}
function deleteSave(adapter, slot) { adapter.removeItem(key(slot)); adapter.removeItem(key(slot) + '.bak'); return { ok: true }; }
function listSlots(adapter) {
  const ks = typeof adapter.keys === 'function' ? adapter.keys() : [];
  return ks.filter((k) => k.startsWith(PREFIX) && !k.endsWith('.bak')).map((k) => k.slice(PREFIX.length)).sort();
}

module.exports = { PREFIX, memoryAdapter, saveGame, loadGame, exportSave, importSave, deleteSave, listSlots };
