'use strict';
// Enciclopédia alimentada pelo próprio banco (data/). Seções: elementos, magias, criaturas, itens, relíquias, facções, divindades.
// Descoberta (PROVISÓRIO): entrada não descoberta mostra só o nome oculto ("???") e nenhum detalhe; `discovered` é uma lista de IDs
// guardada no save (campo `discovered`). Sem lista (null), tudo aparece (modo desenvolvedor/web).
const SECTIONS = ['elements', 'spells', 'monsters', 'items', 'relics', 'factions', 'deities'];
const TITLES = { elements: 'Elementos', spells: 'Magias', monsters: 'Criaturas', items: 'Itens', relics: 'Relíquias', factions: 'Facções', deities: 'Divindades' };

const nm = (db, id) => { for (const t of ['elements', 'items', 'relics', 'monsters', 'factions', 'deities', 'spells']) { const x = db.maps[t] && db.maps[t].get(id); if (x) return x.name; } return id; };
const names = (db, ids) => (ids || []).map((i) => nm(db, i));

function elementEntry(db, e) {
  const m = db.raw.elements.matrix || {};
  const row = m[e.id] || {};
  const strong = Object.keys(row).filter((k) => row[k] > 1), weak = Object.keys(row).filter((k) => row[k] < 1);
  const hitBy = Object.keys(m).filter((a) => (m[a][e.id] || 1) > 1);
  return {
    id: e.id, section: 'elements', name: e.name, color: e.color, summary: e.aura_name,
    details: { eficiente_contra: names(db, strong), ineficiente_contra: names(db, weak), fraco_a: names(db, hitBy),
      reacoes: db.raw.elements.reactions.filter((r) => r.elements.includes(e.id)).map((r) => ({ nome: r.name, com: names(db, r.elements.filter((x) => x !== e.id)) })) },
  };
}
function spellEntry(db, s) {
  const cat = ((db.raw.spells.categories) || []).find((c) => c.id === s.category);
  return { id: s.id, section: 'spells', name: s.name, color: (db.maps.elements.get(s.school) || {}).color, summary: s.description,
    details: { escola: nm(db, s.school), categoria: cat ? cat.name : null, grau: s.grade, custo: s.cost, tipo_custo: s.cost_type, recarga_s: s.cooldown_seconds, poder_base: s.base_power } };
}
function monsterEntry(db, m) {
  const e = m.elements || {};
  return { id: m.id, section: 'monsters', name: m.name, summary: `Nível ${m.level} · ${m.rarity}`,
    details: { regioes: m.regions || [], elementos: names(db, e.primary), fraco_a: names(db, e.weak_to), resiste_a: names(db, e.resistant_to), imune_a: names(db, e.immune_to),
      domavel: !!(m.taming && m.taming.can_tame), drops: (m.drops || []).map((d) => nm(db, d.item_id || d.id || d)) } };
}
function itemEntry(db, it, section) {
  return { id: it.id, section, name: it.name, summary: it.description || it.type, details: { tipo: it.type, raridade: it.rarity, valor_cobre: it.value_copper, slot: it.slot, atributos: it.stats } };
}
function factionEntry(db, f) {
  return { id: f.id, section: 'factions', name: f.name, summary: f.philosophy, details: { lider: f.leader && f.leader.name, beneficios: (f.benefits || []).map((b) => `${b.text} (${b.min_reputation})`) } };
}
function deityEntry(db, d) { return { id: d.id, section: 'deities', name: d.name, summary: `Domínio: ${d.domain}`, details: { dominio: d.domain } }; }

function buildEncyclopedia(db) {
  const entries = [];
  for (const e of db.maps.elements.values()) if (e.color) entries.push(elementEntry(db, e));
  for (const s of db.maps.spells.values()) entries.push(spellEntry(db, s));
  for (const m of db.maps.monsters.values()) entries.push(monsterEntry(db, m));
  for (const i of db.maps.items.values()) entries.push(itemEntry(db, i, 'items'));
  for (const r of db.maps.relics.values()) entries.push(itemEntry(db, r, 'relics'));
  for (const f of db.maps.factions.values()) entries.push(factionEntry(db, f));
  for (const d of db.maps.deities.values()) entries.push(deityEntry(db, d));
  return { sections: SECTIONS.map((id) => ({ id, title: TITLES[id] })), entries };
}

const isKnown = (discovered, id) => discovered === null || discovered === undefined || discovered.includes(id);
// Visão do jogador: entradas não descobertas viram { hidden: true } sem nome nem detalhes.
function view(enc, discovered = null) {
  return enc.entries.map((e) => (isKnown(discovered, e.id) ? e : { id: e.id, section: e.section, name: '???', hidden: true }));
}
const sectionEntries = (enc, section, discovered = null) => view(enc, discovered).filter((e) => e.section === section);
function search(enc, query, discovered = null) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nq = norm(q);
  return enc.entries.filter((e) => isKnown(discovered, e.id) && (norm(e.name).includes(nq) || norm(e.summary).includes(nq)));
}
// Registra descoberta (sem duplicar; ID desconhecido recusado).
function discover(enc, discovered, id) {
  if (!enc.entries.some((e) => e.id === id)) return { ok: false, reason: 'entrada_inexistente' };
  if (discovered.includes(id)) return { ok: true, added: false };
  discovered.push(id); return { ok: true, added: true };
}

module.exports = { SECTIONS, buildEncyclopedia, view, sectionEntries, search, discover };
