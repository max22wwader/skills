'use strict';
// Diário de missões (sem DOM): classificação em abas, progresso automático por eventos do jogo, rastreio e serialização.
// Reutiliza src/quests.js (estados, objetivos, escolhas, desbloqueio de dependentes); aqui só há o que o diário acrescenta.
// O estado do diário fica em `questLog.journal` = { tracked: [ids], progress: { [questId]: { [objIdx]: { [targetId]: n } } }, rewarded: [ids] }.
//
// OS OBJETIVOS DE data/quests.json SÃO TEXTO LIVRE. Cada um vira uma "especificação" (provisório, regras abaixo, por texto + dados do banco):
//   gather  : verbo coletar/colher/recuperar/reunir + itens que existem em data/items.json ("10x Madeira Temperada e 8x Pedra" = 2 alvos; todos precisam existir, senão é manual).
//             Evento: item coletado do chão (tecla E). Conta só o coletado depois de aceitar a missão.
//   hunt    : verbo derrotar/enfrentar/expulsar/espantar/matar/abater + nome de monstro de data/monsters.json contido no texto. Evento: monstro derrotado.
//   npc     : verbo falar/conversar/dialogar/visitar/procurar + NPC de data/npcs.json (nome completo ou primeiro nome). Evento: abrir o diálogo com ele.
//   explore : verbo de deslocamento (chegar, subir, entrar, encontrar, cruzar, mergulhar, seguir, visitar...) + estrutura de data/structures.json (nome completo ou >= 60% das palavras).
//             Evento: estrutura descoberta (no mapa). Estruturas já conhecidas contam ao aceitar a missão.
//   region  : verbo investigar/explorar/chegar/descobrir/alcançar + região de data/factions.json (regions). Evento: região visitada.
//   manual  : o resto (construir, beber, escolher, proteger, sobreviver...): o jogo ainda não tem evento para isso; o jogador confirma no diário (provisório).
// ABAS (Concluídas só tem missões concluídas; as demais, só as não concluídas): missão principal -> Principais; secundária -> pela espécie DOMINANTE de objetivos
// automáticos (hunt -> Caçadas, gather -> Coleta, explore/region/npc -> Exploração); sem dominante claro (empate ou só manuais) -> Secundárias.
// Recompensas: data/quests.json (rewards.copper, rewards.items; rewards.xp se existir — hoje nenhuma missão tem XP nos dados). Entregues UMA vez (`rewarded`).
// Marcador de local: objetivo atual em estrutura/NPC com coordenadas reais, senão NPC que dá a missão (disponível), senão primeira estrutura da missão; senão nenhum.
const Q = require('./quests');

const TABS = [
  { id: 'main', name: 'Principais' }, { id: 'side', name: 'Secundárias' }, { id: 'explore', name: 'Exploração' },
  { id: 'hunt', name: 'Caçadas' }, { id: 'gather', name: 'Coleta' }, { id: 'done', name: 'Concluídas' },
];
const MAX_TRACKED = 3;
const STATE_NAME = { locked: 'Bloqueada', available: 'Disponível', active: 'Ativa', completed: 'Concluída' };

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/-/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sing = (s) => norm(s).split(' ').map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)).join(' ');
const V_GATHER = /^(coletar|colher|recuperar|reunir)\b/, V_HUNT = /^(derrotar|enfrentar|expulsar|espantar|matar|abater)\b/, V_NPC = /^(falar|conversar|dialogar|visitar|procurar)\b/;
const V_PLACE = /^(chegar|subir|entrar|encontrar|mergulhar|cruzar|seguir|visitar|descer|alcancar|explorar|investigar|ir)\b/, V_REGION = /^(investigar|explorar|chegar|descobrir|alcancar)\b/;
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'a', 'o', 'e', 'em', 'no', 'na']);

const mapOf = (x) => (x instanceof Map ? x : new Map(Object.entries(x || {})));

