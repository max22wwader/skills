'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData } = require('../src/dataLoader');
const WM = require('../src/worldMap');

const db = loadData();
// posições de teste (o 3D real calcula as suas): cada estrutura num anel da sua região, ângulo por índice
const pos = new Map();
{
  const byReg = {};
  for (const s of db.maps.structures.values()) (byReg[s.region] = byReg[s.region] || []).push(s);
  for (const [rg, list] of Object.entries(byReg)) {
    const r = WM.regionInfo(rg), mid = r.r0 === 0 ? 80 : (r.r0 + Math.min(r.r1, r.r0 + 90)) / 2;
    list.forEach((s, i) => pos.set(s.id, { x: Math.cos(i * 1.7) * mid, z: Math.sin(i * 1.7) * mid }));
  }
}
const world = { data: db, structPos: (id) => pos.get(id) || null, camp: { x: 7, z: -0.5 }, ruin: { x: -13, z: -8 } };
const markers = WM.buildMarkers(world);
const hero = (x, z) => ({ x, z });
const names = ['VALE_DOURADO', 'ENCOSTA_DAS_CINZAS', 'FERROPROFUNDO', 'PANTANO_DAS_VOZES_ESQUECIDAS', 'AURORA_PARTIDA', 'CORACAO_DE_NYXALIA', 'SAVANA_DE_YSMARA', 'DESERTO_DE_MALAKOR'];

test('8 regiões batem com data e regionAt conhece pontos', () => {
  assert.equal(WM.REGIONS.length, 8);
  for (const r of WM.REGIONS) { assert.ok(db.maps.regions.has(r.id), r.id); assert.ok(db.maps.biomes.has(r.bioma), r.bioma); }
  assert.equal(WM.regionAt(0, 4), 'REGION_VALE_DOURADO'); // ponto inicial de Kael
  assert.equal(WM.regionAt(7, -0.5), 'REGION_VALE_DOURADO');
  names.forEach((n, i) => assert.equal(WM.regionAt(WM.REGIONS[i].r0 + 5, 0), 'REGION_' + n));
  assert.equal(WM.regionAt(0, 5000), 'REGION_DESERTO_DE_MALAKOR');
});

test('marcadores: ids únicos, coordenadas e região válidas, categoria válida, objeto real', () => {
  assert.ok(markers.length > 40);
  const ids = new Set();
  for (const m of markers) {
    assert.ok(!ids.has(m.id), 'duplicado ' + m.id); ids.add(m.id);
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.z), m.id);
    assert.ok(WM.regionInfo(m.regiao), m.id + ' região');
    assert.ok(WM.CATEGORIES.includes(m.categoria), m.id);
    assert.ok(m.nome && typeof m.descricao === 'string' && typeof m.provisorio === 'boolean');
    if (m.id.startsWith('STRUCT_')) assert.ok(db.maps.structures.has(m.id));
    else if (m.especie) assert.ok(db.maps.monsters.has(m.especie) || db.maps.fauna.has(m.especie), m.id);
    else if (m.quest) assert.ok(db.maps.quests.has(m.quest));
    else assert.ok(m.id.startsWith('LM_'));
  }
  for (const s of db.maps.structures.values()) assert.ok(ids.has(s.id), 'estrutura sem marcador ' + s.id);
  const cats = new Set(markers.map((m) => m.categoria));
  for (const c of ['cidade', 'abrigo', 'caverna', 'masmorra', 'monstro', 'chefe', 'recurso', 'missao', 'exploracao']) assert.ok(cats.has(c), c);
  assert.equal(markers.find((m) => m.id === 'STRUCT_VILAREJO_ESPIGA_DOURADA').categoria, 'cidade');
});

test('névoa revela progressivamente e isExplored responde', () => {
  const st = WM.createState();
  assert.equal(WM.isExplored(st, 0, 0), false);
  const n1 = WM.markExplored(st, 0, 0, 32);
  assert.ok(n1 > 0 && WM.isExplored(st, 0, 0) && !WM.isExplored(st, 200, 0));
  const n2 = WM.markExplored(st, 0, 0, 32); assert.equal(n2, 0);
  const n3 = WM.markExplored(st, 40, 0, 32); assert.ok(n3 > 0 && n3 < n1);
  assert.ok(WM.exploredCount(st) === n1 + n3 && st.regions.has('REGION_VALE_DOURADO'));
});

test('serialização ida e volta, formato EXPL compatível', () => {
  const st = WM.createState();
  WM.markExplored(st, 10, -20, 56); WM.markExplored(st, 300, 100, 40);
  WM.discoverMarker(st, 'STRUCT_VILAREJO_ESPIGA_DOURADA'); WM.discoverMarker(st, 'LM_RUINA_INICIAL');
  WM.markSeen(st, 'MOB_001'); WM.markCollected(st, 'FAUNA_OVELHA_DOURADA');
  const lines = WM.serialize(st);
  assert.ok(lines.every((l) => typeof l === 'string') && lines.some((l) => /^EXPL:-?\d+:-?\d+-/.test(l)));
  assert.ok(lines.includes('STRUCT_VILAREJO_ESPIGA_DOURADA') && lines.includes('MDISC:LM_RUINA_INICIAL'));
  const back = WM.restore(['SPELL_001', 'HOT:x', ...lines]);
  assert.deepEqual([...back.cells].sort(), [...st.cells].sort());
  for (const k of ['found', 'regions', 'seen', 'collected']) assert.deepEqual([...back[k]].sort(), [...st[k]].sort());
  assert.deepEqual(WM.serialize(back).sort(), lines.slice().sort());
});

