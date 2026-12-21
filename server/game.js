'use strict';
// Regras autoritativas do servidor. Funções puras sobre o estado do jogador: não fazem I/O.
// Reutiliza src/ (combate, equipamento, inventário, economia, progressão). Valores de anti-trapaça
// (alcance, recarga, velocidade) são constantes do servidor e ficam aqui, não no cliente.
const C = require('../src/combat');
const Eq = require('../src/equipment');
const Inv = require('../src/inventory');
const Econ = require('../src/economy');
const Prog = require('../src/progression');
const Surv = require('../src/survival');
const Rep = require('../src/reputation');
const Q = require('../src/quests');
const Cr = require('../src/crafting');
const QJ = require('../src/questJournal');
const { RUN_SPEED } = require('../src/character');

const ATTACK_COOLDOWN_MS = 600;     // intervalo mínimo entre ataques (relógio do servidor)
const ATTACK_TOLERANCE_M = 0.5;     // folga sobre o alcance da arma (latência / arredondamento)
const CAST_RANGE_M = 25;            // alcance máximo de magia (provisório)
const MOVE_TOLERANCE_M = 0.5;       // folga por atualização de posição
const MOVE_SPEED_FACTOR = 1.25;     // margem sobre a velocidade de corrida
const MAX_COORD = 100000;           // limite de coordenadas aceitas
const SPAWN_DISTANCE_M = 3;         // monstros de encontro nascem a 3 m do jogador
const MAX_ACTIVE_MONSTERS = 5;      // por jogador
const NAME_RE = /^[\p{L}\p{N}_ -]{3,20}$/u;
// Atributos base do personagem (provisórios): equipamento soma por cima via Eq.combatStats.
const BASE_STATS = { hp: 100, mana: 100, attack: 10, defense: 5, magic: 10, speed: 10 };
// Magias com efeitos que o servidor ainda não aplica (invocação, teleporte): recusadas para não divergir do estado.
const UNSUPPORTED_SPELL_EFFECTS = ['summon', 'teleport', 'teleport_or_range_boost'];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fail = (reason, extra = {}) => ({ ok: false, reason, ...extra });

function isRelic(data, id) {
  return !!(data.maps.relics && data.maps.relics.has(id));
}

function createPlayer(data, name, now) {
  return {
    name,
    progression: Prog.createProgression(),
    survival: Surv.createSurvival({ maxHp: BASE_STATS.hp, maxMana: BASE_STATS.mana }),
    inventory: Inv.createInventory(),
    wallet: { copper: 0 },
    equipment: {},
    reputation: Rep.createReputationState(data),
    quests: Q.createQuestLog(data),
    reforged: {},
    kills: {}, // mortes por tipo de monstro, contadas pelo servidor (objetivos de abate)
    questKillBase: {}, // mortes no momento em que cada missão foi aceita
    curseAt: null, // relógio do dreno de maldições (ms)
    position: { x: 0, y: 0 },
    mastery: {},
    cooldowns: {},
    lastAttackAt: 0,
    lastMoveAt: now,
    createdAt: now,
  };
}

function validName(name) {
  return typeof name === 'string' && NAME_RE.test(name);
}

// Visão do personagem no formato esperado por src/combat.js e src/equipment.js (sem cópias: as mutações valem).
function combatChar(p) {
  return {
    level: p.progression.level, attributes: p.progression.attributes, equipment: p.equipment, stats: BASE_STATS,
    hp: p.survival.hp, mana: p.survival.mana, mastery: p.mastery, cooldowns: p.cooldowns,
  };
}

// Quantidade equipada de um item (0 ou 1 para a maioria; o equipamento guarda um id por slot).
function equippedCount(p, itemId) {
  return Object.values(p.equipment).filter((id) => id === itemId).length;
}