// catálogo: especificações por missão (calculadas uma vez a partir dos dados)
function createCatalog(db, regions) {
  const items = mapOf(db.maps.items), mons = mapOf(db.maps.monsters), npcs = mapOf(db.maps.npcs), structs = mapOf(db.maps.structures), regs = mapOf(regions || db.maps.regions);
  const itemBy = new Map([...items.values()].map((d) => [sing(d.name), d]));
  const cat = { specs: {}, items, mons, npcs, structs, regs, quests: db.maps.quests };
  for (const q of db.maps.quests.values()) {
    const list = q.objectives && q.objectives.length ? q.objectives : ['Concluir a missão'];
    cat.specs[q.id] = list.map((text) => parseObjective(text, { itemBy, mons, npcs, structs, regs }));
  }
  return cat;
}

function parseObjective(text, k) {
  const n = norm(text.replace(/\([^)]*\)/g, ' '));
  const manual = { kind: 'manual', targets: [], text };
  if (V_GATHER.test(n)) {
    const rest = n.replace(V_GATHER, '').trim(), parts = rest.split(/\s+e\s+|,\s*/).map((p) => p.trim()).filter(Boolean), targets = [];
    for (const p of parts) {
      const m = /^(?:(\d+)\s*x?\s+)?(.+)$/.exec(p), qty = m && m[1] ? Number(m[1]) : 1, d = m && k.itemBy.get(sing(m[2]));
      if (!d) return manual;
      targets.push({ id: d.id, name: d.name, need: qty });
    }
    return targets.length ? { kind: 'gather', targets, text } : manual;
  }
  const ns = ' ' + sing(n) + ' ';
  if (V_HUNT.test(n)) {
    const targets = [];
    for (const m of k.mons.values()) { const nm = sing(String(m.name).split(',')[0]); if (nm && ns.includes(' ' + nm + ' ')) targets.push({ id: m.id, name: m.name, need: 1 }); }
    return targets.length ? { kind: 'hunt', targets, text } : manual;
  }
  if (V_NPC.test(n)) {
    for (const d of k.npcs.values()) {
      const full = sing(d.name), first = sing(String(d.name).split(/[ ,]/)[0]);
      if (ns.includes(' ' + full + ' ') || (first.length >= 4 && ns.includes(' ' + first + ' '))) return { kind: 'npc', targets: [{ id: d.id, name: d.name, need: 1 }], text };
    }
  }
  if (V_PLACE.test(n)) {
    let best = null, bs = 0;
    for (const s of k.structs.values()) {
      const nm = sing(s.name), toks = nm.split(' ').filter((w) => w.length > 3 && !STOP.has(w));
      const sc = ns.includes(' ' + nm + ' ') ? 1 : (toks.length >= 2 ? toks.filter((w) => ns.includes(' ' + w + ' ')).length / toks.length : 0);
      if (sc >= 0.6 && sc > bs) { best = s; bs = sc; }
    }
    if (best) return { kind: 'explore', targets: [{ id: best.id, name: best.name, need: 1 }], text };
  }
  if (V_REGION.test(n)) for (const r of k.regs.values()) if (ns.includes(' ' + sing(r.name) + ' ')) return { kind: 'region', targets: [{ id: r.id, name: r.name, need: 1 }], text };
  return manual;
}

