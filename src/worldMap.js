'use strict';
// Mapa por regiões (puro, sem DOM): regiões, marcadores derivados dos dados reais, névoa de exploração, descoberta e filtros.
// Funciona em Node e embutido no navegador (CommonJS como os demais src/). Não conhece o terreno: o 3D entrega as posições reais em `world`.
//
// GEOGRAFIA (PROVISÓRIO: as regiões AINDA NÃO existem no terreno 3D; só os "anéis" de distância já usados por web3d/main3d.js — REG_BANDS/RING):
//   cada região é um anel centrado na origem (0,0) do mundo 3D (x, z em metros; o motor 2D chama z de y). regionAt(x,z) usa a distância ao ponto
//   (0,0) — igual ao regionAt do main3d. Vale Dourado = disco r<=112 e cobre o ponto inicial de Kael (0,4). Quando o terreno ganhar regiões reais,
//   troque só REGIONS (r0/r1) ou regionAt; o resto do módulo depende apenas de regionAt().
//
// MARCADORES: derivados SÓ de objetos reais: estruturas (data/structures.json + posição do 3D), fogueira/ruína iniciais (world.camp / world.ruin),
//   monstros/chefes (data/monsters.json: "toca" na estrutura que os lista; senão zona da região), fauna (data/fauna.json: zona da região) e missões
//   (data/quests.json: structures[] ou NPC dador -> estrutura-lar). NPCs aparecem só na descrição da estrutura. Portais: não existem nos dados ainda
//   (a categoria existe, nenhum marcador é criado). Zonas de monstro/fauna são PROVISÓRIAS: o 3D gera spawns por chunk aleatório, sem posição fixa.
//
// CONHECIMENTO (névoa): grade de células (CELL=16 m, a MESMA do main3d: o formato antigo do save continua válido).
//   estruturas (cidade/vilarejo/abrigo/caverna/masmorra/portal/exploração): visíveis se descobertas OU a <= DETECT_STRUCT m (se descobrem ao chegar);
//     a <= HINT_STRUCT m aparecem como "?" (sem nome/categoria precisa).
//   monstro/chefe: NUNCA com posição exata fora de detecção: só (a) ao vivo, dentro de PERCEPTION m (liveMarkers), ou (b) espécie já avistada/derrotada
//     E região já visitada (marcador provável, "zona", provisório) ou toca em estrutura descoberta. Região desconhecida => nada.
//   recurso: só depois de avistado/coletado (state.seen/state.collected) e região visitada.   missão: ativa => sempre; disponível => se o local é conhecido.
//
// SAVE (compatível com `discovered`, só strings): serialize(state) devolve 'EXPL:<linha>:<a>-<b>,...' (idêntico ao do main3d), 'STRUCT_*' (estruturas
//   descobertas), 'REGION_*' (visitadas) e novos 'MSEEN:<id espécie>', 'MCOLL:<id>', 'MDISC:<id marcador não-estrutura>'. restore ignora o que não conhece.
//   Integração: no main3d, trocar explored/knownStructs/visitedRegions por um state de createState(); toState: discovered=[...outros, ...WM.serialize(state)];
//   loadNow: state=WM.restore(dis). A cada passo: WM.markExplored(state,x,z,56); WM.discoverNear(state,markers,hero) ; ao matar/avistar: markSeen.
//   Filtros: WM.serializeFilters(f) -> string curta para guardar em prefs (ex.: 'MAPF:cidade,abrigo').

const CELL = 16, EXP_OFF = 32768;
const PERCEPTION = 40;     // raio (m) em que monstros vivos são detectados (liveMarkers)
const DETECT_STRUCT = 70;  // raio (m) em que uma estrutura é percebida/descoberta (igual STRUCT_KNOW do main3d)
const HINT_STRUCT = 150;   // raio (m) do "?" (igual STRUCT_NEAR do main3d)

const CATEGORIES = ['cidade', 'vilarejo', 'abrigo', 'caverna', 'masmorra', 'monstro', 'chefe', 'recurso', 'missao', 'portal', 'exploracao'];
const CATEGORY_LABEL = { cidade: 'Cidade', vilarejo: 'Vilarejo', abrigo: 'Abrigo', caverna: 'Caverna', masmorra: 'Masmorra', monstro: 'Monstro', chefe: 'Chefe', recurso: 'Recurso', missao: 'Missão', portal: 'Portal', exploracao: 'Exploração' };
const STRUCT_CATEGORIES = new Set(['cidade', 'vilarejo', 'abrigo', 'caverna', 'masmorra', 'portal', 'exploracao']);

