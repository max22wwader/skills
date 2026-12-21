'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const htmlPath = path.join(root, 'web3d', 'aethelgard3d.html');
let html;
function build() {
  if (!html) {
    const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-web3d.js')], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, 'build-web3d falhou: ' + r.stderr);
    html = fs.readFileSync(htmlPath, 'utf8');
  }
  return html;
}
const scripts = (h) => [...h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);

test('web3d: build gera o arquivo único com os três marcadores', () => {
  const h = build();
  assert.ok(fs.existsSync(htmlPath));
  assert.ok(h.includes('AETH_BUNDLE'), 'banco embutido');
  assert.ok(h.includes('AETH3D_THREE_BUNDLE'), 'three.js embutido');
  assert.ok(h.includes('id="aeth3d-canvas"'), 'canvas do jogo');
  assert.ok(h.includes('WebGL indisponível'), 'mensagem de fallback sem WebGL');
});

test('web3d: tamanho < 3 MB e sem recursos externos', () => {
  const h = build();
  assert.ok(Buffer.byteLength(h) < 3 * 1024 * 1024, 'HTML grande demais: ' + Buffer.byteLength(h));
  const markup = h.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.match(/<script\b[^>]*>/i)[0]);
  assert.ok(!/\b(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(markup), 'src/href externo');
  assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(markup), 'script externo');
  assert.ok(!/@import|url\(\s*["']?\s*https?:/i.test(markup), 'CSS externo');
});

test('web3d: scripts compilam e o motor fica exposto (sem WebGL)', () => {
  const [three, game] = scripts(build());
  assert.doesNotThrow(() => new vm.Script(three), 'three.js inválido');
  const sandbox = { AETH_TEST: true, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(game, sandbox);
  const E = sandbox.AETH_ENGINE;
  assert.ok(E, 'AETH_ENGINE ausente');
  for (const [mod, fn] of [['Combat', 'castSpell'], ['Animation', 'updateAnimation'], ['Camera', 'stepCamera'], ['Input', 'resolve'], ['Device', 'detectDevice'], ['Quality', 'autoProfile'], ['Environment', 'stepEnvironment'], ['Character', 'stepCharacter'], ['Save', 'load'], ['Storage', 'saveGame']]) {
    assert.strictEqual(typeof E[mod][fn], 'function', `${mod}.${fn}`);
  }
  assert.ok(sandbox.AETH_BUNDLE.tables.monsters.MOB_001 && sandbox.AETH_BUNDLE.tables.spells.SPELL_001, 'dados embutidos');
});

test('web3d: motor embutido conjura magia e anima como o de src/', () => {
  const [, game] = scripts(build());
  const sandbox = { AETH_TEST: true, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(game, sandbox);
  const E = sandbox.AETH_ENGINE, B = sandbox.AETH_BUNDLE;
  const asMap = (o) => new Map(Object.entries(o));
  const t = B.tables, m = B.meta;
  const data = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements) },
    raw: { elements: { multiplier_scale: m.multiplier_scale, matrix: m.matrix, reactions: m.reactions, reaction_window_seconds: m.reaction_window_seconds, combat: m.combat }, spells: { mastery_grades: Object.keys(t.mastery_grades).sort().map((k) => t.mastery_grades[k]) } },
  };
  const hero = { stats: { hp: 900, mana: 500, attack: 60, defense: 20, magic: 60, speed: 12 }, hp: 900, mana: 500, mastery: { ELEM_WATER: 5, ELEM_ELECTRIC: 5 }, cooldowns: {}, rng: () => 0.99 };
  const mon = E.Combat.spawnMonster(data, 'MOB_007');
  const a = E.Combat.castSpell(data, hero, data.maps.spells.get('SPELL_002'), mon, 0);
  const b = E.Combat.castSpell(data, hero, data.maps.spells.get('SPELL_004'), mon, 1);
  assert.ok(a.ok && b.ok);
  assert.strictEqual(b.reaction && b.reaction.name, 'Descarga em Área');
  assert.ok(b.reaction.vfx.label && b.reaction.vfx.color, 'vfx da reação');
  const anim = E.Animation.createAnimation('idle');
  assert.ok(E.Animation.requestState(anim, 'cast').ok);
  E.Animation.updateAnimation(anim, null, 1);
  assert.strictEqual(anim.state, 'idle');
});

test('web3d: desempenho e visual (FPS sempre visível, resolução dinâmica, céu/FogExp2/ACES, sombras só no alto, pools instanciados)', () => {
  const h = build();
  const js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(h.includes('id="fps"'), 'contador de FPS no HUD');
  for (const k of ['ACESFilmicToneMapping', 'FogExp2', 'PCFSoftShadowMap', 'dynamicRes', 'InstancedMesh', 'CanvasTexture', 'HemisphereLight', 'DirectionalLight', 'PointLight']) assert.ok(js.includes(k), k);
  assert.ok(/low:\s*\{[^}]*shadows:\s*false/.test(js) && /medium:\s*\{[^}]*shadows:\s*false/.test(js) && /high:\s*\{[^}]*shadows:\s*true/.test(js), 'sombras só no perfil alto');
  assert.ok(/mapSize\.set\(1024, 1024\)/.test(js), 'sombra direcional 1024');
  assert.ok(/low:\s*\{\s*radius:\s*1,/.test(js), 'raio de chunks menor em low');
  assert.ok(/antialias:\s*false/.test(js), 'sem MSAA');
});

// ---------- mundo vivo: progressão, drops, fauna, NPCs, estruturas, missões (sem WebGL) ----------
function loadEngine() {
  const [, game] = scripts(build());
  const sandbox = { AETH_TEST: true, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(game, sandbox);
  const B = sandbox.AETH_BUNDLE, t = B.tables, m = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions), currencies: asMap(t.currencies), deities: asMap(t.deities), quests: asMap(t.quests), endings: asMap(t.endings), npcs: asMap(t.npcs), structures: asMap(t.structures), fauna: asMap(t.fauna) },
    raw: { factions: { reputation_scale: m.reputation_scale }, recipes: { services: Object.keys(m.services || {}).map((k) => m.services[k]) } },
  };
  return { E: sandbox.AETH_ENGINE, B, data };
}

test('web3d: o bundle expõe os módulos novos (progressão, inventário, economia, missões, sobrevivência, reputação)', () => {
  const { E } = loadEngine();
  for (const [mod, fn] of [['Progression', 'monsterXp'], ['Progression', 'addXp'], ['Progression', 'xpForNextLevel'], ['Inventory', 'addItem'], ['Inventory', 'removeItem'], ['Economy', 'formatCurrency'], ['Quests', 'startQuest'], ['Quests', 'completeObjective'], ['Survival', 'consumeFoodOrPotion'], ['Reputation', 'createReputationState'], ['Game', 'heroStats'], ['Game', 'routineSlot']]) {
    assert.strictEqual(typeof E[mod][fn], 'function', `${mod}.${fn}`);
  }
  assert.strictEqual(E.Progression.MAX_LEVEL, 10000);
});