test('estruturas: invisíveis longe, "?" perto, completas ao descobrir', () => {
  const all = WM.createFilters(), st = WM.createState(), vil = markers.find((m) => m.id === 'STRUCT_FORJA_DO_FUNDO');
  assert.ok(!WM.visibleMarkers(st, markers, hero(0, 0), all).some((v) => v.marker.id === vil.id));
  const hint = WM.visibleMarkers(st, markers, hero(vil.x + 100, vil.z), all).find((v) => v.marker.id === vil.id);
  assert.ok(hint && hint.dica && hint.nome === '?');
  assert.deepEqual(WM.discoverNear(st, markers, hero(vil.x + 30, vil.z)).includes(vil.id), true);
  const full = WM.visibleMarkers(st, markers, hero(0, 0), all).find((v) => v.marker.id === vil.id);
  assert.ok(full && !full.dica && full.nome === vil.nome);
});

test('monstro/chefe não aparece em região desconhecida nem sem ser avistado', () => {
  const all = WM.createFilters(), st = WM.createState(), mons = markers.filter((m) => m.categoria === 'monstro' || m.categoria === 'chefe');
  assert.ok(mons.length > 10);
  assert.equal(WM.visibleMarkers(st, mons, hero(mons[0].x, mons[0].z), all).length, 0); // mesmo em cima, sem detecção
  const z = mons.find((m) => m.tipo === 'zona' && m.categoria === 'monstro');
  assert.ok(z, 'zona de monstro'); WM.markSeen(st, z.especie);
  assert.equal(WM.visibleMarkers(st, [z], hero(0, 0), all).length, 0); // espécie vista, mas região nunca visitada
  st.regions.add(z.regiao);
  const v = WM.visibleMarkers(st, [z], hero(0, 0), all);
  assert.equal(v.length, 1); assert.equal(v[0].aproximado, true);
  assert.ok(markers.some((m) => m.categoria === 'chefe'));
});

test('detecção ao vivo só dentro do raio de percepção e marca espécie avistada', () => {
  const st = WM.createState(), h = hero(0, 0);
  const live = [{ id: 'a', especie: 'MOB_001', nome: 'Lobo', x: 30, z: 0, level: 3, rarity: 'comum' }, { id: 'b', especie: 'MOB_002', nome: 'Outro', x: 200, z: 0, level: 16, rarity: 'incomum' }];
  const out = WM.liveMarkers(st, live, h);
  assert.equal(out.length, 1); assert.ok(st.seen.has('MOB_001') && !st.seen.has('MOB_002'));
  assert.equal(WM.visibleMarkers(st, out, h, WM.createFilters()).length, 0); // 'vivo' não passa por visibleMarkers: é desenhado direto
});

test('filtros ativam/desativam categorias e serializam', () => {
  const st = WM.createState(); markers.forEach((m) => { if (m.categoria !== 'monstro') WM.discoverMarker(st, m.id); });
  const f = WM.createFilters(), h = hero(0, 0);
  const a = WM.visibleMarkers(st, markers.filter((m) => m.categoria === 'abrigo'), h, f).length; assert.ok(a > 0);
  WM.toggleFilter(f, 'abrigo'); assert.equal(WM.visibleMarkers(st, markers.filter((m) => m.categoria === 'abrigo'), h, f).length, 0);
  WM.toggleFilter(f, 'abrigo'); assert.equal(WM.visibleMarkers(st, markers.filter((m) => m.categoria === 'abrigo'), h, f).length, a);
  const only = WM.createFilters(['cidade']); assert.ok(WM.visibleMarkers(st, markers, h, only).every((v) => v.categoria === 'cidade'));
  assert.deepEqual([...WM.restoreFilters(WM.serializeFilters(only))], ['cidade']);
  assert.equal(WM.restoreFilters('lixo').size, WM.CATEGORIES.length);
});

test('missões: ativa aparece, disponível só se local conhecido; detalhe com distância e perigo', () => {
  const q = markers.find((m) => m.categoria === 'missao'), st = WM.createState(), all = WM.createFilters(), far = hero(9000, 0);
  assert.equal(WM.visibleMarkers(st, [q], far, all, { quests: {} }).length, 0);
  assert.equal(WM.visibleMarkers(st, [q], far, all, { quests: { [q.quest]: 'available' } }).length, 0);
  assert.equal(WM.visibleMarkers(st, [q], far, all, { quests: { [q.quest]: 'active' } }).length, 1);
  const mz = markers.find((m) => m.categoria === 'monstro'), d0 = WM.markerDetail(st, mz, hero(0, 0), 5, markers);
  assert.equal(d0.perigo, null); assert.equal(d0.perigoRotulo, null);
  WM.markSeen(st, mz.especie);
  const d1 = WM.markerDetail(st, mz, hero(0, 0), 5, markers);
  assert.equal(d1.perigo, mz.perigo); assert.equal(d1.perigoRotulo, WM.dangerLabel(5, mz.perigo)); assert.equal(d1.distancia, Math.round(Math.hypot(mz.x, mz.z)));
  assert.equal(WM.dangerLabel(1, 50), 'mortal');
});