// ---- estado ----
function ensure(log) {
  const j = log.journal && typeof log.journal === 'object' ? log.journal : (log.journal = {});
  if (!Array.isArray(j.tracked)) j.tracked = [];
  if (!j.progress || typeof j.progress !== 'object') j.progress = {};
  if (!Array.isArray(j.rewarded)) j.rewarded = [];
  return j;
}
// saneia um diário vindo do save (ids desconhecidos, tipos errados, rastreio fora do limite); compatível com saves sem `journal`
function restore(log, cat) {
  const raw = log.journal && typeof log.journal === 'object' ? log.journal : {};
  const j = { tracked: [], progress: {}, rewarded: [] };
  for (const id of Array.isArray(raw.rewarded) ? raw.rewarded : []) if (cat.quests.has(id) && !j.rewarded.includes(id)) j.rewarded.push(id);
  for (const [id, objs] of Object.entries(raw.progress && typeof raw.progress === 'object' ? raw.progress : {})) {
    if (!cat.quests.has(id) || !objs || typeof objs !== 'object') continue;
    const o = {};
    for (const [i, t] of Object.entries(objs)) {
      const spec = cat.specs[id][Number(i)]; if (!spec || !t || typeof t !== 'object') continue;
      const c = {}; for (const tg of spec.targets) if (Number.isFinite(t[tg.id]) && t[tg.id] > 0) c[tg.id] = Math.min(Math.floor(t[tg.id]), tg.need);
      if (Object.keys(c).length) o[i] = c;
    }
    if (Object.keys(o).length) j.progress[id] = o;
  }
  for (const id of Array.isArray(raw.tracked) ? raw.tracked : []) if (log.status[id] === 'active' && !j.tracked.includes(id) && j.tracked.length < MAX_TRACKED) j.tracked.push(id);
  log.journal = j;
  return j;
}
const serialize = (log) => JSON.parse(JSON.stringify(ensure(log)));

// ---- consulta ----
const specsOf = (cat, qid) => cat.specs[qid] || [];
const countOf = (log, qid, i, tid) => { const o = ensure(log).progress[qid]; return o && o[i] && o[i][tid] ? o[i][tid] : 0; };
function objectiveProgress(log, cat, qid, i) {
  const spec = specsOf(cat, qid)[i], objs = log.objectives[qid] || [];
  if (!spec) return { have: 0, need: 1, done: false, kind: 'manual' };
  const need = spec.targets.reduce((a, t) => a + t.need, 0) || 1, done = log.status[qid] === 'completed' || !!objs[i];
  const have = done ? need : spec.targets.reduce((a, t) => a + Math.min(t.need, countOf(log, qid, i, t.id)), 0);
  return { have, need, done, kind: spec.kind };
}
function currentObjective(log, cat, qid) {
  const specs = specsOf(cat, qid);
  for (let i = 0; i < specs.length; i++) { const p = objectiveProgress(log, cat, qid, i); if (!p.done) return { index: i, text: specs[i].text, ...p }; }
  return null;
}
function tabOf(log, cat, qid) {
  const q = cat.quests.get(qid);
  if (log.status[qid] === 'completed') return 'done';
  if (q.type === 'main') return 'main';
  const c = { hunt: 0, gather: 0, explore: 0 };
  for (const s of specsOf(cat, qid)) { if (s.kind === 'hunt') c.hunt++; else if (s.kind === 'gather') c.gather++; else if (s.kind !== 'manual') c.explore++; }
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]);
  return top[0][1] > 0 && top[0][1] > top[1][1] ? top[0][0] : 'side';
}
const questsInTab = (log, cat, tab) => [...cat.quests.values()].filter((q) => tabOf(log, cat, q.id) === tab);
const tabCounts = (log, cat) => { const c = {}; for (const t of TABS) c[t.id] = 0; for (const q of cat.quests.values()) c[tabOf(log, cat, q.id)]++; return c; };
function rewardList(q) {
  const r = q.rewards || {}, out = [];
  if (r.xp) out.push({ kind: 'xp', amount: r.xp });
  if (r.copper) out.push({ kind: 'copper', amount: r.copper });
  for (const it of r.items || []) out.push({ kind: 'item', id: it.item_id, qty: it.qty || 1 });
  if (r.unlock) out.push({ kind: 'unlock', text: r.unlock });
  if (r.mana_cost_reduction) out.push({ kind: 'mana_cost_reduction', value: r.mana_cost_reduction });
  return out;
}