// Movimento: posição nova não pode estar além do que a velocidade de corrida permite no tempo decorrido.
function validateMove(p, x, y, now) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > MAX_COORD || Math.abs(y) > MAX_COORD) return fail('coordenada_invalida');
  const elapsed = Math.max(0, (now - p.lastMoveAt) / 1000);
  const allowed = RUN_SPEED * MOVE_SPEED_FACTOR * elapsed + MOVE_TOLERANCE_M;
  const moved = dist(p.position, { x, y });
  if (moved > allowed) return fail('movimento_rapido_demais', { moved: Number(moved.toFixed(2)), allowed: Number(allowed.toFixed(2)) });
  p.position = { x, y };
  p.lastMoveAt = now;
  return { ok: true, position: p.position };
}

// Encontro: cria um monstro no mundo do servidor perto do jogador (limite por jogador).
function spawnEncounter(data, p, world, monsterId, now, ownerId, nextId) {
  if (!data.maps.monsters.has(monsterId)) return fail('monstro_inexistente');
  const active = [...world.values()].filter((m) => m.ownerId === ownerId).length;
  if (active >= MAX_ACTIVE_MONSTERS) return fail('encontros_demais');
  const m = C.spawnMonster(data, monsterId);
  const instance = { ...m, monsterId, instanceId: nextId(), ownerId, pos: { x: p.position.x + SPAWN_DISTANCE_M, y: p.position.y }, createdAt: now };
  world.set(instance.instanceId, instance);
  return { ok: true, monster: { instanceId: instance.instanceId, monsterId, hp: instance.hp, pos: instance.pos } };
}

// Ataque físico: dono do alvo, recarga real (relógio do servidor), alcance pela arma.
function attack(data, p, world, instanceId, now) {
  const target = world.get(instanceId);
  if (!target) return fail('alvo_inexistente');
  if (now - p.lastAttackAt < ATTACK_COOLDOWN_MS) return fail('em_recarga', { retryInMs: ATTACK_COOLDOWN_MS - (now - p.lastAttackAt) });
  const char = combatChar(p);
  const range = Eq.attackRange(data, char) + ATTACK_TOLERANCE_M;
  const d = dist(p.position, target.pos);
  if (d > range) return fail('fora_de_alcance', { distance: Number(d.toFixed(2)), range: Number(range.toFixed(2)) });
  p.lastAttackAt = now;
  const r = C.physicalAttack(data, char, target, { now: now / 1000, distance: d });
  if (r.missed || r.blocked || r.outOfRange) return fail(r.reason || r.blocked || 'ataque_falhou');
  return finishHit(data, p, world, target, r);
}

// Magia: custo de mana conferido pelo src/combat.js; efeitos fora do escopo do servidor são recusados.
function cast(data, p, world, spellId, instanceId, now) {
  const spell = data.maps.spells.get(spellId);
  if (!spell) return fail('magia_inexistente');
  if ((spell.effects || []).some((e) => UNSUPPORTED_SPELL_EFFECTS.includes(e.type))) return fail('magia_nao_suportada_no_servidor');
  const target = world.get(instanceId);
  if (!target) return fail('alvo_inexistente');
  const d = dist(p.position, target.pos);
  if (d > CAST_RANGE_M) return fail('fora_de_alcance', { distance: Number(d.toFixed(2)), range: CAST_RANGE_M });
  // castSpell muta caster.mana/hp/cooldowns; como são o próprio estado do jogador, a escrita volta sozinha.
  const caster = combatChar(p);
  const r = C.castSpell(data, caster, spell, target, now / 1000);
  if (!r.ok) return fail(r.reason);
  p.survival.mana = caster.mana;
  p.survival.hp = Math.max(0, Math.min(p.survival.maxHp, caster.hp));
  return { ...finishHit(data, p, world, target, r), cost: r.cost, cooldownUntil: r.cooldownUntil };
}