// Anéis (m a partir de (0,0)); r1 igual ao teto de REG_BANDS do main3d. `terreno`/`bioma` PROVISÓRIOS (biomas de data/biomes; ver BIOME_* em structures/fauna).
const REGIONS = [
  { id: 'REGION_VALE_DOURADO', r0: 0, r1: 112, bioma: 'BIOME_CAMPO', terreno: 'Campos dourados e bosques suaves' },
  { id: 'REGION_ENCOSTA_DAS_CINZAS', r0: 112, r1: 205, bioma: 'BIOME_ENCOSTA_VULCANICA', terreno: 'Encosta vulcânica de cinzas' },
  { id: 'REGION_FERROPROFUNDO', r0: 205, r1: 315, bioma: 'BIOME_MONTANHA', terreno: 'Montanhas, minas e lagos congelados' },
  { id: 'REGION_PANTANO_DAS_VOZES_ESQUECIDAS', r0: 315, r1: 400, bioma: 'BIOME_PANTANO', terreno: 'Pântano e brejos' },
  { id: 'REGION_AURORA_PARTIDA', r0: 400, r1: 480, bioma: 'BIOME_ILHA_FLUTUANTE', terreno: 'Ilhas e ruínas flutuantes' },
  { id: 'REGION_CORACAO_DE_NYXALIA', r0: 480, r1: 570, bioma: 'BIOME_OCEANO', terreno: 'Costa, recifes e fortaleza partida' },
  { id: 'REGION_SAVANA_DE_YSMARA', r0: 570, r1: 660, bioma: 'BIOME_SAVANA', terreno: 'Savana aberta' },
  { id: 'REGION_DESERTO_DE_MALAKOR', r0: 660, r1: 1e9, bioma: 'BIOME_DESERTO', terreno: 'Deserto e oásis' },
];
const REGION_BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
const PROVISIONAL_GEOGRAPHY = true;

function regionAt(x, z) {
  const d = Math.hypot(x, z);
  for (let i = 0; i < REGIONS.length; i++) if (d <= REGIONS[i].r1) return REGIONS[i].id;
  return REGIONS[REGIONS.length - 1].id;
}
const regionInfo = (id) => REGION_BY_ID.get(id) || null;
// Ponto de âncora de uma região (raio médio, ângulo dado): usado só por zonas provisórias.
function regionAnchor(id, angle) {
  const r = REGION_BY_ID.get(id), hi = Math.min(r.r1, r.r0 + 110), rr = r.r0 === 0 ? 0.6 * hi : (r.r0 + hi) / 2;
  return { x: Math.cos(angle) * rr, z: Math.sin(angle) * rr };
}
function hashAngle(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return ((h >>> 0) / 4294967296) * Math.PI * 2; }

// ---- marcadores ----
function structCategory(def) {
  const k = def.kind, hasMon = (def.monsters || []).length > 0;
  if (k === 'vilarejo') return def.size && def.size.x >= 80 ? 'cidade' : 'vilarejo'; // PROVISÓRIO: vilarejo de >= 80 m é "cidade"
  if (k === 'estalagem' || k === 'acampamento' || k === 'fogueira' || k === 'cabana' || k === 'ermida') return 'abrigo';
  if (k === 'caverna') return 'caverna';
  if (k === 'fortaleza' || k === 'tumba') return 'masmorra';
  if (k === 'ruina' && hasMon) return 'masmorra';
  return 'exploracao'; // curral, forja, torre, lago, ponte, templo, ruína sem monstros
}
const BOSS_RARITY = new Set(['chefe_mundial', 'elite_chefe', 'chefe_final', 'raro_alfa']);
const arr = (m) => (m instanceof Map ? [...m.values()] : Array.isArray(m) ? m : Object.values(m || {}));