test('web3d: dados novos embutidos (fauna, NPCs, estruturas, 29 missões, construções mágicas)', () => {
  const { B } = loadEngine(), t = B.tables;
  assert.strictEqual(Object.keys(t.fauna).length, 25);
  assert.strictEqual(Object.keys(t.npcs).length, 20);
  assert.strictEqual(Object.keys(t.structures).length, 20);
  assert.strictEqual(Object.keys(t.quests).length, 29);
  assert.ok(Object.keys(t.magic_constructions).length > 0);
  for (const n of Object.values(t.npcs)) { assert.ok(n.dialogue.saudacao && n.dialogue.rumor && n.dialogue.despedida, n.id); for (const slot of ['manha', 'tarde', 'noite', 'chuva']) assert.ok(t.structures[n.routine[slot].structure_id], `${n.id}/${slot}`); }
  for (const f of Object.values(t.fauna)) for (const d of f.drops) assert.ok(t.items[d.item_id], `${f.id} drop ${d.item_id}`);
});

test('web3d: herói começa no nível 1 e a fórmula de atributos escala sem quebrar o nível 99 de antes', () => {
  const { E } = loadEngine(), G = E.Game, base = E.Progression.createProgression();
  const s1 = G.heroStats(1, base.attributes), s99 = G.heroStats(99, base.attributes), s10k = G.heroStats(10000, base.attributes);
  assert.strictEqual(base.level, 1);
  assert.ok(s1.hp >= 100 && s1.hp < 200 && s1.mana >= 50 && s1.attack >= 10, JSON.stringify(s1));
  assert.ok(Math.abs(s99.hp - 900) < 20 && Math.abs(s99.mana - 500) < 10 && Math.abs(s99.attack - 62) <= 2 && Math.abs(s99.defense - 22) <= 1, JSON.stringify(s99));
  assert.ok(s10k.hp > s99.hp && s10k.hp < 5000, 'nível 10000 cresce devagar: ' + s10k.hp);
  const vit = { ...base.attributes, vitality: 15 };
  assert.strictEqual(G.heroStats(1, vit).hp - s1.hp, 100, '+10 vida por ponto de vitalidade');
});

test('web3d: XP de monstro, nível e pontos de atributo usam src/progression', () => {
  const { E } = loadEngine(), P = E.Progression, ch = P.createProgression();
  const xp = P.monsterXp(3, 'comum', 1) * E.Game.XP_RATE;
  assert.ok(xp > 0);
  let n = 0; while (ch.level < 2 && n < 100) { P.addXp(ch, xp); n++; }
  assert.strictEqual(ch.level, 2);
  assert.strictEqual(ch.attributePoints, P.POINTS_PER_LEVEL);
  assert.ok(P.allocateAttributePoint(ch, 'vitality').ok);
});

test('web3d: drops de monstro vão ao inventário e a loja de NPC usa moedas', () => {
  const { E, data, B } = loadEngine();
  const inv = E.Inventory.createInventory(100, 30), wallet = { copper: 0 };
  const wolf = B.tables.monsters.MOB_001;
  for (const d of wolf.drops) assert.ok(E.Inventory.addItem(inv, d.item_id, d.min, data).ok, d.item_id);
  assert.ok(E.Inventory.getItemCount(inv, wolf.drops[0].item_id) >= 1);
  const helda = B.tables.npcs.NPC_HELDA_COMERCIANTE, pot = helda.shop.sells.find((s) => s.item_id === 'ITEM_POCAO_DE_VIDA_SIMPLES');
  assert.strictEqual(E.Game.shopPrice(pot), 20);
  assert.strictEqual(E.Economy.formatCurrency(150), '1 P 50 C');
  assert.strictEqual(E.Game.shopPrice({ price: 2, currency: 'ITEM_COIN_SILVER' }), 200);
  const sv = E.Survival.createSurvival({ maxHp: 200, maxMana: 100 }); sv.hp = 50;
  assert.ok(E.Survival.consumeFoodOrPotion(sv, 'ITEM_POCAO_DE_VIDA_SIMPLES', data).ok && sv.hp === 170);
  assert.strictEqual(wallet.copper, 0);
});

test('web3d: rotina de NPC por hora/clima e missões via src/quests', () => {
  const { E, data } = loadEngine(), G = E.Game;
  assert.strictEqual(G.routineSlot(8, 'clear'), 'manha');
  assert.strictEqual(G.routineSlot(14, 'cloudy'), 'tarde');
  assert.strictEqual(G.routineSlot(22, 'clear'), 'noite');
  assert.strictEqual(G.routineSlot(3, 'clear'), 'noite');
  assert.strictEqual(G.routineSlot(10, 'storm'), 'chuva');
  const log = E.Quests.createQuestLog(data);
  assert.strictEqual(log.status.QUEST_001, 'available');
  assert.strictEqual(log.status.QUEST_020, 'locked', 'secundária do ato 2 bloqueada até concluir o ato 1');
  assert.ok(E.Quests.startQuest(log, 'QUEST_001', data, { level: 1 }).ok);
  assert.strictEqual(E.Quests.startQuest(log, 'QUEST_002', data, { level: 1 }).ok, false);
  const r = E.Quests.completeObjective(log, 'QUEST_001', 0, data, null);
  assert.ok(r.ok && !r.completed);
});

test('web3d: save inclui progressão, inventário, carteira e missões', () => {
  const { E, data } = loadEngine();
  const st = E.Save.defaultState(data);
  st.progression.level = 7; st.progression.xp = 12; st.wallet.copper = 345;
  E.Inventory.addItem(st.inventory, 'ITEM_RAW_MEAT', 4, data);
  E.Quests.startQuest(st.quests, 'QUEST_001', data, { level: 7 });
  const r = E.Save.load(E.Save.serialize(st, { gameTime: 1 }), data, { now: 1 });
  assert.ok(r.ok);
  assert.strictEqual(r.state.progression.level, 7);
  assert.strictEqual(r.state.wallet.copper, 345);
  assert.strictEqual(E.Inventory.getItemCount(r.state.inventory, 'ITEM_RAW_MEAT'), 4);
  assert.strictEqual(r.state.quests.status.QUEST_001, 'active');
});

test('web3d: nome de exibição Aetherion e painéis/atalhos novos no HTML', () => {
  const h = build(), tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8'), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/<title>Aetherion/.test(h), 'título');
  assert.ok(!/Aethelgard/.test(tpl), 'template sem o nome antigo visível');
  assert.ok(!/['"`][^'"`\n]*Aethelgard[^'"`\n]*['"`]/.test(js), 'main3d sem texto visível com o nome antigo');
  for (const id of ['invPanel', 'questPanel', 'npcPanel', 'prompt', 'xpBar', 'invBtn', 'questBtn', 'banner']) assert.ok(h.includes(`id="${id}"`), id);
  for (const k of ['STRUCT_BY_ID', 'faunaList', 'InstancedMesh', 'openNpc', 'rollDrops', 'grantXp']) assert.ok(js.includes(k), k);
  assert.ok(/em breve/i.test(js) && /Construções mágicas/.test(h), 'construções mágicas listadas como em breve');
});