// Aplica o resultado de dano (o src/combat já reduziu target.hp): se o alvo morre, sai do mundo e concede XP.
function finishHit(data, p, world, target, r) {
  const killed = target.hp <= 0;
  let xp = null;
  if (killed) {
    world.delete(target.instanceId);
    p.kills = p.kills || {}; const mid = target.monsterId || target.id;
    if (mid) p.kills[mid] = (p.kills[mid] || 0) + 1;
    const amount = Prog.monsterXp(target.level, target.rarity, p.progression.level);
    xp = Prog.addXp(p.progression, amount);
  }
  return { ok: true, damage: r.damage || 0, isCrit: !!r.isCrit, reaction: r.reaction || null, killed, xp, target: { instanceId: target.instanceId, hp: Math.max(0, target.hp) } };
}

// Equipar: o item precisa estar no inventário do próprio jogador e atender aos requisitos (Eq.canEquip).
function equip(data, p, itemId) {
  if (Inv.getItemCount(p.inventory, itemId) < 1) return fail('item_nao_possuido');
  const char = combatChar(p);
  const r = Eq.equip(data, char, itemId);
  return r.ok ? { ok: true, slot: r.slot, equipment: p.equipment } : r;
}

// Vender: só itens do próprio inventário, não equipados, não relíquias e não moedas.
function sell(data, p, itemId, qty) {
  if (isRelic(data, itemId)) return fail('relicao_nao_negociavel');
  const owned = Inv.getItemCount(p.inventory, itemId);
  if (owned < 1) return fail('item_nao_possuido');
  if (!Number.isInteger(qty) || qty < 1) return fail('quantidade_invalida');
  if (owned - equippedCount(p, itemId) < qty) return fail('item_equipado_ou_insuficiente');
  return Econ.sellToNpc(p.wallet, p.inventory, itemId, qty, data);
}

// Relíquias únicas (1/1): etapa 1, regras puras (existe, requisitos atendidos). A trava global é do store.
function checkRelicClaim(data, p, relicId) {
  if (!isRelic(data, relicId)) return fail('relicao_inexistente');
  // Requisitos de reputação (ex.: RELIC_005 exige hostil com DEITY_SOLARA) usam a reputação real do jogador.
  const char = {
    ...combatChar(p),
    deityReputation: Rep.toDeityReputation(p.reputation),
    factionReputation: Rep.toFactionReputation(p.reputation, data),
  };
  const chk = Eq.canEquip(data, char, relicId);
  if (!chk.ok) return chk;
  return { ok: true };
}

// Missões (estado no servidor, engine em src/quests.js). Cada ação devolve o resultado do engine;
// `completed` indica se a missão terminou, e a rota decide se concede a relíquia-fonte.
// Provisório: o servidor não verifica objetivos (matar, coletar); eles são confirmados pelo cliente.
function startQuest(data, p, questId) {
  const r = Q.startQuest(p.quests, questId, data, { level: p.progression.level });
  if (r.ok) { p.questKillBase = p.questKillBase || {}; p.questKillBase[questId] = { ...(p.kills || {}) }; } // só valem mortes depois de aceitar
  return r;
}

// Objetivos verificáveis pelo servidor (fase narrativa): coleta = item no inventário do servidor; abate = mortes contadas pelo servidor
// desde que a missão foi aceita. NPC, exploração, região e manuais seguem confirmados pelo cliente: o servidor não conhece as
// posições do mundo (geradas no cliente). Os objetivos são texto livre; a classificação vem de src/questJournal.js (createCatalog).
const catalogs = new WeakMap();
const catalogOf = (data) => { let c = catalogs.get(data); if (!c) { c = QJ.createCatalog(data); catalogs.set(data, c); } return c; };
function objectiveKinds(data) {
  const out = {}, c = catalogOf(data);
  for (const id of Object.keys(c.specs)) for (const sp of c.specs[id]) out[sp.kind] = (out[sp.kind] || 0) + 1;
  return out;
}
function checkObjective(data, p, questId, objIndex) {
  const spec = (catalogOf(data).specs[questId] || [])[objIndex];
  if (!spec) return { ok: true }; // índice inválido ou missão inexistente: src/quests.js recusa com o motivo próprio
  if (spec.kind === 'gather') {
    for (const t of spec.targets) { const tem = Inv.getItemCount(p.inventory, t.id); if (tem < t.need) return fail('objetivo_nao_cumprido', { falta: t.id, tem, precisa: t.need }); }
  } else if (spec.kind === 'hunt') {
    const base = (p.questKillBase || {})[questId] || {}, kills = p.kills || {};
    for (const t of spec.targets) { const tem = (kills[t.id] || 0) - (base[t.id] || 0); if (tem < t.need) return fail('objetivo_nao_cumprido', { falta: t.id, tem: Math.max(0, tem), precisa: t.need }); }
  }
  return { ok: true, verificado: spec.kind === 'gather' || spec.kind === 'hunt' };
}