// marcador no mapa: resolve = { structPos(id) -> {x,z}|null, npcPos(id) -> {x,z}|null }; só devolve coordenada real
function markerFor(log, cat, qid, resolve) {
  const q = cat.quests.get(qid), st = log.status[qid]; if (!q || st === 'completed' || st === 'locked') return null;
  const at = (kind, id, label) => { const p = kind === 'struct' ? resolve.structPos(id) : resolve.npcPos(id); return p ? { x: p.x, z: p.z, label, kind, targetId: id } : null; };
  if (st === 'active') {
    const cur = currentObjective(log, cat, qid), s = cur && specsOf(cat, qid)[cur.index];
    if (s && s.kind === 'explore') { const m = at('struct', s.targets[0].id, s.targets[0].name); if (m) return m; }
    if (s && s.kind === 'npc') { const m = at('npc', s.targets[0].id, s.targets[0].name); if (m) return m; }
  }
  if (st === 'available' && q.giver && cat.npcs.has(q.giver)) { const m = at('npc', q.giver, cat.npcs.get(q.giver).name); if (m) return m; }
  for (const sid of q.structures || []) { const m = at('struct', sid, (cat.structs.get(sid) || {}).name || sid); if (m) return m; }
  return null;
}

// ---- rastreio ----
function track(log, qid) {
  const j = ensure(log);
  if (log.status[qid] !== 'active') return { ok: false, reason: 'nao_ativa' };
  if (j.tracked.includes(qid)) return { ok: false, reason: 'ja_rastreada' };
  if (j.tracked.length >= MAX_TRACKED) return { ok: false, reason: 'limite' };
  j.tracked.push(qid); return { ok: true };
}
function untrack(log, qid) { const j = ensure(log), i = j.tracked.indexOf(qid); if (i < 0) return { ok: false, reason: 'nao_rastreada' }; j.tracked.splice(i, 1); return { ok: true }; }
const trackedList = (log) => ensure(log).tracked.filter((id) => log.status[id] === 'active');