test('web3d: bundle inclui vento, mira, vegetação viva, criaturas e capa', () => {
  const h = build(), [, game] = scripts(h);
  const sandbox = { AETH_TEST: true, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  assert.doesNotThrow(() => vm.runInContext(game, sandbox), 'libs não podem lançar sem THREE/DOM');
  const E = sandbox.AETH_ENGINE;
  assert.strictEqual(typeof E.Wind.WindManager, 'function', 'WindManager');
  assert.strictEqual(typeof E.Targeting.TargetingManager, 'function', 'TargetingManager');
  const tm = new E.Targeting.TargetingManager({ maxRange: 28 });
  assert.ok(tm, 'TargetingManager instanciável');
  for (const k of ['lib:creature-rig', 'lib:cloth-cape', 'lib:foliage-grass', 'lib:foliage-tree', 'lib:foliage-particles']) assert.ok(game.includes(k), k);
  for (const k of ['createCreature', 'createCape', 'AethFoliage', 'AethLib']) assert.ok(game.includes(k), k);
  assert.ok(h.includes('id="bTarget"') && h.includes('id="tHint"'), 'botão e dica de alvo');
  const js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/target\s*=\s*\{[^}]*'Tab'/.test(js), 'Tab troca de alvo');
  assert.ok(js.includes('btn_target') && js.includes('cycleTarget'), 'botão mobile de alvo');
});

// ---------- HUD novo: magias iniciais, toasts, mapa, perfil Muito baixa ----------
test('web3d: herói começa com 3 magias de grau 1 (elementos diferentes) e o resto destrava por nível (3 x grau)', () => {
  const { E, B } = loadEngine(), G = E.Game, spells = Object.values(B.tables.spells);
  assert.deepStrictEqual([...G.STARTER_SPELLS], ['SPELL_001', 'SPELL_002', 'SPELL_006']);
  const st = G.STARTER_SPELLS.map((id) => B.tables.spells[id]);
  assert.ok(st.every((s) => s.grade === 1), 'todas de grau 1');
  assert.strictEqual(new Set(st.map((s) => s.school)).size, 3, 'elementos diferentes');
  assert.deepStrictEqual([...G.unlockedSpellIds(1, spells, [])], [...G.STARTER_SPELLS], 'nível 1: só as 3 iniciais');
  assert.strictEqual(G.spellMinLevel({ grade: 2 }), 6);
  assert.ok(!G.unlockedSpellIds(5, spells, []).includes('SPELL_003'), 'grau 2 pede nível 6');
  const l6 = G.unlockedSpellIds(6, spells, []);
  assert.deepStrictEqual([...l6].slice(0, 3), [...G.STARTER_SPELLS]);
  assert.ok(l6.includes('SPELL_003') && l6.includes('SPELL_005') && !l6.includes('SPELL_004'), 'nível 6 destrava grau 2');
  assert.strictEqual(G.unlockedSpellIds(21, spells, []).length, spells.length, 'nível 21 destrava todas');
  const keep = G.unlockedSpellIds(1, spells, ['SPELL_001', 'SPELL_002', 'SPELL_006', 'SPELL_010', 'SPELL_NAOEXISTE']);
  assert.ok(keep.includes('SPELL_010') && !keep.includes('SPELL_NAOEXISTE'), 'save mantém as destravadas e ignora ids inválidos');
  assert.strictEqual(G.HOTBAR_MAX, 9);
});

test('web3d: áreas exploradas do mapa viram texto no save (discovered) e voltam iguais', () => {
  const { E, data } = loadEngine(), G = E.Game, keys = [];
  for (const [x, z] of [[0, 0], [1, 0], [2, 0], [5, 0], [-3, 0], [-2, 0], [10, -4], [11, -4]]) keys.push(G.ekey(x, z));
  const lines = G.packExplored(keys);
  assert.deepStrictEqual([...lines], ['EXPL:-4:10-11', 'EXPL:0:-3--2,0-2,5-5']);
  const got = [];
  G.unpackExplored(lines, (x, z) => got.push(G.ekey(x, z)));
  assert.deepStrictEqual(got.sort((a, b) => a - b), keys.slice().sort((a, b) => a - b));
  const st = E.Save.defaultState(data); st.discovered = ['SPELL_001', 'STRUCT_VILAREJO_ESPIGA_DOURADA', ...lines];
  const r = E.Save.load(E.Save.serialize(st, { gameTime: 1 }), data, { now: 1 });
  assert.ok(r.ok);
  assert.deepStrictEqual([...r.state.discovered], st.discovered);
});