// world = { data: db do dataLoader (db.maps), structPos(id)->{x,z}|null, npcPos?(id), camp?:{x,z}, ruin?:{x,z} }
function buildMarkers(world) {
  const db = world.data, out = [], ids = new Set();
  const push = (m) => { if (!m || ids.has(m.id)) return; if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) return; m.regiao = m.regiao || regionAt(m.x, m.z); ids.add(m.id); out.push(m); };
  const structs = arr(db.maps.structures), monsters = arr(db.maps.monsters), fauna = arr(db.maps.fauna), npcs = arr(db.maps.npcs), quests = arr(db.maps.quests);
  const monById = new Map(monsters.map((m) => [m.id, m])), npcById = new Map(npcs.map((n) => [n.id, n])), structById = new Map(structs.map((s) => [s.id, s]));
  const npcsIn = new Map(); for (const n of npcs) { const s = n.home_structure_id; if (s) (npcsIn.get(s) || npcsIn.set(s, []).get(s)).push(n.name); }
  const levelsOf = (def) => (def.monsters || []).map((id) => (monById.get(id) || {}).level).filter(Number.isFinite);
  for (const def of structs) {
    const p = world.structPos(def.id); if (!p) continue;
    const lv = levelsOf(def), who = npcsIn.get(def.id) || [];
    push({ id: def.id, categoria: structCategory(def), nome: def.name, regiao: def.region, x: p.x, z: p.z, descricao: (def.note || '') + (who.length ? ' NPCs: ' + who.join(', ') + '.' : ''), perigo: lv.length ? Math.max(...lv) : null, provisorio: !!def.provisional, tipo: def.kind, ref: def.id });
  }
  if (world.camp) push({ id: 'LM_ACAMPAMENTO_KAEL', categoria: 'abrigo', nome: 'Acampamento de Kael', x: world.camp.x, z: world.camp.z, descricao: 'Fogueira inicial.', perigo: null, provisorio: true, tipo: 'fogueira', ref: 'LM_ACAMPAMENTO_KAEL' });
  if (world.ruin) push({ id: 'LM_RUINA_INICIAL', categoria: 'exploracao', nome: 'Ruína de pedra', x: world.ruin.x, z: world.ruin.z, descricao: 'Ruína perto do ponto inicial.', perigo: null, provisorio: true, tipo: 'ruina', ref: 'LM_RUINA_INICIAL' });
  // monstros/chefes: toca na estrutura que os lista; senão zona (âncora provisória) em cada região
  const lair = new Set();
  for (const def of structs) {
    const p = world.structPos(def.id); if (!p) continue;
    for (const mid of def.monsters || []) { const m = monById.get(mid); if (!m) continue; lair.add(mid + '|' + def.region); push({ id: 'ML:' + mid + ':' + def.id, categoria: BOSS_RARITY.has(m.rarity) ? 'chefe' : 'monstro', nome: m.name, regiao: def.region, x: p.x + 6, z: p.z + 6, descricao: 'Covil em ' + def.name + '.', perigo: m.level, provisorio: true, tipo: 'toca', especie: mid, ref: def.id }); }
  }
  for (const m of monsters) for (const rg of m.regions || []) {
    if (!REGION_BY_ID.has(rg) || lair.has(m.id + '|' + rg)) continue;
    const a = regionAnchor(rg, hashAngle(m.id + rg));
    push({ id: 'MZ:' + m.id + ':' + rg, categoria: BOSS_RARITY.has(m.rarity) ? 'chefe' : 'monstro', nome: m.name, regiao: rg, x: a.x, z: a.z, descricao: 'Zona de ocorrência (aproximada).', perigo: m.level, provisorio: true, tipo: 'zona', especie: m.id, ref: m.id });
  }
  for (const f of fauna) for (const rg of f.regions || []) {
    if (!REGION_BY_ID.has(rg)) continue;
    const a = regionAnchor(rg, hashAngle(f.id + rg));
    push({ id: 'FZ:' + f.id + ':' + rg, categoria: 'recurso', nome: f.name, regiao: rg, x: a.x, z: a.z, descricao: 'Fauna (' + f.behavior + '); drops: ' + (f.drops || []).map((d) => d.item_id).join(', ') + '.', perigo: null, provisorio: true, tipo: 'zona', especie: f.id, ref: f.id });
  }
  // missões com localização conhecida
  for (const q of quests) {
    let sid = (q.structures || []).find((s) => world.structPos(s)), via = 'estrutura';
    if (!sid && q.giver) { const n = npcById.get(q.giver), hs = n && n.home_structure_id; if (hs && world.structPos(hs)) { sid = hs; via = 'dador'; } }
    if (!sid) continue;
    const p = world.structPos(sid), s = structById.get(sid);
    push({ id: 'QM:' + q.id, categoria: 'missao', nome: q.name, regiao: (s && s.region) || regionAt(p.x, p.z), x: p.x, z: p.z, descricao: q.summary || '', perigo: Array.isArray(q.level_range) ? q.level_range[1] : null, provisorio: via === 'dador', tipo: via, quest: q.id, ref: sid });
  }
  return out;
}