function completeQuestObjective(data, p, questId, objIndex) {
  if ((p.quests.status || {})[questId] === 'active') { const chk = checkObjective(data, p, questId, objIndex); if (!chk.ok) return chk; }
  return Q.completeObjective(p.quests, questId, objIndex, data, p.reputation);
}

// Dreno de maldições no servidor (RELIC_001: 1 de Vitalidade por hora equipada; reforjada: metade). Usa src/equipment.js tickCurses
// pelo tempo do relógio do servidor desde a última chamada; a primeira chamada só marca o relógio.
function tickCurses(data, p, now) {
  const last = p.curseAt; p.curseAt = now;
  if (last == null || now <= last) return;
  const char = { attributes: p.progression.attributes, equipment: p.equipment, reforged: p.reforged, curseState: p.curseState };
  Eq.tickCurses(data, char, (now - last) / 1000);
  p.curseState = char.curseState;
}

function chooseQuestOption(data, p, questId, choiceId) {
  return Q.applyQuestChoice(p.quests, p.reputation, questId, choiceId, data);
}

// Reforja de relíquia (RECIPE_003): regras de src/crafting.js sobre uma visão {itemId: qtd} do inventário.
// Ingredientes comuns são consumidos do inventário do servidor; a relíquia fica com o dono e ganha reforged.
function reforgeRelic(data, p, relicId) {
  const recipe = [...data.maps.recipes.values()].find((r) => r.output && r.output.relic_id === relicId);
  if (!recipe) return fail('reforja_inexistente');
  const counts = {};
  for (const s of p.inventory.slots) counts[s.itemId] = (counts[s.itemId] || 0) + s.qty;
  const view = {
    inventory: counts, copper: p.wallet.copper, factionReputation: Rep.toFactionReputation(p.reputation, data),
    equipment: p.equipment, reforged: p.reforged,
  };
  const chk = Cr.canCraft(data, view, recipe.id);
  if (!chk.ok) return chk;
  for (const g of recipe.ingredients) {
    if (!g.item_id.startsWith('RELIC_')) Inv.removeItem(p.inventory, g.item_id, g.qty);
  }
  p.reforged = p.reforged || {}; // jogadores salvos antes desta regra não têm o campo
  p.reforged[relicId] = true;
  return { ok: true, reforged: relicId, consumed: recipe.ingredients.filter((g) => !g.item_id.startsWith('RELIC_')).map((g) => g.item_id) };
}

// Final alcançado pelo jogador (ou null). Regras em src/quests.js evaluateEnding.
function endingOf(data, p) {
  return Q.evaluateEnding(p.reputation, p.quests, data).ending;
}

// Relíquias: etapa 2, entregar ao inventário depois que o store concedeu a trava.
function grantRelic(data, p, relicId) {
  const r = Inv.addItem(p.inventory, relicId, 1, data);
  if (!r.ok) return r;
  return { ok: true, relicId };
}

module.exports = {
  ATTACK_COOLDOWN_MS, ATTACK_TOLERANCE_M, CAST_RANGE_M, MAX_ACTIVE_MONSTERS, BASE_STATS,
  validName, createPlayer, combatChar, validateMove, spawnEncounter, attack, cast, equip, sell,
  checkRelicClaim, grantRelic, startQuest, completeQuestObjective, chooseQuestOption, endingOf, reforgeRelic, tickCurses, objectiveKinds,
};