test('web3d: HUD sem log nem quadro de comandos; toasts de 2 s; mapa, minimapa e inventário na hotbar', () => {
  const h = build(), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(!h.includes('id="log"') && !h.includes('id="hint"'), 'log e quadro de atalhos removidos da tela');
  assert.ok(!/\blog\(/.test(js.replace(/Math\.log2?\(/g, '').replace(/console\.log\(/g, '')), 'sem chamadas ao log antigo');
  for (const id of ['toasts', 'mapPanel', 'mapCanvas', 'minimap', 'mapBtn', 'menuBtn', 'questBtn', 'invBadge', 'mPerf', 'mMini', 'mFps']) assert.ok(h.includes(`id="${id}"`), id);
  assert.ok(/id="hotbar"[\s\S]*id="slots"[\s\S]*id="invBtn"/.test(h), 'botão de inventário na mesma barra da hotbar');
  assert.ok(/TOAST_MS = 2000/.test(js) && /TOAST_MAX = 3/.test(js), 'toast de 2 s, no máximo 3');
  const cmds = h.slice(h.indexOf('id="cmds"'), h.indexOf('</ul>', h.indexOf('id="cmds"')));
  for (const k of ['W</kbd><kbd>A', 'Shift', 'Espaço', '1</kbd>-<kbd>9', 'F</kbd>', 'Tab', '>E<', '>I<', '>J<', '>M<', 'Esc']) assert.ok(cmds.includes(k), 'comando ' + k);
  assert.ok(/bindings\.map = \{ keyboard: \['m'\]/.test(js), 'tecla M abre o mapa');
});

test('web3d: perfil Muito baixa (menu, tabela de perfis, troca automática após 6 s a < 24 FPS em Baixa)', () => {
  const h = build(), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(h.includes('value="verylow"'), 'opção no menu');
  assert.ok(/verylow:\s*\{\s*radius:\s*1,[^}]*grass:\s*0[^}]*flowers:\s*0[^}]*shadows:\s*false/.test(js), 'perfil verylow: raio 1, sem grama/flores/sombras');
  assert.ok(/CR_CFG = \{ verylow: \{ max: 0/.test(js), 'sem criaturas com esqueleto');
  assert.ok(/VL_SECONDS = 6/.test(js) && /fpsShown < 24/.test(js), 'gatilho automático 6 s / 24 FPS');
  assert.ok(h.includes('id="mPerf"'), 'FPS no menu');
});

test('web3d: estamina, correr (Shift) e dash (Q): HUD, botão de toque, comandos e regras puras', () => {
  const h = build(), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  for (const id of ['stBar', 'stFill', 'stTxt', 'bDash']) assert.ok(h.includes(`id="${id}"`), id);
  assert.ok(/id="bDash"[^>]*data-key="btn_dash"/.test(h), 'botão de toque do dash');
  assert.ok(/bindings\.dash = \{ keyboard: \['q'\]/.test(js), 'tecla Q = dash');
  assert.ok(/#bDash\{[^}]*width:56px;height:56px/.test(h), 'alvo de toque >= 48 px');
  const cmds = h.slice(h.indexOf('id="cmds"'), h.indexOf('</ul>', h.indexOf('id="cmds"')));
  assert.ok(cmds.includes('<kbd>Q</kbd>') && /Shift<\/kbd> \(segurar\): correr/.test(cmds), 'Shift e Q listados no menu');
  assert.ok(!/stam[^;\n]*toState|survival\.stam/.test(js), 'estamina não vai para o save');
  const { E } = loadEngine(), G = E.Game, ST = G.ST;
  const s = G.createStamina(100);
  assert.strictEqual(G.stepStamina(s, 1, true), true);
  assert.ok(Math.abs(s.cur - 88) < 1e-9, 'correr gasta 12/s');
  G.stepStamina(s, 0.9, false); assert.ok(Math.abs(s.cur - 88) < 1e-9, 'sem regen antes de 1 s');
  G.stepStamina(s, 0.2, false); assert.ok(s.cur > 88, 'regen após 1 s');
  assert.strictEqual(G.spendStamina(s, ST.DASH_COST), true); assert.ok(s.cur < 70);
  const z = G.createStamina(100); z.cur = 5;
  assert.strictEqual(G.stepStamina(z, 1, true), false); assert.ok(z.exhausted && z.cur === 0, 'zerar = exausto');
  assert.strictEqual(G.stepStamina(z, 0.1, true), false, 'exausto não corre');
  for (let i = 0; i < 40; i++) G.stepStamina(z, 0.1, false);
  assert.ok(!z.exhausted && z.cur >= 25, 'recupera a 25%');
  assert.strictEqual(G.spendStamina(G.createStamina(100), 8), true);
  const lo = G.createStamina(100); lo.cur = 24; assert.strictEqual(G.spendStamina(lo, ST.DASH_COST), false, 'dash exige 25');
  assert.strictEqual(G.staminaMax({ agility: 5 }), 100);
});

test('web3d: inventário grande (11 abas, painéis, equipamento ligado ao combate e ao save) e menu de pausa novo', () => {
  const h = build(), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  for (const id of ['invPanel', 'invTabs', 'invGrid', 'invDet', 'charPanel', 'charSlots', 'charModel', 'itip', 'confirm', 'title', 'mResume', 'mSave', 'mLoad', 'mQuality', 'mRes', 'mMini', 'mFps', 'cmds']) assert.ok(h.includes(`id="${id}"`), id);
  for (const g of ['map', 'inv', 'char', 'spells', 'quest', 'settings', 'exit']) assert.ok(h.includes(`data-go="${g}"`), 'menu: ' + g);
  assert.ok(!/placeholder/i.test(h.slice(h.indexOf('id="charPanel"'), h.indexOf('id="itip"'))), 'painel do personagem sem texto de placeholder');
  for (const id of ['charModelStatus', 'kaelPick', 'kaelReset', 'kaelFile']) assert.ok(h.includes(`id="${id}"`), 'fase 4b: ' + id);
  assert.ok(/accept="\.glb"/.test(h), 'carregamento aceita apenas .glb');
  assert.ok(/GLTFLoader/.test(fs.readFileSync(path.join(root, 'web3d', 'vendor', 'three.min.js'), 'utf8')), 'bundle do three inclui GLTFLoader');
  const jsm = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/KM\.checkGlbFile/.test(jsm) && /new THREE\.GLTFLoader\(\)\.parse/.test(jsm), 'carregamento .glb valida antes de ler');
  assert.ok(/kael\.root\.children\.forEach/.test(jsm), 'modelo .glb troca só o corpo, mantendo a capa e a pose'); 
  assert.ok(/hero\.equipment = equipment/.test(js) && /combatStats\(data, hero\)\.defense/.test(js), 'equipamento do herói alimenta o combate (ataque e defesa)');
  assert.ok(/st\.equipment = \{ \.\.\.equipment \}/.test(js) && /sanitizeEquipment/.test(js), 'equipamento no save (compatível com saves antigos)');
  assert.ok(/applyStackDefaults/.test(js), 'pilhas por tipo');
  const kh = js.slice(js.indexOf("$('invPanel').addEventListener('keydown'"), js.indexOf('// Personagem: atributos'));
  assert.ok(/ArrowLeft/.test(kh) && /'Tab'/.test(kh) && !/'[qe]'/i.test(kh), 'setas/Tab trocam de aba; Q/E não');
  assert.ok(/#invPanel \.close|\.fhd \.close\{min-width:48px;min-height:48px\}/.test(h), 'botão fechar >= 48 px');
  const { E, data } = loadEngine(), U = E.InventoryUi;
  assert.strictEqual(U.CATEGORIES.length, 11);
  const st = { inv: E.Inventory.createInventory(100, 30), equipment: {} };
  E.Inventory.addItem(st.inv, 'ITEM_IRON_SWORD', 1, data);
  assert.ok(U.equipItem(st, data, { level: 1, attributes: { strength: 5 } }, 'ITEM_IRON_SWORD').ok);
  const sv = E.Save.defaultState(data); sv.equipment = { ...st.equipment };
  const r = E.Save.load(E.Save.serialize(sv, { gameTime: 1 }), data, { now: 1 });
  assert.strictEqual(r.state.equipment.main_hand, 'ITEM_IRON_SWORD');
  const old = E.Save.defaultState(data); delete old.equipment;
  assert.strictEqual(JSON.stringify(E.Save.load(E.Save.serialize(old, { gameTime: 1 }), data, { now: 1 }).state.equipment), '{}', 'save antigo sem equipamento');
});

test('web3d: Grimório (tela própria, tecla G, botão na barra, menu de pausa) usa o módulo puro e salva o loadout', () => {
  const h = build();
  for (const id of ['spellPanel', 'grimTabs', 'grimList', 'grimDet', 'grimSlots', 'spellBtn']) assert.ok(h.includes('id="' + id + '"'), id);
  assert.ok(/data-go="spells"/.test(h), 'botão do menu de pausa');
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(src.includes("require('./spellbookUi')") && src.includes('SB.serialize(loadout)') && src.includes('SB.restore(dis, unlocked)'), 'loadout salvo e restaurado');
  assert.ok(/keyboard: \['g'\]/.test(src), 'tecla G');
  assert.ok(src.includes('castSlot(Number(a.action.slice(6)) - 1)'), 'lançamento continua em castSlot');
  assert.ok(h.includes('defs["spellbookUi"]'), 'módulo embutido no bundle');
});

test('web3d: diário de missões (abas, rastreador na HUD, marcador no mapa, eventos reais, save) usa src/questJournal', () => {
  const h = build(), src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  for (const id of ['questPanel', 'qjTabs', 'qjList', 'qjDet', 'qtrack', 'questBtn']) assert.ok(h.includes('id="' + id + '"'), id);
  assert.ok(h.includes('defs["questJournal"]'), 'módulo embutido no bundle');
  assert.ok(/data-go="quest"/.test(h) && /keyboard: \['j'\]/.test(src), 'menu de pausa e tecla J continuam');
  for (const ev of ["type: 'item'", "type: 'kill', id: m.id", "type: 'kill', id: f.id", "type: 'npc'"]) assert.ok(src.includes(ev), 'evento ' + ev);
  assert.ok(src.includes('journalSync()') && src.includes('QJ.restore(qlog, jcat)') && src.includes('qMarkers'), 'descoberta, restauração do save e marcadores');
  assert.ok(!/data-qobj/.test(src), 'sem botão "marcar cumprido" genérico: só confirmação de objetivos sem evento');
  const [, game] = scripts(h), sandbox = { AETH_TEST: true, console }; sandbox.window = sandbox; vm.createContext(sandbox); vm.runInContext(game, sandbox);
  const E = sandbox.AETH_ENGINE; assert.ok(E.QuestJournal && typeof E.QuestJournal.applyEvent === 'function');
});

test('web3d: mapa por regiões (tela cheia, minimapa com zoom, filtros, legenda, folhas no celular) usa src/worldMap', () => {
  const h = build(), src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  for (const id of ['mapPanel', 'mapCanvas', 'mapDet', 'mapFilt', 'mapFilters', 'mapList', 'mapFiltBtn', 'mapIn', 'mapOut', 'mapCenter', 'mmIn', 'mmOut', 'minimap']) assert.ok(h.includes('id="' + id + '"'), id);
  assert.ok(h.includes('defs["worldMap"]'), 'módulo embutido no bundle');
  assert.ok(/<div id="mapPanel" class="screen win"/.test(h) && /<div class="fwin mapw">/.test(h), 'mesmo acabamento do inventário (fwin)');
  assert.ok(/<button class="btn close" type="button" data-close aria-label="Fechar mapa/.test(h), 'botão Fechar do mapa (.fhd .close tem mínimo de 48 px)');
  assert.ok(/\.mapdet,\.mapfilt\{position:fixed/.test(h) && /\.mapfilt\{max-height/.test(h), 'filtros e detalhe viram folha inferior no celular');
  assert.ok(/data-go="map"/.test(h) && /keyboard: \['m'\]/.test(src), 'botão do menu de pausa e tecla M continuam');
  // lógica única: o mapa usa o estado/marcadores do módulo puro; a névoa/descobertas antigas foram removidas
  for (const k of ["require('./worldMap')", 'WM.buildMarkers', 'WM.visibleMarkers', 'WM.liveMarkers', 'WM.markExplored', 'WM.discoverNear', 'WM.markerDetail', 'WM.serialize(WS)', 'WM.restore(dis, WS)', 'WM.markSeen(WS, m.id)', 'WM.markCollected', 'WM.serializeFilters', 'WM.restoreFilters']) assert.ok(src.includes(k), k);
  assert.ok(!/const explored = new Map|knownStructs = new Set|visitedRegions = new Set|const REG_BANDS/.test(src), 'sem a névoa/regiões duplicadas do main3d');
  // um ícone distinto por categoria (a última, exploração, é o desenho padrão)
  const WM = require('../src/worldMap');
  for (const c of WM.CATEGORIES) assert.ok(c === 'exploracao' || src.includes(`cat === '${c}'`), 'ícone de ' + c);
  assert.ok(/MCOL = \{[^}]*cidade[^}]*exploracao[^}]*\}/.test(src), 'cor por categoria');
  assert.ok(src.includes('Região descoberta: ') && src.includes("'Descoberto: ' + m.nome"), 'toasts de descoberta (2 s, pelo toast comum)');
});

test('web3d: save do mapa: saves antigos (EXPL/STRUCT_/REGION_) carregam e os novos prefixos fazem ida e volta no bundle', () => {
  const [, game] = scripts(build()), sandbox = { AETH_TEST: true, console }; sandbox.window = sandbox; vm.createContext(sandbox); vm.runInContext(game, sandbox);
  const E = sandbox.AETH_ENGINE, WM = E.WorldMap; assert.ok(WM && typeof WM.markerDetail === 'function', 'módulo no AETH_ENGINE');
  const G = E.Game, old = ['SPELL_001', 'EXPL:3:-2-4,7-9', 'STRUCT_MINA_ABANDONADA', 'REGION_VALE_DOURADO'];
  const st = WM.restore(old); assert.ok(st.cells.has(G.ekey(-2, 3)) && st.cells.has(G.ekey(9, 3)) && !st.cells.has(G.ekey(5, 3)), 'EXPL antigo');
  assert.ok(st.found.has('STRUCT_MINA_ABANDONADA') && st.regions.has('REGION_VALE_DOURADO'), 'STRUCT_/REGION_ antigos');
  assert.strictEqual(JSON.stringify([...G.packExplored(st.cells)].sort()), JSON.stringify(WM.serialize(st).filter((x) => x.startsWith('EXPL:')).sort()), 'mesmo formato de névoa do motor');
  WM.markSeen(st, 'MOB_001'); WM.markCollected(st, 'FAUNA_COELHO_DE_CAMPO'); WM.discoverMarker(st, 'LM_ACAMPAMENTO_KAEL');
  const f = WM.createFilters(); WM.toggleFilter(f, 'abrigo'); WM.toggleFilter(f, 'monstro');
  const lines = [...WM.serialize(st), WM.serializeFilters(f)], back = WM.restore(lines), f2 = WM.restoreFilters(lines.find((x) => x.startsWith('MAPF:')));
  assert.ok(back.seen.has('MOB_001') && back.collected.has('FAUNA_COELHO_DE_CAMPO') && back.found.has('LM_ACAMPAMENTO_KAEL') && back.found.has('STRUCT_MINA_ABANDONADA'), 'MSEEN/MCOLL/MDISC');
  assert.strictEqual(back.cells.size, st.cells.size);
  assert.ok(!f2.has('abrigo') && !f2.has('monstro') && f2.has('cidade') && f2.size === 9, 'filtros MAPF');
  const sv = E.Save.defaultState(sandbox.AETH_BUNDLE ? require('../src/dataLoader').loadData() : null); sv.discovered = lines;
  assert.strictEqual(JSON.stringify([...E.Save.load(E.Save.serialize(sv, { gameTime: 1 }), require('../src/dataLoader').loadData(), { now: 1 }).state.discovered].sort()), JSON.stringify([...new Set(lines)].sort()), 'save.js guarda as linhas do mapa');
});

// ---------- fase 4a: compatibilidade (painel de erro, HUD preenchida, ES2019) e animação natural da vegetação ----------
test('web3d: erro global mostra painel legível com a versão do script (sem tela vazia) e o HUD preenche antes de aparecer', () => {
  const h = build(), tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8'), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(tpl.includes('id="fatal"') && tpl.includes('id="fatalMsg"') && tpl.includes('id="fatalVer"'), 'painel de erro no HTML');
  assert.ok(tpl.includes("addEventListener('error'") && tpl.includes("addEventListener('unhandledrejection'") && tpl.includes('window.AETH_FATAL = fatal'), 'erro não capturado e promessa rejeitada');
  assert.ok(/AETH_BUILD = '0\.1\.0-[0-9a-f]{8}'/.test(h), 'versão do script embutida no build');
  assert.ok(!/Enviar|fetch\(|localStorage|sendBeacon/.test(tpl.slice(tpl.indexOf('id="fatal"'), tpl.indexOf('/*__THREE__*/'))), 'o painel não envia nem lê dados do jogador');
  assert.ok(js.includes('if (W.AETH_FATAL) W.AETH_FATAL(msg); else showNoGL(msg);'), 'falha ao iniciar usa o painel de erro');
  const hudAt = js.indexOf("updateHud(0.1); $('hud').hidden = false;"), loadAt = js.indexOf("$('loading').hidden = true; $('lvl')");
  assert.ok(hudAt > 0 && loadAt > 0 && hudAt > loadAt, 'HUD preenchida (vida/mana/estamina/XP) antes de mostrar a tela');
  assert.ok(tpl.includes('id="nogl"') && tpl.includes('WebGL indisponível'), 'painel sem WebGL continua existindo');
});

test('web3d: script do jogo sem ?. nem ?? (alvo ES2019 para navegadores antigos, ex.: Chrome Android 70)', () => {
  const [, game] = scripts(build());
  const code = game.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""');
  assert.ok(!/\?\?/.test(code), 'sem ??');
  assert.ok(!/\?\.[A-Za-z_$(\[]/.test(code), 'sem ?.');
});

test('web3d: vegetação viva usa src/vegetationAnim (folhas que caem, pétalas, dobra só perto de Kael, LOD e limite por perfil)', () => {
  const h = build(), [, game] = scripts(h), js = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(js.includes("VA = require('./vegetationAnim')"), 'módulo importado pelo motor');
  assert.ok(game.includes('defs["vegetationAnim"]') || game.includes('"vegetationAnim"'), 'módulo embutido no bundle');
  for (const k of ['VA.FoliageFall', 'VA.lodFor(', 'VA.releaseChance(', 'VA.leafCap(', 'VA.GRASS_RADIUS', 'VA.GRASS_RETURN_TAU', 'updateFalling(dt, hy)', 'fallStats()', 'VA.PETAL_DRAG']) assert.ok(js.includes(k), k);
  assert.ok(js.includes("fwind.setPusher(0, chr.pos.x, hy + 0.5, chr.pos.y, VA.GRASS_RADIUS, !dead && Math.hypot(chr.vel.x, chr.vel.y) > 0.3)"), 'Kael dobra a grama só num raio de 1,2 m ao andar');
  assert.ok(js.includes("fq.pollen ? new AF.Particles(THREE, fwind, { radius: 22, leaves: 0"), 'folhas do pólen desligadas: folhas caem só pelo módulo novo');
  assert.ok(js.includes('const windAt = (x, y, z) =>') && js.includes('fwind.external.sample'), 'vento global reaproveitado (sem vento paralelo)');
  assert.ok(game.includes('swV.z += hA * 6.2831853') && game.includes('swV.x *= 0.8 + 0.4 * hB'), 'fase e amplitude por instância na vegetação');
});

test('WebGL1 sem criaturas esqueletadas (evita shader textureSize e tela vazia no celular)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/capabilities\.isWebGL2/.test(src), 'crAssign deve checar renderer.capabilities.isWebGL2');
  assert.ok(/CR_CFG\.verylow/.test(src), 'sem WebGL2 o limite de criaturas esqueletadas deve ser zero');
  const tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8');
  assert.ok(/\.mapdet,\.mapfilt\{flex-shrink:0\}/.test(tpl), 'painel de detalhes do mapa não pode encolher (sobreposição)');
});

test('HUD: retrato do Kael e dica de controles (desktop) no template', () => {
  const tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8');
  assert.ok(/class="portrait"/.test(tpl), 'retrato do Kael no painel de estado');
  assert.ok(/id="keyhint"/.test(tpl), 'dica de teclado presente');
  assert.ok(/@media \(pointer:coarse\)\{#keyhint\{display:none\}\}/.test(tpl), 'dica oculta em telas de toque');
  for (const id of ['hpBar', 'mpBar', 'stBar', 'xpBar', 'lvl']) assert.ok(tpl.includes(`id="${id}"`), `id ${id} preservado`);
});

test('Kael 3D usa a paleta do artbook (capa carvão, aço, couro, brasa)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/const CL = '#2b2a30'/.test(src), 'capa em carvão #2b2a30');
  assert.ok(/ST = '#9aa0a8'/.test(src) && /LE = '#5a3a24'/.test(src), 'aço #9aa0a8 e couro #5a3a24');
  assert.ok(/glowMat = new THREE\.MeshBasicMaterial\(\{ color: '#ff6a1f' \}\)/.test(src), 'brasa #ff6a1f nas runas');
});

test('fase 4: mecânicas de terreno (nado, escalada, deslize) ligadas ao herói 3D', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/TM = require\('\.\/terrainMoves'\)/.test(src), 'main3d.js deve importar terrainMoves');
  assert.ok(/TM\.terrainMode\(/.test(src) && /TM\.stepClimb\(/.test(src) && /TM\.stepSlide\(/.test(src));
  assert.ok(/function poseTerrain\(/.test(src), 'poseTerrain ausente');
  assert.ok(/WATER_VIS - 1\.2/.test(src) && /waterZ: WATER_VIS/.test(src), 'Kael nada pelo nível desenhado da água e baixa ao nadar');
});

test('fase 5: conjuração em 3 etapas (formação, lançamento, resíduo)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/function castFx\(/.test(src), 'castFx ausente');
  assert.ok(/castFx\(col, hp0\)/.test(src), 'castFx deve ser chamado na conjuração');
  assert.ok(/after\(0\.25, /.test(src) && /after\(0\.4, /.test(src), 'marcos de tempo das etapas ausentes');
  assert.ok(/function castPulse\(/.test(src) && /castPulse\(anim\.progress\)/.test(src));
});

test('tumba de Anúbis usa o tamanho do data/structures.json (44 × 44 × 18 m)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/tumba: \[44, 44, 18\]/.test(src), 'VIS_MAX da tumba diverge do JSON');
});

test('loop visual, rodada 1: capa com veios rúnicos laranja (artbook, close-up da capa)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/veios rúnicos laranja na barra da capa/.test(src), 'veios da capa ausentes');
  assert.ok(/for \(const \[x0, ph\] of \[\[-0\.2, 0\]/.test(src));
});

test('loop visual, rodada 2: névoa fria no ciclo inteiro (artbook: névoa #2c4e70)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/dH: new THREE\.Color\('#b9c8d6'\)/.test(src), 'horizonte diurno deve ser frio');
  assert.ok(/nH: new THREE\.Color\('#24344f'\)/.test(src), 'horizonte noturno deve ser frio');
});

test('loop visual, rodada 3: mundo dessaturado (grama, terra e estruturas)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/function bake\(parts, desat\)/.test(src), 'bake sem dessaturação');
  assert.ok(/bake\(g\.P, 0\.35\)/.test(src), 'estruturas devem ser dessaturadas');
  assert.ok(/grama e terra dessaturadas/.test(src), 'terreno deve ser dessaturado');
});

test('loop visual, rodada 4: grama dessaturada (pontas sem verde-limão)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'lib', 'foliage-grass.js'), 'utf8');
  assert.ok(/function dessat\(hex, k\)/.test(src), 'dessaturação da grama ausente');
  assert.ok(/dessat\(B\.tip, 0\.45\)/.test(src));
});

test('loop visual, rodada 5: grama em tufos orgânicos (ruído, sem fileiras)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/const grassClump = \(x, z\) =>/.test(src), 'grassClump ausente');
  assert.ok(/vegMask\(x, z, groundY\(x, z\)\) \* grassClump\(x, z\)/.test(src), 'máscara da grama deve usar o ruído');
});

test('loop visual, rodada 6: sombras de contato (acampamento, tenda, tora e pés do Kael)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/const contactShadow = \(x, z, sx, sz, rot, op\) =>/.test(src), 'helper contactShadow ausente');
  assert.ok(/contactShadow\(CAMP\.x \+ tx, CAMP\.z \+ tz/.test(src), 'sombra da tenda ausente');
  assert.ok(/contactShadow\(CAMP\.x - 1\.6, CAMP\.z \+ 1\.9/.test(src), 'sombra da tora ausente');
  assert.ok(/R\.blob\.visible = true;/.test(src), 'sombra dos pés do Kael deve ficar sempre visível');
});

test('Kael rodada 8: cabelo castanho, mechas, fissuras nas ombreiras, botas de couro e respiração no idle', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/const HR = '#3b312c'/.test(src), 'cabelo deve ser castanho-escuro (artbook)');
  assert.ok(/mechas bagunçadas/.test(src), 'mechas bagunçadas ausentes');
  assert.ok(/fissuras emissivas nas ombreiras/.test(src), 'fissuras emissivas das ombreiras ausentes');
  assert.ok(/'#5a3a24', \[0, -0\.66, 0\]/.test(src), 'botas devem ser de couro marrom');
  assert.ok(/R\.upper\.scale\.y = 1 \+ \(st === 'idle'/.test(src), 'respiração contínua no idle ausente');
});

test('estruturas rodada 9: cumeeira, vigas, ruína com coluna caída e estandarte com vento', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/cumeeira de telha/.test(src), 'cumeeira das casas ausente');
  assert.ok(/vigas de madeira nas duas fachadas/.test(src), 'vigas das casas ausentes');
  assert.ok(/coluna caída, musgo nas bases/.test(src), 'detalhes da ruína ausentes');
  assert.ok(/estandarte de tecido ao lado do acampamento/.test(src), 'estandarte ausente');
  assert.ok(/camp\.cloth\.rotation\.z = clamp\(.*capeW\[0\]/.test(src), 'estandarte deve reagir ao vento da capa (capeW)');
});

test('loop visual, rodada 7: luz quente da fogueira e cintilação da tocha (só perfil alto, sem sombra)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/campLight = new THREE\.PointLight\('#ff7b29'/.test(src), 'luz da fogueira ausente ou cor fora do tom quente');
  assert.ok(/if \(P\.light && !campLight\)/.test(src), 'luz da fogueira deve depender do perfil alto');
  assert.ok(!/campLight\.castShadow\s*=\s*true/.test(src), 'luz da fogueira não deve projetar sombra');
  assert.ok(/campLight\.intensity = \(2\.5 \+ 3\.5 \* dark\)/.test(src), 'intensidade da fogueira deve crescer à noite');
  assert.ok(/Math\.sin\(t \* 19\) \* 0\.5/.test(src), 'cintilação da tocha/cajado ausente');
});

test('água rodada 10: ondas no vertex shader, Fresnel, brilho do sol e espuma na margem', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/const waterMat = new THREE\.ShaderMaterial/.test(src), 'água deve usar ShaderMaterial');
  assert.ok(/p\.y \+= 0\.10 \* sin\(ph1\)/.test(src), 'ondas do vertex shader ausentes');
  assert.ok(/pow\(1\.0 - max\(dot\(n, V\), 0\.0\), 3\.0\)/.test(src), 'Fresnel ausente');
  assert.ok(/pow\(max\(dot\(n, H\), 0\.0\), 160\.0\)/.test(src), 'brilho do sol ausente');
  assert.ok(/clamp\(1 - Math\.abs\(d \+ 0\.02\) \/ 0\.12, 0, 1\)/.test(src), 'espuma da margem ausente');
  assert.ok(/updateFoam\(wsx, wsz\)/.test(src), 'espuma deve ser atualizada ao seguir o jogador');
  assert.ok(/new THREE\.DataTexture\(/.test(src), 'textura da espuma ausente');
});

test('água rodada 11: espuma em volta de pedras e estruturas na margem, acompanhando a crista das ondas', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'main3d.js'), 'utf8');
  assert.ok(/shore: h < WATER \+ 1\.2/.test(src), 'pedras da margem devem ser marcadas com shore');
  assert.ok(/shore: st\.y < WATER \+ 1\.5/.test(src), 'estruturas da margem devem ser marcadas com shore');
  assert.ok(/filter\(\(c\) => c\.shore\)/.test(src), 'espuma deve considerar os obstáculos da margem');
  assert.ok(/anel de ~1,2 m em volta da base/.test(src), 'anel de espuma ao redor da base ausente');
  assert.ok(/\(0\.6 \+ 0\.4 \* crest\)/.test(src), 'espuma deve acompanhar a crista das ondas');
});

test('gamepad: getGamepads bloqueado por Permissions Policy não derruba o jogo (só chamada protegida)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  const calls = src.split('\n').filter((l) => l.includes('getGamepads') && !l.trim().startsWith('//'));
  assert.strictEqual(calls.length, 1, 'uma única chamada a getGamepads, no helper');
  const i = src.indexOf('const hasGamepadSafe');
  assert.ok(i >= 0 && src.slice(i, i + 400).includes('try {') && src.slice(i, i + 400).includes('catch (e) { return false; }'), 'helper com try/catch');
  assert.ok(src.includes('hasGamepad: hasGamepadSafe()'), 'devInfo usa o helper');
});

test('pixel art padrão e fratura 3D (rodada 13)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  const three = fs.readFileSync(path.join(root, 'web3d', 'vendor', 'three.min.js'), 'utf8');
  assert.ok(/WebGLRenderTarget:/.test(three) && /NearestFilter:/.test(three), 'three exporta render target e filtro nearest');
  assert.ok(src.includes('let pixelArt = false;'), 'resolução cheia é o padrão; pixel art é opção');
  assert.ok(src.includes("if (dr.lock || pixelArt) return;"), 'resolução dinâmica desligada no pixel art');
  assert.ok(src.includes("if (typeof prefs.pixel === 'boolean') pixelArt = prefs.pixel;"), 'menu guarda a escolha');
  const kill = src.slice(src.indexOf('function killMonster'), src.indexOf('function killMonster') + 900);
  assert.ok(kill.includes('shatter('), 'monstro se parte ao morrer');
  const fauna = src.slice(src.indexOf('function killFauna'), src.indexOf('function killFauna') + 700);
  assert.ok(fauna.includes('shatter('), 'fauna se parte ao morrer');
  const tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8');
  assert.ok(tpl.includes('id="mPixel"') && tpl.includes('image-rendering:pixelated'), 'opção no menu e ampliação sem suavizar');
});

test('fogueira e chaminés com fumaça (rodada 14)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(src.includes('function house(P, C, cx, cz, w, d, h, wall, roof, alt, chim)'), 'casa aceita chaminé');
  assert.ok(src.includes('i % 3 !== 2); } // 4 de 6 casas com chaminé'), 'vila com chaminés');
  assert.ok(src.includes('return { P, G, C, S, RF };'), 'estrutura devolve emissores de fumaça (e telhados, rodada 18)');
  assert.ok(src.includes('emit(campSmoke)'), 'fogueira solta fumaça');
  assert.ok(src.includes('updateSmoke(Math.min(dt, 0.05));'), 'fumaça atualizada no laço');
  const blk = src.slice(src.indexOf('smokeFx = (() => {'), src.indexOf('function smokePuff'));
  assert.ok(!blk.includes('AdditiveBlending') && blk.includes('fog: true'), 'fumaça com mistura normal e névoa');
});