// ---- estado de descoberta ----
const ckey = (ix, iz) => (iz + EXP_OFF) * 65536 + (ix + EXP_OFF);
const cellOf = (v) => Math.floor(v / CELL);
function createState() { return { cells: new Set(), found: new Set(), regions: new Set(), seen: new Set(), collected: new Set() }; }
// Revela células cujo centro está a <= radius de (x,z). Retorna quantas são novas. Marca a região atual como visitada.
function markExplored(state, x, z, radius) {
  const r = Math.ceil(radius / CELL), ix0 = cellOf(x), iz0 = cellOf(z); let n = 0;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const dx = (ix0 + i + 0.5) * CELL - x, dz = (iz0 + j + 0.5) * CELL - z; if (dx * dx + dz * dz > radius * radius) continue;
    const k = ckey(ix0 + i, iz0 + j); if (!state.cells.has(k)) { state.cells.add(k); n++; }
  }
  state.regions.add(regionAt(x, z)); return n;
}
const isExplored = (state, x, z) => state.cells.has(ckey(cellOf(x), cellOf(z)));
const exploredCount = (state) => state.cells.size;
function discoverMarker(state, id) { if (state.found.has(id)) return false; state.found.add(id); return true; }
const isDiscovered = (state, id) => state.found.has(id);
const markSeen = (state, speciesId) => { if (state.seen.has(speciesId)) return false; state.seen.add(speciesId); return true; }; // avistada OU derrotada
const markCollected = (state, id) => { if (state.collected.has(id)) return false; state.collected.add(id); return true; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Descobre estruturas a <= DETECT_STRUCT de Kael; retorna ids novos (para toast/diário).
function discoverNear(state, markers, hero) {
  const out = [];
  for (const m of markers) if (STRUCT_CATEGORIES.has(m.categoria) && !state.found.has(m.id) && dist(m, hero) <= DETECT_STRUCT) { state.found.add(m.id); out.push(m.id); }
  return out;
}

// ---- serialização ('discovered' do save) ----
function serialize(state) {
  const rows = new Map(), out = [];
  for (const k of state.cells) { const z = Math.floor(k / 65536) - EXP_OFF, x = (k % 65536) - EXP_OFF; (rows.get(z) || rows.set(z, []).get(z)).push(x); }
  for (const [z, xs] of [...rows.entries()].sort((a, b) => a[0] - b[0])) {
    xs.sort((a, b) => a - b); const runs = []; let a = xs[0], b = xs[0];
    for (let i = 1; i < xs.length; i++) { if (xs[i] === b + 1) b = xs[i]; else { runs.push(a + '-' + b); a = b = xs[i]; } }
    runs.push(a + '-' + b); out.push('EXPL:' + z + ':' + runs.join(','));
  }
  for (const id of state.found) out.push(id.startsWith('STRUCT_') ? id : 'MDISC:' + id);
  for (const r of state.regions) out.push(r);
  for (const s of state.seen) out.push('MSEEN:' + s);
  for (const c of state.collected) out.push('MCOLL:' + c);
  return out;
}
function restore(lines, state) {
  const st = state || createState();
  for (const ln of Array.isArray(lines) ? lines : []) {
    const s = String(ln); let m;
    if ((m = /^EXPL:(-?\d+):(.+)$/.exec(s))) {
      const z = Number(m[1]); for (const r of m[2].split(',')) { const p = /^(-?\d+)-(-?\d+)$/.exec(r); if (!p) continue; const a = Number(p[1]), b = Number(p[2]); for (let x = a; x <= b && x - a < 4096; x++) st.cells.add(ckey(x, z)); }
    } else if (s.startsWith('STRUCT_')) st.found.add(s);
    else if (s.startsWith('MDISC:')) st.found.add(s.slice(6));
    else if (s.startsWith('MSEEN:')) st.seen.add(s.slice(6));
    else if (s.startsWith('MCOLL:')) st.collected.add(s.slice(6));
    else if (REGION_BY_ID.has(s)) st.regions.add(s);
  }
  return st;
}

// ---- filtros ----
const createFilters = (active) => new Set(active || CATEGORIES);
function toggleFilter(f, cat) { if (!CATEGORIES.includes(cat)) return f; if (f.has(cat)) f.delete(cat); else f.add(cat); return f; }
const serializeFilters = (f) => 'MAPF:' + CATEGORIES.filter((c) => f.has(c)).join(',');
function restoreFilters(s) { const m = /^MAPF:(.*)$/.exec(String(s || '')); return m ? new Set(m[1].split(',').filter((c) => CATEGORIES.includes(c))) : createFilters(); }

// ---- visibilidade ----
// ctx (opcional): { quests: { [questId]: 'active'|'available'|... } }.  Retorna [{ marker, dica, nome, categoria, aproximado }].
//   dica=true => só "?" (nome oculto). aproximado=true => zona provável, não posição exata.
function visibleMarkers(state, markers, hero, filters, ctx) {
  const out = [], f = filters || createFilters(), q = (ctx && ctx.quests) || {};
  const add = (m, dica, aprox) => out.push({ marker: m, dica: !!dica, aproximado: !!aprox, nome: dica ? '?' : m.nome, categoria: dica ? 'exploracao' : m.categoria });
  for (const m of markers) {
    if (!f.has(m.categoria)) continue;
    const c = m.categoria, d = hero ? dist(m, hero) : Infinity;
    if (STRUCT_CATEGORIES.has(c)) {
      if (state.found.has(m.id) || d <= DETECT_STRUCT) add(m, false, false); else if (d <= HINT_STRUCT) add(m, true, false);
    } else if (c === 'monstro' || c === 'chefe') {
      if (!state.seen.has(m.especie)) continue;                    // nunca avistada/derrotada: invisível
      if (m.tipo === 'toca' ? state.found.has(m.ref) : state.regions.has(m.regiao)) add(m, false, true);
    } else if (c === 'recurso') {
      if ((state.seen.has(m.especie) || state.collected.has(m.especie)) && state.regions.has(m.regiao)) add(m, false, true);
    } else if (c === 'missao') {
      const s = q[m.quest]; if (s === 'active' || (s === 'available' && (state.found.has(m.ref) || d <= DETECT_STRUCT))) add(m, false, m.tipo === 'dador');
    }
  }
  return out;
}
// Monstros vivos perto (do jogo): live = [{ id, especie, nome, x, z, level, rarity }]. Só dentro de PERCEPTION; efêmero (não entra no save). Marca a espécie como avistada.
function liveMarkers(state, live, hero, perception) {
  const r = perception || PERCEPTION, out = [];
  for (const e of live || []) {
    if (dist(e, hero) > r) continue; markSeen(state, e.especie);
    out.push({ id: 'LV:' + e.id, categoria: BOSS_RARITY.has(e.rarity) ? 'chefe' : 'monstro', nome: e.nome, regiao: regionAt(e.x, e.z), x: e.x, z: e.z, descricao: 'Detectado por perto.', perigo: e.level == null ? null : e.level, provisorio: false, tipo: 'vivo', especie: e.especie, ref: e.id });
  }
  return out;
}

// ---- painel de detalhe ----
function dangerLabel(heroLevel, level) {
  if (!Number.isFinite(level) || !Number.isFinite(heroLevel)) return null;
  const d = level - heroLevel; return d <= -5 ? 'trivial' : d <= -2 ? 'baixo' : d <= 2 ? 'equilibrado' : d <= 6 ? 'alto' : 'mortal';
}
// perigo só é informado quando conhecido: monstros avistados; estruturas descobertas cujos monstros todos foram avistados (ou sem monstros => null).
function markerDetail(state, marker, hero, heroLevel, allMarkers) {
  const reg = REGION_BY_ID.get(marker.regiao);
  let known = false, perigo = null;
  if (marker.categoria === 'monstro' || marker.categoria === 'chefe') known = state.seen.has(marker.especie);
  else if (STRUCT_CATEGORIES.has(marker.categoria) && marker.perigo != null) {
    const ml = (allMarkers || []).filter((x) => x.tipo === 'toca' && x.ref === marker.id);
    known = state.found.has(marker.id) && ml.length > 0 && ml.every((x) => state.seen.has(x.especie));
  } else if (marker.categoria === 'missao') known = true;
  if (known) perigo = marker.perigo;
  const estado = STRUCT_CATEGORIES.has(marker.categoria) ? (state.found.has(marker.id) ? 'descoberto' : 'não descoberto')
    : marker.tipo === 'vivo' ? 'detectado' : marker.categoria === 'missao' ? 'missão' : 'avistado (posição aproximada)';
  return { id: marker.id, nome: marker.nome, categoria: marker.categoria, categoriaNome: CATEGORY_LABEL[marker.categoria], regiao: marker.regiao,
    terreno: reg ? reg.terreno : null, descricao: marker.descricao, distancia: hero ? Math.round(dist(marker, hero)) : null, perigo, perigoRotulo: known ? dangerLabel(heroLevel, perigo) : null, estado, provisorio: !!marker.provisorio };
}

module.exports = {
  CELL, PERCEPTION, DETECT_STRUCT, HINT_STRUCT, CATEGORIES, CATEGORY_LABEL, REGIONS, PROVISIONAL_GEOGRAPHY,
  regionAt, regionInfo, regionAnchor, structCategory, buildMarkers,
  createState, markExplored, isExplored, exploredCount, discoverMarker, isDiscovered, markSeen, markCollected, discoverNear,
  serialize, restore, createFilters, toggleFilter, serializeFilters, restoreFilters,
  visibleMarkers, liveMarkers, dangerLabel, markerDetail,
};