// ---- progresso ----
// Recompensa entregue uma única vez: devolve a lista só na primeira chamada para uma missão concluída.
function claimRewards(log, cat, qid) {
  const j = ensure(log);
  if (log.status[qid] !== 'completed' || j.rewarded.includes(qid)) return null;
  j.rewarded.push(qid); untrack(log, qid);
  return rewardList(cat.quests.get(qid));
}
function finishObjective(log, cat, db, rep, qid, i, out) {
  const r = Q.completeObjective(log, qid, i, db, rep);
  if (!r.ok) return;
  out.done.push({ questId: qid, index: i });
  if (r.completed) { const rw = claimRewards(log, cat, qid); out.completed.push({ questId: qid, rewards: rw || [] }); }
}
function newOut() { return { changed: [], done: [], completed: [], unlocked: [] }; }
function withUnlockDiff(log, out, fn) {
  const before = new Set(Object.keys(log.status).filter((id) => log.status[id] === 'available'));
  fn();
  for (const id of Object.keys(log.status)) if (log.status[id] === 'available' && !before.has(id)) out.unlocked.push(id);
  return out;
}
// ev: { type: 'item'|'kill'|'struct'|'region'|'npc', id, qty? }
const KIND_OF = { item: 'gather', kill: 'hunt', struct: 'explore', region: 'region', npc: 'npc' };
function applyEvent(log, cat, db, rep, ev) {
  const out = newOut(), kind = KIND_OF[ev.type], qty = Math.max(1, Math.floor(ev.qty || 1)), j = ensure(log);
  if (!kind) return out;
  return withUnlockDiff(log, out, () => {
    for (const qid of Object.keys(log.status)) {
      if (log.status[qid] !== 'active') continue;
      const specs = specsOf(cat, qid);
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i], t = s.kind === kind && s.targets.find((x) => x.id === ev.id);
        if (!t || (log.objectives[qid] || [])[i] || log.status[qid] !== 'active') continue;
        const o = (j.progress[qid] = j.progress[qid] || {}), c = (o[i] = o[i] || {});
        c[t.id] = Math.min(t.need, (c[t.id] || 0) + qty);
        out.changed.push({ questId: qid, index: i, ...objectiveProgress(log, cat, qid, i) });
        if (s.targets.every((x) => (c[x.id] || 0) >= x.need)) finishObjective(log, cat, db, rep, qid, i, out);
      }
    }
  });
}
// Descobertas que já existiam ao aceitar a missão (ou carregadas do save): known = { structs: Set|array, regions: Set|array }
function syncDiscoveries(log, cat, db, rep, known) {
  const out = newOut(), ss = new Set(known.structs || []), rs = new Set(known.regions || []);
  return withUnlockDiff(log, out, () => {
    for (const qid of Object.keys(log.status)) {
      if (log.status[qid] !== 'active') continue;
      specsOf(cat, qid).forEach((s, i) => {
        if (log.status[qid] !== 'active' || (log.objectives[qid] || [])[i]) return;
        if ((s.kind === 'explore' && ss.has(s.targets[0].id)) || (s.kind === 'region' && rs.has(s.targets[0].id))) {
          const j = ensure(log), o = (j.progress[qid] = j.progress[qid] || {}); o[i] = { [s.targets[0].id]: 1 };
          out.changed.push({ questId: qid, index: i, ...objectiveProgress(log, cat, qid, i) });
          finishObjective(log, cat, db, rep, qid, i, out);
        }
      });
    }
  });
}
// Objetivo sem evento no jogo (spec 'manual'): confirmação explícita do jogador. Objetivos com evento NÃO podem ser marcados à mão.
function confirmManual(log, cat, db, rep, qid, i) {
  const s = specsOf(cat, qid)[i];
  if (!s) return { ok: false, reason: 'objetivo_invalido' };
  if (s.kind !== 'manual') return { ok: false, reason: 'tem_evento' };
  const out = newOut();
  withUnlockDiff(log, out, () => finishObjective(log, cat, db, rep, qid, i, out));
  return out.done.length ? { ok: true, ...out } : { ok: false, reason: 'nao_ativa' };
}
// Conclusão por escolha (missões com `choices`): reaproveita Q.applyQuestChoice e entrega a recompensa uma vez.
function chooseAndFinish(log, cat, db, rep, qid, choiceId) {
  const out = newOut(); let res;
  withUnlockDiff(log, out, () => { res = Q.applyQuestChoice(log, rep, qid, choiceId, db); if (res.ok && res.completed) out.completed.push({ questId: qid, rewards: claimRewards(log, cat, qid) || [] }); });
  return res.ok ? { ok: true, ...out } : res;
}
// Aceitar: reaproveita Q.startQuest; rastreia sozinha se houver vaga; conta descobertas já feitas.
function accept(log, cat, db, rep, qid, character, known) {
  const r = Q.startQuest(log, qid, db, character);
  if (!r.ok) return r;
  track(log, qid);
  return { ok: true, ...syncDiscoveries(log, cat, db, rep, known || {}) };
}
// Confere se TODOS os objetivos da missão estão cumpridos de verdade (progresso completo ou confirmação manual registrada pelo log).
function allObjectivesMet(log, cat, qid) { return specsOf(cat, qid).every((_, i) => objectiveProgress(log, cat, qid, i).done); }

module.exports = {
  TABS, MAX_TRACKED, STATE_NAME, createCatalog, parseObjective, ensure, restore, serialize, objectiveProgress, currentObjective, tabOf, questsInTab, tabCounts, rewardList,
  markerFor, track, untrack, trackedList, claimRewards, applyEvent, syncDiscoveries, confirmManual, chooseAndFinish, accept, allObjectivesMet,
};