test('grama alta e trilha com pedras (rodada 15)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  const lib = fs.readFileSync(path.join(root, 'web3d', 'lib', 'foliage-grass.js'), 'utf8');
  assert.ok(/this\.heightMul = opts\.heightMul \|\| null;/.test(lib) && /B\.dry \+ this\.extraDry/.test(lib) && /\* this\.tone;/.test(lib), 'opções de altura, palha e tom na grama');
  assert.ok(src.includes('heightMul: grassTall, tone: 0.82, extraDry: 0.12'), 'grama do jogo alta, escura e com palha');
  assert.ok(src.includes('const grassTall = (x, z) =>') && src.includes('smooth(4.5, 1.9, pathD(x, z))'), 'mais alta na beira da trilha');
  assert.ok(src.includes('// trilha (rodada 15): pedrinhas'), 'pedras na trilha');
});

test('rodada 16: drops por forma, ruínas, árvores secas e grama cheia', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  const Ui = require(path.join(root, 'src', 'inventoryUi.js'));
  for (const k of Ui.DROP_KIND_LIST) assert.ok(new RegExp('\\n    ' + k + ': \\[\\[').test(src), 'modelo de drop: ' + k);
  for (const k of ['horn', 'heart', 'eye', 'hide', 'scale', 'feather', 'tail', 'essence', 'horseshoe', 'rune', 'pearl', 'mushroom', 'wood', 'ore']) assert.ok(new RegExp("\\b" + k + ": '<").test(src), 'ícone: ' + k);
  assert.ok(src.includes('Ui.dropLook(def)') && src.includes('const dropRing'), 'drop usa forma/cor do item e anel de raridade');
  assert.ok(src.includes('dead: [0, 1].map((v) => tpl(DEAD_PARTS(v)))') && src.includes('ruinWall: tpl(') && src.includes('ruinCol: tpl(') && src.includes('ruinArch: tpl('), 'modelos de ruína e árvore seca');
  assert.ok(src.includes('// ruínas espalhadas (rodada 16)') && src.includes('// árvores secas soltas nos campos (rodada 16)'), 'ruínas e árvores secas espalhadas');
  assert.ok(src.includes('const grassClump = (x, z) => 0.7 + 0.3 *') && src.includes('widthMul: 1.7') && src.includes('medium: { grassD: 5,'), 'grama cheia');
});

test('rodada 17: 1ª/3ª pessoa, arma na mão segue o equipamento, nado no nível da água e arbustos maiores', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  const tpl = fs.readFileSync(path.join(root, 'web3d', 'template.html'), 'utf8');
  assert.ok(src.includes("bindings.pov = { keyboard: ['v']") && /'g', 'v', 'Escape'/.test(src) && tpl.includes('id="povBtn"'), 'tecla V e botão da câmera');
  assert.ok(src.includes('if (firstPerson && !camDebug)') && src.includes('kael.root.visible = !firstPerson'), 'primeira pessoa esconde o corpo');
  assert.ok(src.includes("R.held = { staff };") && src.includes('for (const n in kael.held) kael.held[n].visible = n === hk;'), 'arma na mão segue main_hand');
  assert.ok(src.includes('equipment.main_hand = STAFF_ID') && src.includes("'KIT:CAJADO'"), 'cajado é item equipado (kit e saves antigos)');
  assert.ok(src.includes('waterZ: WATER_VIS') && src.includes('const WATER_VIS = WATER + 0.55;'), 'nado pelo nível desenhado da água');
  assert.ok(src.includes('Math.round(14 * veg); i++) { // arbustos') && src.includes('sc = 1.15 + rng() * 0.95'), 'arbustos maiores e em dobro');
});

test('rodada 18: casas com interior, empenas e telhado que some ao entrar', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(src.includes('U.prism = (() => {'), 'prisma das empenas');
  const h = src.slice(src.indexOf('function house(P, C, cx, cz, w, d, h, wall, roof, alt, chim)'), src.indexOf('const fenceRow'));
  assert.ok(h.includes('DW = 1.6') && h.includes('// folha da porta aberta para fora'), 'vão de porta e folha aberta');
  assert.ok(h.includes("box('#6b4e34', 0, 0.05, 0,") && h.includes('coll(bedA, bedB') && h.includes('// boca da lareira'), 'piso, cama com colisão e lareira');
  assert.ok(h.includes('U.prism, wall') && h.includes('roofOut.push({ parts: R'), 'empenas e telhado em malha própria');
  assert.ok(!h.includes('circBox(C, cx, cz, w + 0.4, d + 0.4)'), 'colisão não é mais a caixa maciça');
  assert.ok(src.includes('r.mesh.visible = !inn;') && src.includes('if (indoor && !firstPerson && !camDebug)'), 'telhado some dentro e câmera sobe');
});

test('rodada 19: mapa inteiro renderizado (horizonte, florestas e água distantes, névoa longe)', () => {
  const src = fs.readFileSync(path.join(root, 'web3d', 'main3d.js'), 'utf8');
  assert.ok(src.includes('new THREE.PerspectiveCamera(55, 1, 0.3, 560)'), 'câmera desenha longe');
  assert.ok(src.includes('function rebuildFar()') && src.includes('// buraco: chunk detalhado já desenha'), 'anel de terreno distante com buraco nos chunks carregados');
  assert.ok(src.includes('const farTree = [') && src.includes('vnoise(x / 55, z / 55, SEED + 5)'), 'florestas distantes pela mesma densidade');
  assert.ok(src.includes('const farWater = ') && src.includes('updateFar();'), 'água distante e atualização no laço');
  assert.ok(src.includes('const FAR_FOG = { verylow: 110, low: 160, medium: 210, high: 260 }') && src.includes('(FAR_FOG[qState.profile] || FAR_FOG.medium) * fogK'), 'névoa termina longe por perfil');
});
