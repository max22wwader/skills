// Aetherion 3D (identificadores internos mantêm o nome Aethelgard): protótipo jogável (three.js + motor de src/). Tudo procedural: sem texturas, sem sombras por padrão.
// Convenção: o motor é 2D (x, y em metros); no mundo 3D, y do motor = eixo z do three. Altura (y do three) vem do terreno.
// REGRA PROVISÓRIA DAS MAGIAS (a confirmar): o herói começa com APENAS 3 magias básicas de grau 1 (as únicas de grau 1 em data/spells.json, de elementos diferentes):
//   SPELL_001 Lança Solar (fogo), SPELL_002 Maré Cortante (água) e SPELL_006 Corte de Vácuo (ar). Não existe magia de Natureza/Terra de grau 1 (as mais baixas são de grau 2).
//   Cada magia exige nível mínimo = 3 x grau (grau 2 = nível 6, 3 = 9, 4 = 12, 5 = 15, 6 = 18, 7 = 21). Ao subir de nível, as que passam a valer são destravadas, ganham toast e entram na hotbar (teclas 1-9, máx. 9);
//   as destravadas além do 9º slot ficam no Grimório (aba do painel I). Magias bloqueadas aparecem só no Grimório, com o nível exigido. O domínio (maestria) do elemento sobe para o grau da magia destravada, se maior que 5.
//   Salvo em `discovered` do save (SPELL_*), junto com o estado do mapa de src/worldMap.js (STRUCT_*, REGION_*, EXPL:<linha>:<a>-<b>,..., MSEEN:/MCOLL:/MDISC: e filtros MAPF:); src/save.js só guarda strings ali.
// Notificações (toasts): sem registro de ações na tela; só item ganho/coletado, erros, nível, magia destravada e missão aceita/concluída; cada uma fica 2 s e some com fade curto (máx. 3 empilhadas).
(function () {
  'use strict';
  const W = window;
  const Combat = require('./combat'), St = require('./statuses'), Sm = require('./summons'), Anim = require('./animation'), Cam = require('./camera'),
    Input = require('./input'), Device = require('./device'), Quality = require('./quality'), Env = require('./environment'), Chr = require('./character'),
    Save = require('./save'), Store = require('./storage'), Pos = require('./position'), Wind = require('./wind'), Tgt = require('./targeting'),
    Prog = require('./progression'), Inv = require('./inventory'), Econ = require('./economy'), Surv = require('./survival'), Rep = require('./reputation'), Q = require('./quests'), QJ = require('./questJournal'), Ui = require('./inventoryUi'), SB = require('./spellbookUi'), WM = require('./worldMap'), VA = require('./vegetationAnim'), KM = require('./kaelModel'), TM = require('./terrainMoves');

  // ---------- regras do jogo puras (sem DOM/WebGL; expostas em AETH_ENGINE.Game para teste) ----------
  // Fórmula PROVISÓRIA dos atributos de Kael (protótipo 3D). O nível 99 reproduz o herói fixo de antes (900 PV, 500 mana, 62 ataque/magia, 22 defesa).
  //   efetivo(N) = N-1 até o nível 100; acima disso cresce devagar (99 + 8*log2(N/100)) para o nível 10000 não gerar números absurdos.
  //   PV = 120 + 8*efetivo + 10*(vitalidade-5)   | mana = 80 + 4,3*efetivo + 5*(sabedoria-5) | ataque = 14 + 0,5*efetivo + 1*(força-5)
  //   magia = 14 + 0,5*efetivo + 1*(inteligência-5) | defesa = 6 + 0,16*efetivo + 0,5*(resistência-5) | velocidade = 12 + 0,1*(agilidade-5)
  //   Os outros atributos (destreza, percepção, espírito, sorte) ainda não alteram nenhum número.
  const effLevel = (L) => (L <= 100 ? L - 1 : 99 + 8 * Math.log2(L / 100));
  const XP_RATE = 1; // PROVISÓRIO do protótipo: multiplica o XP de monsterXp (a curva 100 x nível exigiria 25 lobos só para o nível 2). Use 1 para a curva original.
  function heroStats(level, attrs) {
    const e = effLevel(Math.max(1, level)), a = attrs || {}, d = (k) => (Number.isFinite(a[k]) ? a[k] : Prog.BASE_ATTRIBUTE) - Prog.BASE_ATTRIBUTE;
    return {
      hp: Math.round(120 + 8 * e + 10 * d('vitality')), mana: Math.round(80 + 4.3 * e + 5 * d('wisdom')),
      attack: Math.round(14 + 0.5 * e + d('strength')), defense: Math.round(6 + 0.16 * e + 0.5 * d('resistance')),
      magic: Math.round(14 + 0.5 * e + d('intelligence')), speed: Math.round((12 + 0.1 * d('agility')) * 10) / 10,
    };
  }
  // Estamina ("energia física") — PROVISÓRIO, só em execução (não entra no save). Base 100 (+2 por ponto de agilidade acima de 5).
  //   correr -12/s | regen +18/s após 1 s sem gastar | zerar = exausto até 25% | pular -8 | dash -25 (mínimo 25) | dash 0,22 s, ~5 m, recarga 0,8 s, i-frames 0,2 s
  const ST = { RUN_COST: 12, REGEN: 18, REGEN_DELAY: 1, JUMP_COST: 8, DASH_COST: 25, EXHAUST_RECOVER: 0.25, SPRINT_MULT: 1.6, DASH_TIME: 0.22, DASH_DIST: 5, DASH_CD: 0.8, DASH_IFRAMES: 0.2 };
  const staminaMax = (attrs) => 100 + 2 * Math.round((attrs && Number.isFinite(attrs.agility) ? attrs.agility : 5) - 5);
  function createStamina(max) { return { max: max || 100, cur: max || 100, idle: 0, exhausted: false }; }
  function spendStamina(st, n) { if (st.cur < n) return false; st.cur -= n; st.idle = 0; return true; }
  // wantSprint: Shift segurado E movendo. Retorna true se está correndo neste passo.
  function stepStamina(st, dt, wantSprint) {
    let sprinting = false;
    if (st.exhausted && st.cur >= st.max * ST.EXHAUST_RECOVER) st.exhausted = false;
    if (wantSprint && !st.exhausted && st.cur > 0) {
      sprinting = true; st.cur = Math.max(0, st.cur - ST.RUN_COST * dt); st.idle = 0;
      if (st.cur <= 0) { st.exhausted = true; sprinting = false; }
    } else { st.idle += dt; if (st.idle >= ST.REGEN_DELAY) st.cur = Math.min(st.max, st.cur + ST.REGEN * dt); }
    return sprinting;
  }
  // Rotina dos NPCs (data/npcs.json): chuva tem prioridade; manhã 5-12 h, tarde 12-18 h, noite o resto.
  function routineSlot(hour, weather) {
    if (weather === 'rain' || weather === 'storm') return 'chuva';
    const h = ((hour % 24) + 24) % 24;
    return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite';
  }
  const isDay = (hour) => hour >= 6 && hour < 19;
  // Magias iniciais e destravamento por nível (ver cabeçalho). spells: lista de { id, grade }.
  const STARTER_SPELLS = ['SPELL_001', 'SPELL_002', 'SPELL_006'], LEVEL_PER_GRADE = 3, HOTBAR_MAX = 9;
  const spellMinLevel = (sp) => LEVEL_PER_GRADE * sp.grade;
  function unlockedSpellIds(level, spells, have) { // mantém a ordem de `have` (iniciais primeiro) e acrescenta as novas por grau, depois id
    const out = []; const seen = new Set();
    for (const id of STARTER_SPELLS.concat(have || [])) if (!seen.has(id) && spells.some((s) => s.id === id)) { seen.add(id); out.push(id); }
    const more = spells.filter((s) => !seen.has(s.id) && level >= spellMinLevel(s)).sort((a, b) => a.grade - b.grade || (a.id < b.id ? -1 : 1));
    for (const s of more) out.push(s.id);
    return out;
  }
  // Mapa: células de 16 m guardadas como inteiros; salvas como linhas de texto "EXPL:<iz>:<a>-<b>,<a>-<b>" (cada par é uma faixa de ix).
  const EXP_CELL = 16, EXP_OFF = 32768, ekey = (ix, iz) => (iz + EXP_OFF) * 65536 + (ix + EXP_OFF), ekx = (k) => (k % 65536) - EXP_OFF, ekz = (k) => Math.floor(k / 65536) - EXP_OFF;
  function packExplored(keys) {
    const rows = new Map();
    for (const k of keys) { const z = ekz(k); (rows.get(z) || rows.set(z, []).get(z)).push(ekx(k)); }
    const out = [];
    for (const [z, xs] of [...rows.entries()].sort((a, b) => a[0] - b[0])) {
      xs.sort((a, b) => a - b); const runs = []; let a = xs[0], b = xs[0];
      for (let i = 1; i < xs.length; i++) { if (xs[i] === b + 1) b = xs[i]; else { runs.push(a + '-' + b); a = b = xs[i]; } }
      runs.push(a + '-' + b); out.push('EXPL:' + z + ':' + runs.join(','));
    }
    return out;
  }
  function unpackExplored(lines, cb) {
    for (const ln of lines || []) {
      const m = /^EXPL:(-?\d+):(.+)$/.exec(String(ln)); if (!m) continue; const z = Number(m[1]);
      for (const r of m[2].split(',')) { const p = /^(-?\d+)-(-?\d+)$/.exec(r); if (!p) continue; const a = Number(p[1]), b = Number(p[2]); for (let x = a; x <= b && x - a < 4096; x++) cb(x, z); }
    }
  }
  // Preço de loja em cobre (data/npcs.json: price em moeda de items.json).
  const coinCopper = (cur) => (cur === 'ITEM_COIN_GOLD' ? Econ.COPPER_PER_GOLD : cur === 'ITEM_COIN_SILVER' ? Econ.COPPER_PER_SILVER : 1);
  const shopPrice = (e) => Math.max(1, Math.round(e.price * coinCopper(e.currency)));
  // Módulos do motor expostos (testes sem WebGL e depuração).
  W.AETH_ENGINE = { Combat, Statuses: St, Summons: Sm, Animation: Anim, Camera: Cam, Input, Device, Quality, Environment: Env, Character: Chr, Save, Storage: Store, Position: Pos,
    Progression: Prog, Inventory: Inv, Economy: Econ, Survival: Surv, Reputation: Rep, Quests: Q, QuestJournal: QJ, InventoryUi: Ui, SpellbookUi: SB, Wind, Targeting: Tgt, WorldMap: WM, Game: { ST, staminaMax, createStamina, spendStamina, stepStamina, heroStats, effLevel, routineSlot, isDay, shopPrice, XP_RATE, STARTER_SPELLS, HOTBAR_MAX, spellMinLevel, unlockedSpellIds, packExplored, unpackExplored, ekey } };
  if (W.AETH_TEST || typeof document === 'undefined') return;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RM = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- banco de dados (bundle) ----------
  const B = W.AETH_BUNDLE, tb = B.tables, meta = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(tb.items), relics: asMap(tb.relics), spells: asMap(tb.spells), monsters: asMap(tb.monsters), elements: asMap(tb.elements), recipes: asMap(tb.recipes), factions: asMap(tb.factions), currencies: asMap(tb.currencies), deities: asMap(tb.deities), quests: asMap(tb.quests), endings: asMap(tb.endings),
      npcs: asMap(tb.npcs), structures: asMap(tb.structures), fauna: asMap(tb.fauna), magic: asMap(tb.magic_constructions) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { categories: meta.spell_categories || [], mastery_grades: Object.keys(tb.mastery_grades).sort().map((k) => tb.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }, recipes: { services: Object.keys(meta.services || {}).map((k) => meta.services[k]) },
    },
  };
  const AURA_WINDOW = meta.reaction_window_seconds || 5;
  const ecolor = (id) => ((tb.elements[id] || {}).color) || '#b3aca0';
  const ename = (id) => ((tb.elements[id] || {}).name) || id;

  // Ícones dos elementos (mesmos glifos da versão 2D).
  const G = {
    physical: '<path d="M5 19 19 5M14 4h6v6M7 17l-3 3M6 14l4 4"/>', fire: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-10z"/>',
    water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>', ice: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    electric: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>', earth: '<path d="M3 19 9 8l4 7 3-5 5 9z"/>', air: '<path d="M3 8h11a3 3 0 1 0-3-3M3 13h16a3 3 0 1 1-3 3M3 18h8"/>',
    nature: '<path d="M5 19C5 10 11 5 20 4c0 9-5 15-14 15zM5 19 13 11"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    dark: '<path d="M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z"/>', spirit: '<path d="M12 3c-4 0-6 3-6 7v10l3-2 3 2 3-2 3 2V10c0-4-2-7-6-7zM9.5 10h.01M14.5 10h.01"/>',
    arcane: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z"/>', blood: '<path d="M12 3s5 5.5 5 10a5 5 0 0 1-10 0c0-4.5 5-10 5-10zM10 14a2 2 0 0 0 2 2"/>',
    sound: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', time: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    gravity: '<circle cx="12" cy="9" r="5"/><path d="M12 16v6M9 19l3 3 3-3"/>', crystal: '<path d="M12 2l6 7-6 13L6 9zM6 9h12M12 2v20"/>',
    dream: '<path d="M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1A4 4 0 0 1 17 17zM9 21h.01M13 21h.01M17 21h.01"/>', void: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    astral: '<path d="m12 2 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17l-5.9 3.2 1.2-6.6L2.5 9l6.6-.9z"/>',
  };
  const glyph = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[String(id).replace('ELEM_', '').toLowerCase()] || '<path d="M12 3l9 9-9 9-9-9z"/>'}</svg>`;

  // ---------- dispositivo, qualidade e renderer ----------
  // Permissions Policy (ex.: WebView, content:// no Android) pode bloquear navigator.getGamepads e lançar SecurityError: sem gamepad, não derruba o jogo.
  const hasGamepadSafe = () => { try { return !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)); } catch (e) { return false; } };
  let rafTicks = 0; // diagnóstico: quantos frames o navegador de fato entregou
  const devInfo = () => ({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints || 0, width: W.innerWidth, height: W.innerHeight, pixelRatio: W.devicePixelRatio || 1, deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency, hasGamepad: hasGamepadSafe() });
  const device = Device.detectDevice(devInfo());
  const capAuto = (s) => (s.auto && s.profile === 'high' ? { ...s, profile: 'medium' } : s); // automático nunca passa de média (PC fraco primeiro)
  let qState = capAuto(Quality.autoProfile(device));
  // 'verylow' (Muito baixa) só existe aqui: src/quality.js não a conhece (params cai em 'medium'), então os parâmetros vêm de 'low' reduzidos.
  const qpar = (pf) => (pf === 'verylow' ? { ...Quality.params('low'), maxParticles: 40, vegetationDensity: 0.15, drawDistance: 30 } : Quality.params(pf));
  const lowish = () => qState.profile === 'low' || qState.profile === 'verylow';
  let qParams = qpar(qState.profile);
  const canvas = $('aeth3d-canvas');
  let renderer;
  function showNoGL(msg) {
    $('loading').hidden = true; $('hud').hidden = true;
    if (msg) $('noglMsg').textContent = msg;
    $('nogl').hidden = false;
  }
  try {
    // Sem MSAA (custa caro em GPU integrada): no perfil alto o pixel ratio vai a 1,5 (supersampling), nos demais a resolução dinâmica suaviza.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    if (!renderer.getContext()) throw new Error('sem contexto');
  } catch (err) {
    showNoGL('Não foi possível iniciar o WebGL neste dispositivo (' + (err && err.message ? err.message : 'erro desconhecido') + ').');
    W.AETH3D = { ok: false, reason: 'webgl' };
    return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap; // sombras só no perfil alto (ver applyShadows)

  // Perfis visuais (complementam src/quality.js). radius = raio de chunks (32 m); pr = [mín, máx, inicial] do pixel ratio da resolução dinâmica.
  // verylow: sem grama/flores/folhas/capa de tecido/criaturas com esqueleto, árvores só como props mesclados, terreno com malha mais grossa (seg), chunks raio 1, só FogExp2 barato, sem chuva desenhada.
  const PROF = {
    verylow: { radius: 1, pr: [0.35, 0.75, 0.5], tex: 64, grass: 0, flowers: 0, trees: 0.4, shadows: false, light: false, seg: 10 },
    low: { radius: 1, pr: [0.5, 1, 0.75], tex: 128, grass: 100, flowers: 8, trees: 0.55, shadows: false, light: false },
    medium: { radius: 2, pr: [0.6, 1, 1], tex: 256, grass: 160, flowers: 14, trees: 0.8, shadows: false, light: false },
    high: { radius: 3, pr: [0.6, 1.5, 1], tex: 256, grass: 240, flowers: 24, trees: 1, shadows: true, light: true },
  };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 560); // rodada 19: horizonte distante (antes 300)
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x8a6a45, 1.6);
  const sun = new THREE.DirectionalLight(0xffe2a0, 2.4);
  scene.add(hemi, sun, sun.target);
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -22; sun.shadow.camera.right = 22; sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22; sun.shadow.camera.near = 1; sun.shadow.camera.far = 150; sun.shadow.bias = -0.0008;
  const horCol = new THREE.Color('#ffe2a8'), topCol = new THREE.Color('#3d78cf');
  scene.fog = new THREE.FogExp2(horCol, 0.03); // névoa fria do artbook: horizonte azul-acinzentado no dia, quente só no entardecer
  renderer.setClearColor(horCol);
  const litMats = []; // materiais iluminados: recompilam quando sombras/luz do cajado ligam ou desligam
  const lit = (m) => { litMats.push(m); return m; };

  let chunkRadius = PROF[qState.profile].radius;
  let prCur = PROF[qState.profile].pr[2];
  let resScale = null; // configuração 'Resolução' do menu: null = dinâmica; número = fração fixa do máximo do aparelho
  const prRange = () => { const P = PROF[qState.profile].pr, dpr = W.devicePixelRatio || 1, mx = qState.profile === 'high' ? P[1] : Math.max(P[0], Math.min(P[1], dpr)); if (resScale !== null) { const v = Math.max(0.35, Math.round(mx * resScale * 20) / 20); return [v, v]; } return [P[0], mx]; };
  let fovBase = 55, sprintK = 0;
  // ---------- pixel art (rodada 13, visual padrão) ----------
  // A cena é desenhada num render target de resolução baixa (pixel de 2 px no celular, ~200 px no lado menor) e um passe final
  // aplica tone mapping + sRGB, reduz a paleta com pontilhado Bayer 4x4 e escreve no canvas, que o CSS amplia sem suavizar.
  // A HUD é HTML e continua nítida. Shaders próprios sem chunks de cor (partículas, estrelas, folhas) saem um pouco mais claros neste modo.
  let pixelArt = false; // padrão volta à resolução cheia (pedido do usuário após ver no PC); pixel art fica no menu
  let smokeFx = null; // fumaça (rodada 14); criada depois da cena, usada aqui no resize
  const pixSize = () => Math.max(2, Math.round(Math.min(W.innerWidth, W.innerHeight) / 360)); // ~360 px no lado menor (antes 200: granulado no PC)
  const pix = { rt: null, scene: new THREE.Scene(), mat: new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uLevels: { value: 16 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform float uLevels;varying vec2 vUv;'
      + 'float b2(vec2 a){a=floor(a);return fract(a.x/2.0+a.y*a.y*0.75);}'
      + 'float b4(vec2 a){return b2(0.5*a)*0.25+b2(a);}'
      + 'void main(){gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
      + 'float d=b4(gl_FragCoord.xy)-0.5;gl_FragColor.rgb=clamp(floor(gl_FragColor.rgb*uLevels+0.5+d*0.45)/uLevels,0.0,1.0);}',
    depthTest: false, depthWrite: false,
  }) };
  { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pix.mat); q.frustumCulled = false; pix.scene.add(q); }
  function ensurePix(lw, lh) {
    if (!pix.rt) { pix.rt = new THREE.WebGLRenderTarget(lw, lh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false }); pix.mat.uniforms.tDiffuse.value = pix.rt.texture; }
    else if (pix.rt.width !== lw || pix.rt.height !== lh) pix.rt.setSize(lw, lh);
  }
  function resize() {
    const w = W.innerWidth, h = W.innerHeight, r = prRange();
    canvas.classList.toggle('pix', pixelArt);
    if (pixelArt) {
      const ps = pixSize(), lw = Math.max(1, Math.ceil(w / ps)), lh = Math.max(1, Math.ceil(h / ps));
      renderer.setPixelRatio(1); renderer.setSize(lw, lh, false); ensurePix(lw, lh);
    } else {
    prCur = clamp(prCur, r[0], r[1]);
    renderer.setPixelRatio(prCur);
    renderer.setSize(w, h, false);
    }
    camera.aspect = w / h; fovBase = w / h < 1 ? 72 : 55; camera.fov = fovBase + 7 * sprintK; camera.updateProjectionMatrix();
    if (particles) particles.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (smokeFx) smokeFx.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  // Resolução dinâmica: ajusta o pixel ratio por FPS médio (janelas de 0,8 s, passos de 0,05, com histerese e recuo exponencial para não oscilar).
  const dr = { acc: 0, n: 0, hold: 2.5, back: 6, since: 0, lock: false };
  function dynamicRes(dt) {
    if (dr.lock || pixelArt) return; // pixel art: resolução fixa pelo tamanho do pixel
    dr.acc += dt; dr.n++; dr.hold -= dt; dr.since += dt;
    if (dr.acc < 0.8) return;
    const fps = dr.n / dr.acc; dr.acc = 0; dr.n = 0;
    const r = prRange(); let next = prCur;
    if (fps < 40 && prCur > r[0] + 0.01) {
      next = Math.max(r[0], Math.round(prCur * clamp(Math.sqrt(fps / 46), 0.78, 0.97) * 20) / 20);
      if (next >= prCur) next = Math.max(r[0], prCur - 0.05);
      if (dr.since < 5) dr.back = Math.min(40, dr.back * 2); // desceu logo depois de subir: espera mais para tentar subir de novo
      dr.hold = dr.back; dr.since = 0;
    } else if (fps > 56 && dr.hold <= 0 && prCur < r[1] - 0.01) {
      next = Math.min(r[1], Math.round((prCur + 0.05) * 20) / 20); dr.since = 0; dr.hold = 1.5;
    } else if (dr.since > 30) dr.back = Math.max(6, dr.back / 2);
    if (Math.abs(next - prCur) > 0.001) { prCur = next; resize(); }
  }

  // ---------- ruído determinístico (semente de src/environment.js) ----------
  const env = Env.createEnvironment({ seed: 20260518, dayLength: 600, startHour: 9 });
  const SEED = env.seed | 0;
  function hash2(ix, iz, s) { let h = (Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(s | 0, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function vnoise(x, z, s) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, s), b = hash2(ix + 1, iz, s), c = hash2(ix, iz + 1, s), d = hash2(ix + 1, iz + 1, s);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  const WATER = -3.6;
  let slideVel = { x: 0, y: 0 }; // velocidade do deslize em declive (src/terrainMoves.js)
  const SITES = []; // plataformas das estruturas: o terreno é aplainado em volta delas ({ x, z, y, r0, r1, r1sq })
  function groundY(x, z) {
    let h = rawY(x, z);
    for (let i = 0; i < SITES.length; i++) {
      const st = SITES[i], dx = x - st.x, dz = z - st.z, d2 = dx * dx + dz * dz;
      if (d2 >= st.r1sq) continue;
      const d = Math.sqrt(d2), k = d <= st.r0 ? 1 : 1 - smooth(0, 1, (d - st.r0) / (st.r1 - st.r0));
      h += (st.y - h) * k;
    }
    return h;
  }
  function rawY(x, z) {
    const n = vnoise(x / 220, z / 220, SEED) * 0.5 + vnoise(x / 90, z / 90, SEED + 1) * 0.32 + vnoise(x / 34, z / 34, SEED + 2) * 0.14 + vnoise(x / 12, z / 12, SEED + 3) * 0.04;
    let h = (n - 0.5) * 46;
    if (h < -2.2) h = -2.2 + (h + 2.2) * 0.35;
    const k = clamp((Math.hypot(x, z) - 10) / 28, 0, 1), s = k * k * (3 - 2 * k);
    return h * s + 0.6 * (1 - s);
  }
  const BIOME0 = vnoise(0, 0, SEED + 9);
  const biomeAt = (x, z) => vnoise(x / 260, z / 260, SEED + 9) - BIOME0 + 0.5; // <0.33 cinzas, meio verde, >0.66 vale dourado
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Trilhas de terra: uma leste-oeste que passa pelo acampamento e uma norte-sul. Retorna a distância (m) à trilha mais próxima.
  const pathD = (x, z) => Math.min(Math.abs(z - (2.4 + 7 * Math.sin(x * 0.03 + 0.2))), Math.abs(x - (-3 + 9 * Math.sin(z * 0.026 + 2.1)))) * 0.95;
  const CAMP = { x: 7, z: -0.5 }, RUIN = { x: -13, z: -8 };
  // ---------- estruturas (data/structures.json): posições determinísticas e terreno aplainado ----------
  // Cada STRUCT_* ganha um local fixo (anel de distância por região, sítio mais plano de até 160 candidatos). Tamanho visual = tamanho do JSON limitado por tipo.
  // Distâncias do ponto inicial (m): Vale Dourado 52-110 (vilarejo/estalagem/aprisco/monólito), Encosta 110-190, as demais regiões bem mais longe (teste com teleport).
  const strHash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
  const RING = { REGION_VALE_DOURADO: [52, 110, 0.15], REGION_ENCOSTA_DAS_CINZAS: [115, 190, 2.4], REGION_FERROPROFUNDO: [230, 300, 3.9], REGION_PANTANO_DAS_VOZES_ESQUECIDAS: [330, 390, 5.2], REGION_AURORA_PARTIDA: [410, 470, 0.9], REGION_CORACAO_DE_NYXALIA: [490, 560, 1.9], REGION_SAVANA_DE_YSMARA: [580, 650, 3.1], REGION_DESERTO_DE_MALAKOR: [670, 740, 4.5] };
  const VIS_MAX = { vilarejo: [34, 28, 8], fortaleza: [38, 30, 16], templo: [26, 26, 10], tumba: [44, 44, 18], ruina: [26, 26, 12], caverna: [24, 22, 9], lago: [34, 26, 1], curral: [22, 20, 3], torre: [10, 10, 14], forja: [14, 11, 8], ponte: [24, 4, 2] };
  const STRUCTS = [], STRUCT_BY_ID = new Map(), STRUCT_CHUNK = new Map();
  (function placeStructures() {
    const CSZ = 32, byRegion = {};
    for (const def of Object.values(tb.structures)) (byRegion[def.region] = byRegion[def.region] || []).push(def);
    for (const [reg, list] of Object.entries(byRegion)) {
      const ring = RING[reg] || [800, 900, 0], n = list.length;
      list.forEach((def, i) => {
        const cap = VIS_MAX[def.kind] || [30, 30, 14], vx = Math.min(def.size.x, cap[0]), vd = Math.min(def.size.y, cap[1]), vh = Math.min(def.size.z, cap[2]), R = 0.5 * Math.hypot(vx, vd);
        let best = null, bestS = 1e9;
        for (let k = 0; k < 160; k++) {
          const hs = strHash(def.id), a = ring[2] + i * (6.283 / Math.max(n, 3)) * 0.9 + (hash2(hs, k, SEED + 91) - 0.5) * (1.1 + k * 0.03), rr = ring[0] + (ring[1] - ring[0]) * ((i + hash2(hs, k + 50, SEED + 92) * 0.8) / n);
          const x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = rawY(x, z);
          if (y < WATER + 2.2 || y > 9) continue;
          if (Math.hypot(x - CAMP.x, z - CAMP.z) < R + 12 || Math.hypot(x - RUIN.x, z - RUIN.z) < R + 14 || Math.hypot(x, z - 4) < R + 14) continue;
          if (STRUCTS.some((o) => Math.hypot(o.x - x, o.z - z) < o.R + R + 10)) continue;
          let sl = 0; for (let j = 0; j < 8; j++) sl = Math.max(sl, Math.abs(rawY(x + Math.cos(j * 0.785) * R, z + Math.sin(j * 0.785) * R) - y));
          if (sl < bestS) { bestS = sl; best = { x, z, y }; }
        }
        if (!best) return; // sem sítio válido: estrutura omitida (não acontece com a semente atual)
        const st = { def, id: def.id, x: best.x, z: best.z, y: best.y, vx, vd, vh, R, cx: Math.floor(best.x / CSZ), cz: Math.floor(best.z / CSZ) };
        STRUCTS.push(st); STRUCT_BY_ID.set(def.id, st);
        SITES.push({ x: st.x, z: st.z, y: st.y, r0: R + 2.5, r1: R + 11, r1sq: (R + 11) * (R + 11) });
        const k = st.cx + ',' + st.cz; (STRUCT_CHUNK.get(k) || STRUCT_CHUNK.set(k, []).get(k)).push(st);
      });
    }
  })();
  function structNear(x, z, m) {
    for (let i = 0; i < STRUCTS.length; i++) { const s = STRUCTS[i], dx = x - s.x, dz = z - s.z, r = s.R + 2 + m; if (dx * dx + dz * dz < r * r) return true; }
    return false;
  }
  const nearLandmark = (x, z, m) => Math.hypot(x - CAMP.x, z - CAMP.z) < 6 + m || Math.hypot(x - RUIN.x, z - RUIN.z) < 8 + m || structNear(x, z, m);
  const cTmp = new THREE.Color();
  const C_UNDER = new THREE.Color('#3d5a2c');
  const C_ASH = new THREE.Color('#8f8c86'), C_GREEN = new THREE.Color('#6fa44a'), C_GREEN2 = new THREE.Color('#4d8a3e'), C_GOLD = new THREE.Color('#cdb256'), C_SAND = new THREE.Color('#d3c087'), C_WET = new THREE.Color('#6d604a'), C_ROCK = new THREE.Color('#8d8a85'), C_SNOW = new THREE.Color('#eef0f6'), C_DIRT = new THREE.Color('#a07f55');
  const _grey = new THREE.Color(); // cinza de referência para dessaturar grama, terra e estruturas
  function terrainColor(x, z, h, out) {
    const bm = biomeAt(x, z);
    out.copy(C_GREEN).lerp(C_ASH, 1 - smooth(0.25, 0.42, bm)).lerp(C_GOLD, smooth(0.58, 0.74, bm));
    const pv = vnoise(x / 13, z / 13, SEED + 30);
    out.multiplyScalar(0.8 + pv * 0.36);
    if (pv < 0.38) out.lerp(C_GREEN2, (0.38 - pv) * 1.6 * (bm > 0.4 ? 1 : 0.4));
    if (h > 6) out.lerp(C_ROCK, smooth(6, 10, h));
    if (h > 13) out.lerp(C_SNOW, smooth(13, 17, h));
    if (h < WATER + 1.1) out.lerp(h < WATER ? C_WET : C_SAND, smooth(WATER + 1.1, WATER + 0.2, h));
    const pm = smooth(3.4, 1.4, pathD(x, z)) * (0.7 + 0.3 * vnoise(x / 5, z / 5, SEED + 31));
    if (pm > 0.01 && h > WATER + 0.9) out.lerp(C_DIRT, pm);
    else if (h > WATER + 1.1 && h < 6) out.lerp(C_UNDER, 0.3); // grama cheia: chão sob a grama em verde escuro, frestas não parecem terra
    out.multiplyScalar(0.94 + hash2(Math.floor(x * 0.5), Math.floor(z * 0.5), SEED + 4) * 0.12);
    { const L = out.r * 0.3 + out.g * 0.59 + out.b * 0.11; out.lerp(_grey.setRGB(L, L, L), 0.3); } // artbook: grama e terra dessaturadas
    return out;
  }
  // Textura procedural do terreno (canvas, sem arquivos): manchas, tufos, terra e pedrinhas. Ladrilha sem emendas e é multiplicada pela cor de vértice (bioma).
  function makeTerrainTex(size) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'), rng = Env.mulberry32(0x7e44a1), S = size, k = S / 256;
    g.fillStyle = '#e4e4e0'; g.fillRect(0, 0, S, S);
    const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy); };
    for (let i = 0; i < 46; i++) { // manchas largas de tom
      const x = rng() * S, y = rng() * S, r = (18 + rng() * 38) * k, l = rng() < 0.5 ? 'rgba(255,255,250,0.35)' : 'rgba(150,150,140,0.25)';
      wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, l); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); });
    }
    g.lineCap = 'round';
    for (let i = 0; i < 520; i++) { // folhas de grama
      const x = rng() * S, y = rng() * S, a = -1.57 + (rng() - 0.5) * 1.1, l = (3 + rng() * 5) * k;
      g.strokeStyle = rng() < 0.55 ? 'rgba(120,125,105,0.32)' : 'rgba(255,255,235,0.4)'; g.lineWidth = Math.max(1, 1.2 * k);
      wrap((ox, oy) => { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); });
    }
    for (let i = 0; i < 70; i++) { // terra e pedrinhas
      const x = rng() * S, y = rng() * S, r = (1.2 + rng() * 2.6) * k;
      wrap((ox, oy) => {
        g.fillStyle = 'rgba(96,84,66,0.28)'; g.beginPath(); g.ellipse(x + ox, y + oy + r * 0.35, r * 1.2, r * 0.7, 0, 0, 6.3); g.fill();
        g.fillStyle = rng() < 0.5 ? 'rgba(255,252,240,0.7)' : 'rgba(196,190,176,0.75)'; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, 0, 0, 6.3); g.fill();
      });
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
    return tex;
  }
  let terrainTex = null, terrainTexSize = 0;
  const TEX_M = 14; // metros por ladrilho da textura

  // ---------- geometria baked (vértices coloridos) ----------
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _col = new THREE.Color();
  function bake(parts, desat) { // desat: 0..1, dessatura as cores das partes (estruturas)
    const P = [], C = [];
    for (const [g, col, p, s, r] of parts) {
      const gg = g.index ? g.toNonIndexed() : g.clone();
      _e.set(...(r || [0, 0, 0])); _q.setFromEuler(_e); _v3.set(...p); _s3.set(...(s || [1, 1, 1]));
      gg.applyMatrix4(_m4.compose(_v3, _q, _s3));
      const pos = gg.attributes.position.array; _col.set(col);
      if (desat) { const L = _col.r * 0.3 + _col.g * 0.59 + _col.b * 0.11; _col.lerp(_grey.setRGB(L, L, L), desat); }
      for (let i = 0; i < pos.length; i += 3) { P.push(pos[i], pos[i + 1], pos[i + 2]); C.push(_col.r, _col.g, _col.b); }
      gg.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const U = { box: new THREE.BoxGeometry(1, 1, 1), ico: new THREE.IcosahedronGeometry(0.5, 1), ico0: new THREE.IcosahedronGeometry(0.5, 0), cone: new THREE.ConeGeometry(0.5, 1, 5), cone4: new THREE.ConeGeometry(0.5, 1, 4), cone6: new THREE.ConeGeometry(0.5, 1, 6), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 5), cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6), cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), dodeca: new THREE.DodecahedronGeometry(0.5, 0), octa: new THREE.OctahedronGeometry(0.5, 0), tetra: new THREE.TetrahedronGeometry(0.5, 0) };
  const vcMat = () => lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  // prisma triangular (empena + sótão): triângulo base 1 x altura 1 em x-y, de y=0 a 1, estendido em z de -0,5 a 0,5; faces nos dois sentidos
  U.prism = (() => {
    const A = [-0.5, 0, 0.5], B = [0.5, 0, 0.5], T = [0, 1, 0.5], A2 = [-0.5, 0, -0.5], B2 = [0.5, 0, -0.5], T2 = [0, 1, -0.5];
    const tris = [[A, B, T], [B2, A2, T2], [A2, A, T], [A2, T, T2], [B, B2, T2], [B, T2, T]], v = [];
    for (const t of tris) { v.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  })();

  // ---------- geometria das estruturas (low-poly, uma malha por estrutura; colisão = círculos que cobrem a caixa) ----------
  // O motor de colisão (src/character.js) só conhece círculos: cada caixa vira uma fileira de círculos (circBox).
  function circBox(C, cx, cz, w, d) {
    const r = Math.max(0.4, Math.min(w, d) / 2), n = Math.max(1, Math.ceil(Math.max(w, d) / (r * 1.6)));
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) - 0.5; if (w >= d) C.push([cx + t * (w - 2 * r), cz, r]); else C.push([cx, cz + t * (d - 2 * r), r]); }
  }
  const WALLS = ['#a89574', '#b8a07a', '#9c8a6c'], ROOFS = ['#8f4a36', '#7a5236', '#5f5a55'];
  // casa de telhado de duas águas; alt = 1 gira a cumeeira; chim = chaminé de pedra com fumaça (rodada 14)
  // Rodada 18 (casas com interior): paredes com espessura e vão de porta, piso, cama, mesa, banco, barril e lareira sob a chaminé;
  // empenas (prisma) fecham o telhado; telhado + sótão vão para roofOut (malha própria que some quando o Kael entra).
  // Moldura local: a = ao longo da fachada da porta (largura W), b = profundidade (D), porta em b = +D/2, cumeeira ao longo de b.
  let smokeOut = null; // emissores de fumaça [x, y, z] locais da estrutura em geração (genStruct)
  let glowOut = null; // peças que brilham (fogo da lareira) da estrutura em geração
  let roofOut = null; // [{ parts, x0, x1, z0, z1 }] telhados das casas da estrutura em geração (genStruct)
  function house(P, C, cx, cz, w, d, h, wall, roof, alt, chim) {
    const rh = Math.min(w, d) * 0.38, ex = 0.45, t = 0.22, DW = 1.6, DH = 2.1;
    const W = alt ? d : w, D = alt ? w : d;
    const at = (a, b) => (alt ? [cx + b, cz + a] : [cx + a, cz + b]);
    const box = (col, a, y, b, sa, sy, sb, list) => { const [x, z] = at(a, b); (list || P).push([U.box, col, [x, y, z], alt ? [sb, sy, sa] : [sa, sy, sb]]); };
    const coll = (a, b, sa, sb) => { const [x, z] = at(a, b); circBox(C, x, z, alt ? sb : sa, alt ? sa : sb); };
    // paredes (fundo, laterais e frente com vão de porta + verga)
    const sideL = (W - DW) / 2;
    box(wall, 0, h / 2, -D / 2 + t / 2, W, h, t); coll(0, -D / 2 + t / 2, W, t);
    for (const sg of [-1, 1]) { box(wall, sg * (W / 2 - t / 2), h / 2, 0, t, h, D); coll(sg * (W / 2 - t / 2), 0, t, D); }
    for (const sg of [-1, 1]) { box(wall, sg * (DW / 2 + sideL / 2), h / 2, D / 2 - t / 2, sideL, h, t); coll(sg * (DW / 2 + sideL / 2), D / 2 - t / 2, sideL, t); }
    box(wall, 0, (DH + h) / 2, D / 2 - t / 2, DW, h - DH, t);
    box('#3d2c20', 0, DH + 0.06, D / 2 + 0.02, DW + 0.2, 0.12, 0.06); // verga de madeira
    box('#4a3322', DW / 2 + 0.05, DH / 2, D / 2 + 0.45, 0.08, DH, 0.85); // folha da porta aberta para fora
    box('#d9c8a0', W * 0.3, h * 0.6, D / 2 + 0.02, 0.7, 0.7, 0.04); box('#d9c8a0', -W * 0.3, h * 0.6, -D / 2 - 0.02, 0.7, 0.7, 0.04); // janelas
    // interior: piso, cama, mesa, banco, barril e lareira (sob a chaminé)
    box('#6b4e34', 0, 0.05, 0, W - 2 * t, 0.1, D - 2 * t);
    const bedA = -W / 2 + t + 0.6, bedB = -D / 2 + t + 1.05;
    box('#7a5a3c', bedA, 0.25, bedB, 1.1, 0.4, 2.0); box('#c9b99a', bedA, 0.5, bedB + 0.05, 1.0, 0.14, 1.85); box('#e8e0cc', bedA, 0.62, bedB - 0.7, 0.8, 0.12, 0.35); coll(bedA, bedB, 1.1, 2.0);
    const tbA = -W * 0.08, tbB = D * 0.14;
    box('#8a6440', tbA, 0.78, tbB, 1.2, 0.08, 0.8); for (const [la, lb] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) box('#5a4030', tbA + la, 0.37, tbB + lb, 0.08, 0.74, 0.08);
    box('#6a4a30', tbA + 0.95, 0.45, tbB, 0.45, 0.08, 0.45); box('#5a4030', tbA + 0.95, 0.2, tbB, 0.08, 0.4, 0.08); coll(tbA, tbB, 1.2, 0.8);
    { const [x, z] = at(-W / 2 + t + 0.5, D / 2 - t - 0.55); P.push([U.cyl8, '#6a4a30', [x, 0.45, z], [0.7, 0.9, 0.7]], [U.cyl8, '#3a2a1e', [x, 0.92, z], [0.72, 0.05, 0.72]]); C.push([x, z, 0.4]); }
    if (chim) {
      const ka = W * 0.22, kb = -D / 2 + t + 0.5, top = h + rh + 0.9, [kx, kz] = at(ka, kb); // lareira e chaminé encostadas na parede do fundo
      P.push([U.box, '#6a625a', [kx, (h + top) / 2, kz], [0.7, top - h, 0.7]], [U.box, '#4f4943', [kx, top + 0.06, kz], [0.85, 0.12, 0.85]]);
      P.push([U.box, '#6a625a', [kx, 0.5, kz], [1.1, 1.0, 1.0]], [U.box, '#6a625a', [kx, h / 2 + 0.5, kz], [0.75, h - 1, 0.75]]);
      box('#1c1612', ka, 0.38, kb + 0.42, 0.6, 0.5, 0.25); // boca da lareira
      if (glowOut) { const [fx, fz] = at(ka, kb + 0.6); glowOut.push([U.cone6, '#ff7a2a', [fx, 0.3, fz], [0.3, 0.42, 0.3]], [U.cone6, '#ffcf5a', [fx, 0.24, fz], [0.16, 0.28, 0.16]]); } // fogo à frente da boca da lareira
      C.push([kx, kz, 0.6]);
      if (smokeOut) smokeOut.push([kx, top + 0.15, kz]);
    }
    // vigas de madeira nas duas fachadas (sem a viga do meio sobre a porta)
    for (const sg of [-1, 1]) {
      box('#4a3322', 0, h - 0.25, sg * (D / 2 + 0.03), W + 0.06, 0.16, 0.06);
      if (sg < 0) box('#4a3322', 0, h * 0.5, -D / 2 - 0.03, W + 0.06, 0.16, 0.06);
      for (const f of [-0.35, 0.35]) box('#4a3322', f * W, h / 2, sg * (D / 2 + 0.03), 0.14, h, 0.06);
    }
    // telhado + empenas + sótão: malha própria (some quando o Kael entra)
    const R = [];
    { const th = Math.atan2(rh, W / 2), L = Math.hypot(W / 2, rh) + ex;
      if (!alt) R.push([U.box, roof, [cx - w / 4, h + rh / 2, cz], [L, 0.18, d + ex], [0, 0, th]], [U.box, roof, [cx + w / 4, h + rh / 2, cz], [L, 0.18, d + ex], [0, 0, -th]]);
      else R.push([U.box, roof, [cx, h + rh / 2, cz - d / 4], [w + ex, 0.18, L], [-th, 0, 0]], [U.box, roof, [cx, h + rh / 2, cz + d / 4], [w + ex, 0.18, L], [th, 0, 0]]); }
    R.push(alt ? [U.prism, wall, [cx, h, cz], [d, rh, w], [0, Math.PI / 2, 0]] : [U.prism, wall, [cx, h, cz], [w, rh, d]]);
    R.push([U.box, roof, [cx, h + rh + 0.12, cz], alt ? [w + ex, 0.12, 0.2] : [0.2, 0.12, d + ex]]); // cumeeira de telha
    R.push([U.box, '#5a4030', [cx, h - 0.06, cz], [w - 0.1, 0.12, d - 0.1]]); // forro (some junto)
    if (roofOut) roofOut.push({ parts: R, x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });
    else P.push(...R);
  }
  const fenceRow = (P, C, x0, z0, x1, z1, g0, g1) => { // cerca: postes a cada ~2,2 m e duas travessas; (g0..g1) em 0..1 abre uma passagem
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 2.2)), ang = Math.atan2(x1 - x0, z1 - z0), seg = L / n;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (!(t > g0 && t < g1)) { P.push([U.cyl, '#6a4a30', [x, 0.7, z], [0.2, 1.4, 0.2]]); C.push([x, z, 0.3]); }
      const tm = (i + 0.5) / n;
      if (i < n && !(tm > g0 && tm < g1)) { const mx = x + (x1 - x0) / n * 0.5, mz = z + (z1 - z0) / n * 0.5; P.push([U.box, '#7a5a3c', [mx, 0.5, mz], [0.08, 0.1, seg], [0, ang, 0]], [U.box, '#7a5a3c', [mx, 1.0, mz], [0.08, 0.1, seg], [0, ang, 0]]); }
    }
  };
  function genStruct(st) {
    const P = [], G = [], C = [], S = [], RF = [], k = st.def.kind, w = st.vx, d = st.vd, h = st.vh, rng = Env.mulberry32(strHash(st.id));
    smokeOut = S; roofOut = RF; glowOut = G;
    const STONE = '#8d8a84', STONE2 = '#6f6d68', WOOD = '#7a5a3c';
    const fire = (x, z, s) => { G.push([U.cone6, '#ff6a1a', [x, 0.5 * s, z], [0.5 * s, 1.0 * s, 0.5 * s]], [U.cone6, '#ffcf5a', [x, 0.35 * s, z], [0.28 * s, 0.7 * s, 0.28 * s]]); };
    const ring = (x, z, r, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; P.push([U.dodeca, i % 2 ? '#8b8882' : '#a29e95', [x + Math.cos(a) * r, 0.14, z + Math.sin(a) * r], [0.4, 0.3, 0.38], [0, a, 0]]); } };
    switch (k) {
      case 'vilarejo': {
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, cx = Math.cos(a) * w * 0.37, cz = Math.sin(a) * d * 0.37; house(P, C, cx, cz, 6 + rng() * 2, 5 + rng() * 1.5, 3.2 + rng() * 0.8, WALLS[i % 3], ROOFS[i % 3], i % 2, i % 3 !== 2); } // 4 de 6 casas com chaminé
        P.push([U.cyl8, STONE, [0, 0.5, 0], [1.9, 1.0, 1.9]], [U.cyl8, '#2a3a4a', [0, 0.95, 0], [1.4, 0.1, 1.4]], [U.box, WOOD, [-0.95, 1.5, 0], [0.14, 1.6, 0.14]], [U.box, WOOD, [0.95, 1.5, 0], [0.14, 1.6, 0.14]], [U.box, ROOFS[1], [0, 2.4, 0], [2.4, 0.16, 1.2]]); C.push([0, 0, 1.15]);
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.5; P.push([U.ico0, '#d6b44e', [Math.cos(a) * w * 0.2, 0.5, Math.sin(a) * d * 0.2 + 2], [1.4, 1.0, 1.4]]); }
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.8, x = Math.cos(a) * 8.5, z = Math.sin(a) * 7; P.push([U.cyl, WOOD, [x, 1.1, z], [0.14, 2.2, 0.14]]); G.push([U.octa, '#ffb44a', [x, 2.35, z], [0.3, 0.4, 0.3]]); C.push([x, z, 0.25]); }
        break;
      }
      case 'estalagem': house(P, C, 0, 0, w * 0.7, d * 0.7, Math.max(4.5, h * 0.55), '#b09a76', ROOFS[0], 0); P.push([U.box, STONE, [w * 0.2, 5.4, -d * 0.12], [1.0, 3, 1.0]], [U.cyl, WOOD, [w * 0.45, 1.3, d * 0.5], [0.15, 2.6, 0.15]], [U.box, '#c9a35a', [w * 0.45, 2.3, d * 0.5], [1.1, 0.6, 0.1]]); G.push([U.octa, '#ffb44a', [-w * 0.2, 1.8, d * 0.35 + 0.1], [0.4, 0.5, 0.2]]); C.push([w * 0.45, d * 0.5, 0.3]); S.push([w * 0.2, 7.05, -d * 0.12]); break; // fumaça da chaminé de pedra
      case 'curral': {
        const hw = w / 2, hd = d / 2;
        fenceRow(P, C, -hw, -hd, hw, -hd, -1, -1); fenceRow(P, C, -hw, -hd, -hw, hd, -1, -1); fenceRow(P, C, hw, -hd, hw, hd, -1, -1); fenceRow(P, C, -hw, hd, hw, hd, 0.36, 0.64);
        house(P, C, -hw * 0.45, -hd * 0.55, 7, 4, 2.6, '#a38c66', '#7a5236', 0);
        P.push([U.box, '#d6b44e', [hw * 0.5, 0.35, -hd * 0.5], [2.4, 0.7, 1.2]], [U.cyl6, '#6b5039', [hw * 0.4, 0.3, hd * 0.2], [0.8, 0.4, 0.8]]);
        break;
      }
      case 'ruina': case 'templo': {
        const big = k === 'templo', n = big ? 6 : 4;
        P.push([U.box, STONE, [0, 0.15, 0], [w, 0.3, d]], [U.box, '#7b7870', [0, 0.4, 0], [w * 0.85, 0.2, d * 0.85]]);
        if (big) P.push([U.box, STONE, [0, 0.8, 0], [w * 0.7, 0.4, d * 0.7]], [U.box, '#9a968c', [0, 1.2, 0], [w * 0.5, 0.4, d * 0.5]]);
        for (let i = 0; i < n; i++) { const x = (i % (n / 2) / (n / 2 - 1) - 0.5) * w * 0.7, z = (i < n / 2 ? -1 : 1) * d * 0.32, ph = big ? h * 0.85 : h * (0.4 + (i % 3) * 0.25); P.push([U.cyl8, '#a09c92', [x, 0.5 + ph / 2, z], [1.1, ph, 1.1]], [U.box, '#8f8b82', [x, 0.5, z], [1.5, 0.35, 1.5]]); C.push([x, z, 0.8]); if (big) P.push([U.box, '#8f8b82', [x, 0.5 + ph + 0.2, z], [1.5, 0.4, 1.5]]); }
        if (big) P.push([U.box, '#97938a', [0, h + 0.2, -d * 0.32], [w * 0.8, 0.7, 1.6]], [U.box, '#97938a', [0, h + 0.2, d * 0.32], [w * 0.8, 0.7, 1.6]]); else P.push([U.box, '#97938a', [0, h * 0.7, -d * 0.32], [w * 0.7, 0.8, 1.0], [0, 0, 0.05]]);
        for (let i = 0; i < 8; i++) P.push([U.dodeca, i % 3 ? '#8b877f' : '#a39f95', [(rng() - 0.5) * w * 0.8, 0.45, (rng() - 0.5) * d * 0.8], [0.9, 0.6, 0.8], [rng(), rng() * 3, 0]]);
        // coluna caída, musgo nas bases e lajes rachadas: a ruína deixa de ser caixa lisa
        if (!big) P.push([U.cyl8, '#a09c92', [w * 0.22, 0.42, d * 0.36], [0.9, 0.9, 2.2], [0, 0.5, Math.PI / 2]], [U.ico0, '#5f8a42', [-w * 0.3, 0.42, -d * 0.2], [1.6, 0.14, 1.3]], [U.ico0, '#5f8a42', [w * 0.12, 0.4, d * 0.1], [1.2, 0.12, 1.0]], [U.box, '#6f6d68', [w * 0.05, 0.36, -d * 0.05], [1.3, 0.06, 0.9], [0, 0.3, 0]]);
        if (!big) { G.push([U.octa, '#ff8a3a', [0, 1.6, 0], [0.3, 0.46, 0.12]]); P.push([U.box, '#6b6963', [0, 1.0, 0], [0.9, 1.4, 0.5]]); C.push([0, 0, 0.7]); }
        break;
      }
      case 'torre': {
        const r = Math.max(2.4, w * 0.42);
        P.push([U.cyl8, '#8a8680', [0, h / 2, 0], [r * 2, h, r * 2]], [U.cyl8, '#77736d', [0, h + 0.4, 0], [r * 2.4, 0.8, r * 2.4]]);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; P.push([U.box, '#8a8680', [Math.cos(a) * r * 1.1, h + 1.2, Math.sin(a) * r * 1.1], [0.9, 0.9, 0.9], [0, -a, 0]]); }
        P.push([U.box, '#3d2c20', [0, 1.1, r], [1.2, 2.2, 0.2]], [U.box, '#4a4640', [0, h * 0.6, r * 0.98], [0.5, 1.0, 0.1]]); G.push([U.octa, '#ffb44a', [0, h + 1.6, 0], [0.5, 0.8, 0.5]]); C.push([0, 0, r + 0.2]); break;
      }
      case 'acampamento': {
        for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.4, x = Math.cos(a) * w * 0.32, z = Math.sin(a) * d * 0.32; P.push([U.cone4, ['#a8956b', '#8f7a58', '#9a7e5c'][i], [x, 1.1, z], [3.0, 2.2, 3.0], [0, a + 0.8, 0]], [U.box, '#4b3a28', [x + Math.cos(a) * 1.0, 0.7, z + Math.sin(a) * 1.0], [0.9, 1.3, 0.1], [0, -a, 0]]); C.push([x, z, 1.5]); }
        ring(0, 0, 0.8, 9); P.push([U.cyl6, '#4d3524', [0.2, 0.2, 0.1], [0.14, 1.0, 0.14], [0, 1, 1.45]], [U.cyl6, '#5a4130', [-2.2, 0.22, 0.6], [0.38, 1.8, 0.38], [0, 0.4, Math.PI / 2]]); fire(0, 0, 0.9); C.push([0, 0, 0.9]); break;
      }
      case 'fogueira': ring(0, 0, 0.9, 8); P.push([U.cyl6, '#4d3524', [0.1, 0.2, 0], [0.14, 1.0, 0.14], [0, 1, 1.45]], [U.cyl6, '#2c2724', [0, 0.04, 0], [1.4, 0.08, 1.4]]); fire(0, 0, 0.8); C.push([0, 0, 0.8]); break;
      case 'forja': {
        house(P, C, 0, 0, w * 0.75, d * 0.7, Math.max(4, h * 0.6), '#7c7770', '#55524f', 0);
        P.push([U.box, STONE2, [w * 0.2, h * 0.9, -d * 0.1], [1.3, h * 1.1, 1.3]], [U.box, '#2b2b2f', [w * 0.5, 0.45, d * 0.35], [1.4, 0.9, 0.8]], [U.box, '#4a4a50', [w * 0.5, 1.0, d * 0.35], [1.8, 0.2, 0.9]]); G.push([U.ico0, '#ff6a1a', [-w * 0.3, 0.7, d * 0.38], [1.0, 0.7, 0.8]]); C.push([w * 0.5, d * 0.35, 0.8]); break;
      }
      case 'caverna': {
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 3.6 - 0.2 + Math.PI * 0.15, r = w * 0.34; P.push([U.dodeca, i % 2 ? '#7d7a74' : '#6b6963', [Math.cos(a) * r, 1.2 + (i % 3) * 0.9, -Math.abs(Math.sin(a)) * d * 0.3 - 1], [4 + rng() * 2, 3.2 + rng() * 2.5, 4 + rng() * 2], [rng(), rng() * 6, rng()]]); }
        P.push([U.box, '#121014', [0, 1.8, -d * 0.1], [3.6, 3.6, 2.4]], [U.box, '#4a4640', [-2.2, 1.9, -d * 0.1 + 0.6], [0.5, 3.8, 0.6]], [U.box, '#4a4640', [2.2, 1.9, -d * 0.1 + 0.6], [0.5, 3.8, 0.6]], [U.box, '#4a4640', [0, 3.9, -d * 0.1 + 0.6], [5, 0.5, 0.6]]);
        circBox(C, -w * 0.28, -d * 0.2, w * 0.3, 4); circBox(C, w * 0.28, -d * 0.2, w * 0.3, 4); circBox(C, 0, -d * 0.36, w * 0.4, 3); break;
      }
      case 'lago': P.push([U.cyl8, '#cfe8f6', [0, 0.05, 0], [w, 0.12, d]], [U.cyl8, '#eaf4fb', [0, 0.12, 0], [w * 0.7, 0.06, d * 0.7]]); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; P.push([U.dodeca, '#a8b0b8', [Math.cos(a) * w * 0.52, 0.3, Math.sin(a) * d * 0.52], [1.4, 0.9, 1.2], [0, a, 0]]); } break;
      case 'ponte': {
        for (let i = 0; i < Math.floor(w / 0.6); i++) P.push([U.box, WOOD, [-w / 2 + 0.3 + i * 0.6, 0.35, 0], [0.5, 0.1, 2.0]]);
        for (const sz of [-1, 1]) { P.push([U.box, '#a8956b', [0, 1.1, sz * 1.0], [w, 0.06, 0.06]]); for (let i = 0; i <= 6; i++) P.push([U.cyl, WOOD, [-w / 2 + (i / 6) * w, 0.7, sz * 1.0], [0.12, 1.1, 0.12]]); }
        break;
      }
      case 'cabana': house(P, C, 0, 0, w * 0.8, d * 0.75, 3.1, '#8a7656', '#6b8a3a', 0); P.push([U.box, STONE, [w * 0.25, 4, -d * 0.1], [0.8, 2.2, 0.8]], [U.cyl6, '#6b5039', [w * 0.55, 0.4, d * 0.4], [1.2, 0.8, 1.2]]); G.push([U.octa, '#8aff9a', [-w * 0.2, 1.5, d * 0.38 + 0.1], [0.3, 0.4, 0.2]]); S.push([w * 0.25, 5.25, -d * 0.1]); break;
      case 'tumba': P.push([U.box, '#c9b27a', [0, h * 0.2, 0], [w, h * 0.4, d]], [U.box, '#d3bd86', [0, h * 0.55, 0], [w * 0.7, h * 0.3, d * 0.7]], [U.box, '#dcc790', [0, h * 0.82, 0], [w * 0.4, h * 0.26, d * 0.4]], [U.box, '#1a1612', [0, 1.4, d / 2 + 0.05], [2.4, 2.8, 0.2]]); G.push([U.octa, '#ffcf5a', [0, h + 0.3, 0], [0.6, 0.9, 0.6]]); circBox(C, 0, 0, w, d); break;
      case 'ermida': house(P, C, 0, 0, w * 0.7, d * 0.7, 4, '#d9d3c4', '#7c8fb0', 0); P.push([U.cone4, '#7c8fb0', [0, 7.0, 0], [2.4, 3.4, 2.4], [0, 0.78, 0]]); G.push([U.octa, '#9fe0ff', [0, 8.9, 0], [0.4, 0.7, 0.4]], [U.octa, '#9fe0ff', [0, 1.6, d * 0.35 + 0.1], [0.5, 0.8, 0.2]]); break;
      case 'fortaleza': {
        const hw = w / 2, hd = d / 2, wh = Math.max(4, h * 0.55);
        const wall = (x, z, ww, dd) => { P.push([U.box, '#7d7a74', [x, wh / 2, z], [ww, wh, dd]], [U.box, '#6b6963', [x, wh + 0.4, z], [ww + 0.4, 0.8, dd + 0.4]]); circBox(C, x, z, ww, dd); };
        wall(0, -hd, w, 2); wall(-hw, 0, 2, d); wall(hw, 0, 2, d); wall(-hw * 0.6 - 1.5, hd, hw * 0.8, 2); wall(hw * 0.6 + 1.5, hd, hw * 0.8, 2);
        for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [-hw * 0.2, hd], [hw * 0.2, hd]]) { P.push([U.cyl8, '#76736d', [x, h / 2, z], [4.4, h, 4.4]], [U.cone, '#3f3a40', [x, h + 1.6, z], [5.2, 3.2, 5.2]]); C.push([x, z, 2.3]); }
        P.push([U.box, '#5c5760', [0, h * 0.6, -hd * 0.3], [w * 0.3, h * 1.2, d * 0.25]]); G.push([U.octa, '#b05cff', [0, h * 1.3, -hd * 0.3], [0.9, 1.4, 0.9]]); circBox(C, 0, -hd * 0.3, w * 0.3, d * 0.25); break;
      }
      default: P.push([U.box, STONE, [0, h / 2, 0], [w, h, d]]); circBox(C, 0, 0, w, d);
    }
    smokeOut = null; roofOut = null; glowOut = null;
    return { P, G, C, S, RF };
  }
  const glowMatS = new THREE.MeshBasicMaterial({ vertexColors: true });

  // Modelos de adereço pré-cozidos (posições + cores base + marca de "copa" que recebe o tom da árvore) e carimbados por chunk numa malha única.
  function tpl(parts) {
    const P = [], C = [], F = [];
    for (const [g, col, p, s, r, flag] of parts) {
      const gg = g.index ? g.toNonIndexed() : g.clone();
      _e.set(...(r || [0, 0, 0])); _q.setFromEuler(_e); _v3.set(...p); _s3.set(...(s || [1, 1, 1]));
      gg.applyMatrix4(_m4.compose(_v3, _q, _s3));
      const pos = gg.attributes.position.array; _col.set(col);
      for (let i = 0; i < pos.length; i += 3) { P.push(pos[i], pos[i + 1], pos[i + 2]); C.push(_col.r, _col.g, _col.b); F.push(flag ? 1 : 0); }
      gg.dispose();
    }
    return { p: new Float32Array(P), c: new Float32Array(C), f: new Uint8Array(F), n: F.length };
  }
  // Rodada 16: árvore seca retorcida (sem folhas, casca escura) e peças de ruína (parede quebrada, coluna com tambor caído, arco com a viga tombada).
  const DEAD_PARTS = (v) => [
    [U.cyl, '#4a423b', [0, 1.4, 0], [0.3, 2.8, 0.3], [0, 0, 0.06 * (v ? -1 : 1)]],
    [U.cyl, '#4a423b', [0.45, 2.3, 0], [0.13, 1.4, 0.13], [0, 0, -1.0]], [U.cyl, '#4a423b', [-0.45, 2.0 + v * 0.3, 0.15], [0.12, 1.2, 0.12], [0.2, 0, 1.0]],
    [U.cyl, '#4a423b', [0.1, 3.1, -0.35], [0.1, 1.2, 0.1], [0.9, 0, 0.15]], [U.cyl, '#554c44', [0.95, 2.95, 0], [0.07, 0.8, 0.07], [0, 0, -0.4]],
    [U.cyl, '#554c44', [-0.85, 2.6 + v * 0.3, 0.2], [0.06, 0.7, 0.06], [0, 0, 0.5]], [U.cyl, '#554c44', [0.15, 3.6, 0.25], [0.06, 0.8, 0.06], [-0.5, 0, -0.2]],
  ].concat(v ? [[U.cyl, '#3f3832', [0.2, 0.25, 0.5], [0.12, 0.6, 0.12], [1.2, 0.5, 0]]] : []);
  const T = {
    dead: [0, 1].map((v) => tpl(DEAD_PARTS(v))),
    ruinWall: tpl([[U.box, '#8d8a84', [0, 0.9, 0], [3.2, 1.8, 0.6], null, 1], [U.box, '#7d7a73', [-0.9, 2.0, 0], [1.3, 0.5, 0.6], null, 1], [U.box, '#a19e96', [0.4, 1.85, 0], [0.8, 0.3, 0.62], [0, 0, 0.15], 1],
      [U.dodeca, '#8b877f', [1.9, 0.2, 0.4], [0.7, 0.45, 0.6], [0.3, 0.4, 0], 1], [U.dodeca, '#a39f95', [-1.8, 0.18, -0.5], [0.55, 0.4, 0.5], [0, 1, 0.2], 1], [U.ico0, '#5f7a42', [0.3, 0.1, 0.55], [1.2, 0.3, 0.6]]]),
    ruinCol: tpl([[U.cyl8, '#a09c92', [0, 1.2, 0], [0.75, 2.4, 0.75], null, 1], [U.box, '#8f8b82', [0, 0.15, 0], [1.05, 0.3, 1.05], null, 1], [U.box, '#8f8b82', [0, 2.45, 0], [0.95, 0.2, 0.95], [0, 0.3, 0.1], 1],
      [U.cyl8, '#a09c92', [1.0, 0.32, 0.4], [0.7, 1.5, 0.7], [1.5, 0.6, 0], 1], [U.dodeca, '#8b877f', [-0.7, 0.2, 0.5], [0.5, 0.35, 0.5], null, 1]]),
    ruinArch: tpl([[U.box, '#9a968e', [-1.3, 1.4, 0], [0.7, 2.8, 0.7], null, 1], [U.box, '#9a968e', [1.3, 1.1, 0], [0.7, 2.2, 0.7], null, 1], [U.box, '#8a877f', [-0.45, 2.95, 0], [2.2, 0.45, 0.7], [0, 0, -0.12], 1],
      [U.box, '#8a877f', [1.6, 0.2, 0.9], [1.3, 0.4, 0.6], [0, 0.5, 0.08], 1], [U.dodeca, '#a39f95', [0.2, 0.2, -0.7], [0.6, 0.4, 0.5], null, 1], [U.ico0, '#5f7a42', [-1.3, 0.1, 0.5], [1.0, 0.25, 0.6]]]),
    round: [0, 1].map((v) => tpl([
      [U.cyl, '#6a4a34', [0, 0.6, 0], [0.34, 1.2, 0.34]],
      [U.ico0, '#c9c9c9', [0, 1.75, 0], [2.5 + v * 0.3, 1.5, 2.5 + v * 0.3], [0.2, 0.4 * v, 0], 1],
      [U.ico0, '#e2e2e2', [0.12, 2.65, 0.05], [2.0 + v * 0.2, 1.4, 2.0 + v * 0.2], [0.1, 1.1, 0.15], 1],
      [U.ico0, '#ffffff', [-0.05, 3.5, 0], [1.3, 1.1, 1.3], [0, 2.1, 0], 1],
    ])),
    pine: [0, 1].map((v) => tpl([
      [U.cyl, '#5d4232', [0, 0.6, 0], [0.3, 1.2, 0.3]],
      [U.cone, '#bdbdbd', [0, 1.9, 0], [2.3, 1.6 + v * 0.2, 2.3], [0, 0.3, 0], 1],
      [U.cone, '#d6d6d6', [0, 2.8, 0], [1.9, 1.5, 1.9], [0, 0.9, 0], 1],
      [U.cone, '#ececec', [0, 3.65, 0], [1.5, 1.4, 1.5], [0, 0.2, 0], 1],
      [U.cone, '#ffffff', [0, 4.45, 0], [0.95, 1.3, 0.95], [0, 0.6, 0], 1],
    ])),
    bare: tpl([
      [U.cyl, '#5c5249', [0, 1.5, 0], [0.26, 3.0, 0.26]],
      [U.cyl, '#5c5249', [0.55, 2.7, 0], [0.12, 1.5, 0.12], [0, 0, -0.9]],
      [U.cyl, '#5c5249', [-0.5, 2.4, 0.1], [0.11, 1.3, 0.11], [0, 0, 0.9]],
      [U.cyl, '#5c5249', [0.05, 3.4, -0.4], [0.1, 1.1, 0.1], [0.8, 0, 0.1]],
      [U.cyl, '#6a5f54', [0.1, 3.8, 0.1], [0.08, 0.9, 0.08], [0, 0, -0.2]],
    ]),
    bush: tpl([[U.ico0, '#d4d4d4', [0, 0.4, 0], [1.1, 0.8, 1.0], [0, 0.5, 0], 1], [U.ico0, '#f2f2f2', [0.35, 0.3, 0.2], [0.75, 0.6, 0.7], [0, 1.3, 0], 1]]),
    rock: [0, 1].map((v) => tpl([[U.dodeca, '#8d8a84', [0, 0.28, 0], [1.6 + v * 0.3, 1.0, 1.4], [0, v, 0.1], 1], [U.ico0, '#6f6d68', [0.5, 0.17, 0.3], [0.8, 0.6, 0.8], [0, 0.4, 0], 1], [U.ico0, '#a19e96', [-0.5, 0.12, -0.2], [0.55, 0.4, 0.5], [0.3, 0, 0], 1]])),
  };
  const SCR_N = 90000, sP = new Float32Array(SCR_N * 3), sC = new Float32Array(SCR_N * 3); let sN = 0;
  function stamp(t, x, y, z, sx, sy, sz, ry, tr, tg, tb) {
    if (sN + t.n > SCR_N) return;
    const c = Math.cos(ry), s = Math.sin(ry), n = t.n, p = t.p, col = t.c, f = t.f;
    for (let i = 0, o = sN * 3; i < n; i++, o += 3) {
      const i3 = i * 3, px = p[i3] * sx, pz = p[i3 + 2] * sz;
      sP[o] = x + px * c + pz * s; sP[o + 1] = y + p[i3 + 1] * sy; sP[o + 2] = z - px * s + pz * c;
      if (f[i]) { sC[o] = col[i3] * tr; sC[o + 1] = col[i3 + 1] * tg; sC[o + 2] = col[i3 + 2] * tb; } else { sC[o] = col[i3]; sC[o + 1] = col[i3 + 1]; sC[o + 2] = col[i3 + 2]; }
    }
    sN += n;
  }
  function flushStamp() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sP.slice(0, sN * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(sC.slice(0, sN * 3), 3));
    geo.computeBoundingSphere(); sN = 0; return geo;
  }
  const propMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const terrainMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true }));
  // paleta de copas (albedo): oliva, floresta, verde-dourado, verde profundo; ashes = acinzentado; vale = dourado/âmbar
  const hexA = (arr) => arr.map((h) => new THREE.Color(h));
  const LEAF = { green: hexA(['#8c9a3c', '#3f8a3a', '#9db83f', '#2f7040']), ash: hexA(['#6f7c62', '#5d6a55', '#7c826a', '#6a7360']), gold: hexA(['#d3a53c', '#c4822f', '#a9b640', '#e0b84a']), pine: hexA(['#2f6a48', '#3d7a4a', '#27583f', '#4a8450']) };

  // ---------- vento global (src/wind.js) e vegetação viva (web3d/lib/foliage-*.js): grama, flores, árvores por partes, folhas e pólen ----------
  const AF = W.AethFoliage, AL = W.AethLib;
  const windMgr = new Wind.WindManager({ seed: SEED, direction: 0.6, weather: 'clear' });
  const fwind = new AF.Wind(THREE, { angle: 0.6, strength: 0.4, gust: 0.4, turbulence: 0.2 });
  fwind.params.externalScale = 0.13; // m/s do WindManager (clima limpo ~4) -> força da vegetação (~0,5)
  // eixos: vegetação usa (x, altura, z) e o WindManager (x, y horizontal, z altura)
  fwind.external = { sample(x, y, z, t) { const v = windMgr.sample(x, z, y, t); return { x: v.x, y: v.z, z: v.y }; } };
  // Orçamento por qualidade. grassD = lâminas por m² | trees = árvores por partes vivas ao mesmo tempo (as demais continuam como props mescladas) | treeLod = distâncias dos LODs.
  const FQ = {
    verylow: { grassD: 0, grassSeg: 1, grassDist: 8, flowers: 0, trees: 0, treeNear: 0, treeLod: [5, 10], leaves: 0, pollen: 0, none: true },
    low: { grassD: 3.2, grassSeg: 2, grassDist: 30, flowers: 26, trees: 3, treeNear: 18, treeLod: [5, 10], leaves: 0, pollen: 0 },
    medium: { grassD: 5, grassSeg: 3, grassDist: 44, flowers: 44, trees: 8, treeNear: 32, treeLod: [11, 26], leaves: 50, pollen: 80 },
    high: { grassD: 9, grassSeg: 5, grassDist: 64, flowers: 90, trees: 14, treeNear: 50, treeLod: [20, 44], leaves: 120, pollen: 180 },
  };
  let VG = null; // { grass, flowers, particles, trees:{slots, models}, fq }
  let windBiome = 'campo';
  function syncWind() { // clima/ambiente (src/environment.js) -> WindManager -> vegetação, capa e partículas
    const ew = env.wind || {};
    windMgr.setConditions({ direction: Number.isFinite(ew.direction) ? ew.direction : undefined, strength: Number.isFinite(ew.strength) ? ew.strength : undefined, weather: env.weather, storm: env.weather === 'storm', biome: windBiome });
    const s = windMgr.strengthAt(0);
    fwind.params.gust = clamp(0.25 + s * 0.9, 0.2, 1.2); fwind.params.turbulence = clamp(0.12 + s * 0.35 + (env.weather === 'storm' ? 0.3 : 0), 0.1, 0.9);
  }
  // grama em tufos orgânicos (ruído, não grade): manchas densas e clareiras, em vez de fileiras regulares (artbook, rodada 5)
  const grassClump = (x, z) => 0.7 + 0.3 * smooth(0.3, 0.7, vnoise(x / 7, z / 7, SEED + 77)); // grama cheia: tufos variam a densidade, sem clareiras (antes 0,2..1)
  const vegMask = (x, z, h) => (h < WATER + 0.8 || h > 8.5 ? 0 : pathD(x, z) < 1.7 || structNear(x, z, -1) || Math.hypot(x - CAMP.x, z - CAMP.z) < 2.2 ? 0 : 1);
  // Rodada 15 (referência: grama alta e escura dos lados da trilha): altura 1,25x a ~1,95x por tufos de ruído, mais alta na beira da trilha.
  const grassTall = (x, z) => 1.25 + 0.35 * vnoise(x / 9, z / 9, SEED + 41) + 0.35 * smooth(4.5, 1.9, pathD(x, z));
  const grassBiome = (x, z) => { const b = biomeAt(x, z); return b < 0.35 ? 'forest' : b > 0.65 ? 'desert' : 'meadow'; };
  function setupVegetation() {
    if (VG) disposeVegetation();
    const fq = FQ[qState.profile], q = qState.profile;
    const grass = new AF.Grass(THREE, fwind, { quality: q === 'verylow' ? 'low' : q, density: fq.grassD, segments: fq.grassSeg, chunkSize: 16, maxDist: fq.grassDist, heightAt: groundY,
      maskAt: (x, z) => vegMask(x, z, groundY(x, z)) * grassClump(x, z), biomeAt: grassBiome, seed: SEED & 0xffff,
      heightMul: grassTall, tone: 0.82, extraDry: 0.12, widthMul: 1.7 }); // grama alta, cheia (lâminas mais largas), mais escura e com palha
    scene.add(grass.group);
    const flowers = new AF.Flowers(THREE, fwind, { quality: q === 'verylow' ? 'low' : q, maxDist: fq.grassDist + 10 }); scene.add(flowers.group);
    // pólen só em médio/alto; folhas e pétalas soltas vêm de src/vegetationAnim.js (limite por perfil, animação só até 25 m de Kael)
    const particles = fq.pollen ? new AF.Particles(THREE, fwind, { radius: 22, leaves: 0, pollen: fq.pollen, groundAt: groundY, seed: 7 }) : null;
    if (particles) scene.add(particles.group);
    fwind.pushRise = 1 / VA.GRASS_RISE_TAU; fwind.pushFall = 1 / VA.GRASS_RETURN_TAU; // grama: dobra rápida, retorno em ~0,6 s
    const fallR = makeFallRender(Math.max(1, VA.leafCap(q)));
    scene.add(fallR.points);
    VG = { grass, flowers, particles, fq, trees: setupTreePool(fq), tT: 0, fall: new VA.FoliageFall(VA.leafCap(q)), fallR, fallT: 0 };
    for (const ch of chunks.values()) addVegChunk(ch);
  }
  function disposeVegetation() {
    for (const ch of [...chunks.values()]) removeVegChunk(ch);
    scene.remove(VG.grass.group); VG.grass.dispose(); scene.remove(VG.flowers.group);
    for (const g of Object.values(VG.flowers.geoms)) g.dispose(); for (const m of Object.values(VG.flowers.mats)) m.dispose();
    if (VG.particles) { scene.remove(VG.particles.group); VG.particles.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    scene.remove(VG.fallR.points); VG.fallR.g.dispose(); VG.fallR.mat.dispose();
    for (const sl of VG.trees.slots) { scene.remove(sl.obj.group); sl.obj.dispose(); sl.leafMat.dispose(); }
    VG = null;
  }
  const FLOWER_BY = [['daisy', 'bluebell'], ['daisy', 'lily'], ['arcane', 'daisy']]; // [espécie barata, espécie detalhada (só em qualidade alta)]
  function addVegChunk(ch) {
    if (!VG || ch.gm) return;
    if (VG.fq.none) { ch.gm = []; ch.fm = []; return; } // Muito baixa: sem grama nem flores
    const cs = CS, x0 = ch.cx * cs, z0 = ch.cz * cs;
    ch.gm = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) ch.gm.push(VG.grass._buildChunk(ch.cx * 2 + i, ch.cz * 2 + j));
    const bm = biomeAt(x0 + cs / 2, z0 + cs / 2), set = FLOWER_BY[bm < 0.35 ? 2 : bm > 0.65 ? 1 : 0], n = VG.fq.flowers, nf = qState.profile === 'high' ? 2 : 1;
    ch.fm = [];
    for (let k = 0; k < nf; k++) {
      const sp = set[k];
      ch.fm.push(VG.flowers.scatter(sp, Math.round(n / nf), { x0: x0 + 1, z0: z0 + 1, x1: x0 + cs - 1, z1: z0 + cs - 1, clusters: 4, spread: 2.6, heightAt: groundY, seed: ch.cx * 31 + ch.cz * 17 + k,
        mask: (x, z) => { const h = groundY(x, z); return vegMask(x, z, h) && h < 7 && (sp === 'arcane' || biomeAt(x, z) >= 0.3) && Math.hypot(x - CAMP.x, z - CAMP.z) >= 2 ? 1 : 0; } }));
    }
  }
  function removeVegChunk(ch) {
    if (!ch.gm || !VG) { ch.gm = null; ch.fm = null; releaseChunkTrees(ch); return; }
    for (const m of ch.gm) { VG.grass.group.remove(m); const k = VG.grass.chunks.indexOf(m); if (k >= 0) VG.grass.chunks.splice(k, 1); VG.grass.bladeCount -= m.userData.full; m.dispose(); }
    for (const m of ch.fm) { VG.flowers.group.remove(m); const k = VG.flowers.meshes.indexOf(m); if (k >= 0) VG.flowers.meshes.splice(k, 1); VG.flowers.total -= m.userData.full; m.dispose(); }
    ch.gm = ch.fm = null; releaseChunkTrees(ch);
  }

  // Árvores por partes (Tree.generate/createTreeObject): pool de K objetos reaproveitados pelas árvores mais próximas do herói; as demais ficam como props mescladas.
  // Ao ativar uma árvore, o carimbo dela na malha mesclada do chunk é colapsado (e restaurado ao liberar).
  const TREE_ORDER = ['oak', 'pine', 'birch', 'oak', 'pine', 'oak', 'birch', 'pine', 'oak', 'pine', 'birch', 'oak', 'pine', 'oak'];
  function setupTreePool(fq) {
    const slots = [], models = {};
    for (let i = 0; i < fq.trees; i++) {
      const sp = TREE_ORDER[i % TREE_ORDER.length], mk = sp + (i >= 6 ? 1 : 0);
      const model = models[mk] || (models[mk] = AF.Tree.buildLods(AF.Tree.generate(31 + mk.length * 7 + i, { species: sp })));
      const obj = AF.Tree.createTreeObject(THREE, fwind, model, { lodDist: fq.treeLod, spread: 0 });
      const leafMat = fwind.patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { windAmt: 0.9, pushAmt: 0.35, glow: 1.0 });
      for (const m of obj.meshes) { if (m.name.startsWith('leaf')) m.material = leafMat; m.castShadow = PROF[qState.profile].shadows; }
      obj.group.visible = false; scene.add(obj.group);
      slots.push({ sp, obj, leafMat, spot: null });
    }
    return { slots, models, T: 0 };
  }
  const LEAF_TINT = { green: [1, 1, 1], ash: [0.78, 0.86, 0.8], gold: [1.4, 1.1, 0.5] };
  function claimSpot(sl, t) {
    const bm = biomeAt(t.x, t.z), tint = LEAF_TINT[bm < 0.35 ? 'ash' : bm > 0.65 ? 'gold' : 'green'];
    sl.spot = t; t.slot = sl;
    const g = sl.obj.group, k = t.kind === 'pine' ? 0.72 : 0.8;
    g.position.set(t.x, t.y, t.z); g.rotation.y = t.ry; g.scale.setScalar(clamp(t.sc * k, 0.6, 1.5)); g.visible = true;
    if (sl.sp !== 'pine') sl.leafMat.color.setRGB(tint[0], tint[1], tint[2]); else sl.leafMat.color.setRGB(1, 1, 1);
    const pos = t.geo.attributes.position.array;
    if (!t.saved) t.saved = pos.slice(t.v0 * 3, t.v1 * 3);
    for (let i = t.v0 * 3; i < t.v1 * 3; i += 3) { pos[i] = t.x; pos[i + 1] = t.y - 2; pos[i + 2] = t.z; }
    t.geo.attributes.position.needsUpdate = true;
  }
  function releaseSpot(sl) {
    const t = sl.spot; if (!t) return;
    sl.obj.group.visible = false; sl.spot = null; t.slot = null;
    if (t.saved && t.geo.attributes.position) { t.geo.attributes.position.array.set(t.saved, t.v0 * 3); t.geo.attributes.position.needsUpdate = true; t.saved = null; }
  }
  function releaseChunkTrees(ch) { if (!VG || !ch.trees) return; for (const t of ch.trees) if (t.slot) releaseSpot(t.slot); }
  const treeCand = [];
  function updateTrees(dt) {
    const T = VG.trees, fq = VG.fq; T.T -= dt; if (T.T > 0) return; T.T = 0.35;
    const hx = chr.pos.x, hz = chr.pos.y, R2 = fq.treeNear * fq.treeNear, KEEP2 = (fq.treeNear + 6) * (fq.treeNear + 6);
    treeCand.length = 0;
    for (const ch of chunks.values()) {
      if (!ch.trees || !ch.props) continue;
      for (const t of ch.trees) { const dx = t.x - hx, dz = t.z - hz, d2 = dx * dx + dz * dz; if (d2 < KEEP2) { t.d2 = d2; treeCand.push(t); } }
    }
    treeCand.sort((a, b) => a.d2 - b.d2);
    const want = new Set();
    for (let i = 0; i < treeCand.length && want.size < T.slots.length; i++) { const t = treeCand[i]; if (t.slot || t.d2 < R2) want.add(t); }
    for (const sl of T.slots) if (sl.spot && !want.has(sl.spot)) releaseSpot(sl);
    for (const t of want) {
      if (t.slot) continue;
      const need = t.kind === 'pine' ? 'pine' : 'round';
      const sl = T.slots.find((s) => !s.spot && (need === 'pine' ? s.sp === 'pine' : s.sp !== 'pine'));
      if (sl) claimSpot(sl, t);
    }
  }
  // ---------- folhas soltas e pétalas (src/vegetationAnim.js: física, limite, LOD) desenhadas num Points de pool fixo ----------
  const FALL_VS = ['attribute float aSize; attribute float aRot; attribute float aAlpha; attribute vec3 aColor;', 'uniform float uScale; varying vec3 vC; varying float vR; varying float vA;',
    'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;', '  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, 48.0); vC = aColor; vR = aRot; vA = aAlpha; }'].join('\n');
  const FALL_FS = ['varying vec3 vC; varying float vR; varying float vA;',
    'void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);',
    '  float e = (p.x * p.x) / (0.17 * 0.17) + (p.y * p.y) / (0.46 * 0.46); if (e > 1.0 || vA <= 0.01) discard;',
    '  gl_FragColor = vec4(vC * (0.75 + 0.25 * (1.0 - e)), vA); }'].join('\n');
  const PETAL_COL = [new THREE.Color(0xf6eef2), new THREE.Color(0xe8a0bc), new THREE.Color(0xffe27a)];
  const FALL_LEAF_COL = [...LEAF.green, ...LEAF.gold, ...LEAF.pine];
  function makeFallRender(n) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), rot = new Float32Array(n), alpha = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aRot', new THREE.BufferAttribute(rot, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.setDrawRange(0, 0);
    const uniforms = { uScale: { value: 600 } };
    const mat = new THREE.ShaderMaterial({ vertexShader: FALL_VS, fragmentShader: FALL_FS, uniforms, transparent: true, depthWrite: false });
    const points = new THREE.Points(g, mat); points.frustumCulled = false; points.name = 'falling-foliage';
    return { points, g, mat, uniforms, pos, col, size, rot, alpha, n };
  }
  function fallItem(kind, x, y, z, drag, size, c, spinMax) {
    return { kind, x, y, z, vx: 0, vy: -0.3, vz: 0, ground: groundY(x, z) + 0.04, drag, spin: (Math.random() - 0.5) * spinMax, rot: Math.random() * 6.2832, size, col: [c.r, c.g, c.b], age: 0, landed: false, restT: 0, alpha: 1, dead: false };
  }
  // vento global (m/s) escalado para folhas: fwind.external devolve (x, altura, z) no mesmo sistema do mundo
  const windAt = (x, y, z) => { const v = fwind.external.sample(x, y, z, fwind.time), k = VA.LEAF_WIND_SCALE; return { x: v.x * k, y: v.y * k, z: v.z * k }; };
  function updateFalling(dt, hy) {
    const F = VG.fall; if (!F || F.cap <= 0) return;
    const ctr = { x: chr.pos.x, y: hy, z: chr.pos.y };
    F.update(dt, windAt, ctr, VA.FULL_DETAIL_DIST);
    VG.fallT -= dt; if (VG.fallT > 0) return; VG.fallT = 0.25;
    for (const sl of VG.trees.slots) { // copas das árvores ativas (malha por partes) dentro da faixa de animação completa
      const t = sl.spot; if (!t || !VA.lodFor(Math.hypot(t.x - ctr.x, t.z - ctr.z), qState.profile).fallingLeaves) continue;
      const sc = clamp(t.sc * (t.kind === 'pine' ? 0.72 : 0.8), 0.6, 1.5), w = windAt(t.x, t.y + 3 * sc, t.z);
      if (Math.random() >= VA.releaseChance(Math.hypot(w.x, w.z))) continue; // só solta na rajada
      const a = Math.random() * 6.2832, r = Math.sqrt(Math.random()) * 1.6 * sc;
      F.spawn(fallItem('leaf', t.x + Math.cos(a) * r, t.y + (3.2 + Math.random()) * sc, t.z + Math.sin(a) * r, VA.LEAF_DRAG, 0.12 + Math.random() * 0.08, FALL_LEAF_COL[(Math.random() * FALL_LEAF_COL.length) | 0], 6), ctr);
    }
    const fl = VG.flowers.meshes; // pétalas: flores instanciadas perto de Kael, soltas na rajada
    for (let got = 0, tries = 0; got < 2 && tries < 8 && fl.length; tries++) { // até 8 sorteios: pega flores perto de Kael
      const m = fl[(Math.random() * fl.length) | 0];
      if (!m || !m.count || !m.instanceMatrix || Math.hypot(m.userData.cx - ctr.x, m.userData.cz - ctr.z) > VA.FULL_DETAIL_DIST + 8) continue;
      got++;
      const e = m.instanceMatrix.array, o = ((Math.random() * m.count) | 0) * 16, x = e[o + 12], y = e[o + 13] + 0.3, z = e[o + 14];
      if (!VA.lodFor(Math.hypot(x - ctr.x, z - ctr.z), qState.profile).petals) continue;
      const w = windAt(x, y, z);
      if (Math.random() < VA.releaseChance(Math.hypot(w.x, w.z))) F.spawn(fallItem('petal', x, y, z, VA.PETAL_DRAG, 0.09, PETAL_COL[(Math.random() * 3) | 0], 4), ctr);
    }
  }
  function syncFallRender() {
    const R = VG.fallR, items = VG.fall.items, n = Math.min(items.length, R.n);
    for (let i = 0; i < n; i++) {
      const it = items[i], o = i * 3;
      R.pos[o] = it.x; R.pos[o + 1] = it.y; R.pos[o + 2] = it.z;
      R.col[o] = it.col[0]; R.col[o + 1] = it.col[1]; R.col[o + 2] = it.col[2];
      R.size[i] = it.size; R.rot[i] = it.rot; R.alpha[i] = it.alpha;
    }
    R.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    R.g.setDrawRange(0, n);
    for (const k of ['position', 'aColor', 'aSize', 'aRot', 'aAlpha']) R.g.attributes[k].needsUpdate = true;
  }
  function fallStats() {
    if (!VG || !VG.fall) return null;
    const it = VG.fall.items;
    return { leaves: it.filter((i) => i.kind === 'leaf').length, petals: it.filter((i) => i.kind === 'petal').length, landed: it.filter((i) => i.landed).length, cap: VG.fall.cap, dropped: VG.fall.dropped };
  }
  const _tv = new THREE.Vector3();
  const pushList = [];
  function updateVegetation(dt) {
    if (!VG || VG.fq.none) return;
    const hy = groundY(chr.pos.x, chr.pos.y);
    windBiome = hy > 7 ? 'montanha' : 'campo'; syncWind();
    // grama e flores se curvam ao herói e aos 3 seres vivos mais próximos
    // Kael só dobra a grama num raio de 1,2 m e só enquanto anda (retorno em ~0,6 s)
    fwind.setPusher(0, chr.pos.x, hy + 0.5, chr.pos.y, VA.GRASS_RADIUS, !dead && Math.hypot(chr.vel.x, chr.vel.y) > 0.3);
    pushList.length = 0;
    for (const m of mons) if (!m.dying) pushList.push(m); for (const f of faunaList) if (!f.dying && f.M.root.visible) pushList.push(f);
    for (let i = 0; i < pushList.length; i++) { const e = pushList[i]; e._pd = (e.pos.x - chr.pos.x) ** 2 + (e.pos.y - chr.pos.y) ** 2; }
    pushList.sort((a, b) => a._pd - b._pd);
    for (let i = 0; i < 3; i++) {
      const e = pushList[i];
      if (e && e._pd < 196) fwind.setPusher(i + 1, e.pos.x, groundY(e.pos.x, e.pos.y) + 0.4, e.pos.y, 0.9 + (e.M.sp.s || 1) * 0.5, true); else fwind.clearPusher(i + 1);
    }
    fwind.update(dt, { x: chr.pos.x, y: hy + 1, z: chr.pos.y });
    VG.grass.update(camera, dt); VG.flowers.update(camera);
    updateTrees(dt);
    for (const sl of VG.trees.slots) if (sl.spot) sl.obj.update(dt, camera);
    if (VG.particles) { _tv.set(chr.pos.x, hy + 1, chr.pos.y); VG.particles.update(dt, _tv, camera, renderer.domElement.height); }
    updateFalling(dt, hy); syncFallRender();
  }

  // ---------- chunks do mundo aberto ----------
  const CS = 32, SEG = 16;
  const chunks = new Map();
  const killed = new Map(); // "cx,cz,i" -> tempo da morte
  const ckey = (cx, cz) => cx + ',' + cz;
  const TIER_POOLS = [['MOB_001'], ['MOB_001', 'MOB_002', 'MOB_004', 'MOB_008'], ['MOB_007', 'MOB_008', 'MOB_003', 'MOB_002'], ['MOB_005', 'MOB_009', 'MOB_010', 'MOB_006', 'MOB_003']];
  const staticColliders = []; // ruína e acampamento
  const _tint = new THREE.Color();

  function buildChunk(cx, cz) {
    const P = PROF[qState.profile];
    const geo = new THREE.PlaneGeometry(CS, CS, P.seg || SEG, P.seg || SEG);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, cols = new Float32Array(p.count * 3), uv = geo.attributes.uv.array;
    for (let i = 0; i < p.count; i++) {
      const x = cx * CS + p.getX(i) + CS / 2, z = cz * CS + p.getZ(i) + CS / 2, h = groundY(x, z);
      p.setXYZ(i, x, h, z); terrainColor(x, z, h, cTmp); cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
      uv[i * 2] = x / TEX_M; uv[i * 2 + 1] = z / TEX_M;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const nrm = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { // normais analíticas (sem emendas entre chunks)
      const x = p.getX(i), z = p.getZ(i), a = groundY(x - 1, z) - groundY(x + 1, z), c = groundY(x, z - 1) - groundY(x, z + 1), l = 1 / Math.hypot(a, 2, c);
      nrm[i * 3] = a * l; nrm[i * 3 + 1] = 2 * l; nrm[i * 3 + 2] = c * l;
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, terrainMat); mesh.receiveShadow = true;
    const ch = { cx, cz, mesh, props: null, colliders: [], mons: [], fauna: [], structs: [], trees: [], gm: null, fm: null };
    scene.add(mesh);

    const rng = Env.mulberry32(Math.floor(hash2(cx, cz, SEED + 77) * 4294967295) >>> 0);
    const veg = 0.35 + 0.65 * qParams.vegetationDensity;
    const nCand = Math.round(60 * veg * P.trees);
    sN = 0;
    for (let i = 0; i < nCand; i++) {
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, h = groundY(x, z);
      const f = vnoise(x / 55, z / 55, SEED + 5), r = rng(), kind = rng(), sc = 0.75 + rng() * 0.9, ry = rng() * 6.28, tn = rng();
      if (h < WATER + 0.7 || h > 11 || Math.hypot(x, z) < 10 || r > f * 1.1 || pathD(x, z) < 3.4 || nearLandmark(x, z, 0)) continue;
      const bm = biomeAt(x, z), set = bm < 0.35 ? LEAF.ash : bm > 0.65 ? LEAF.gold : LEAF.green, v0 = sN;
      let tk = 'bare';
      if (bm < 0.35 && kind < 0.35) stamp(T.bare, x, h - 0.05, z, sc, sc * (0.9 + tn * 0.4), sc, ry, 1, 1, 1);
      else if (kind < (bm < 0.35 ? 0.65 : 0.4)) { tk = 'pine'; const c = LEAF.pine[(tn * 4) | 0]; stamp(T.pine[tn < 0.5 ? 0 : 1], x, h - 0.05, z, sc * 0.9, sc * (1 + tn * 0.5), sc * 0.9, ry, c.r, c.g, c.b); }
      else { tk = 'round'; const c = set[(tn * 4) | 0]; stamp(T.round[tn < 0.5 ? 0 : 1], x, h - 0.05, z, sc, sc * (0.85 + tn * 0.4), sc, ry, c.r, c.g, c.b); }
      if (tk !== 'bare' && sN > v0) ch.trees.push({ x, y: h - 0.05, z, sc, ry, kind: tk, v0, v1: sN, geo: null, slot: null, saved: null, d2: 0 });
      ch.colliders.push({ type: 'circle', x, y: z, r: 0.45 * sc });
    }
    for (let i = 0; i < 4; i++) {
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, h = groundY(x, z), sc = 0.6 + rng() * 1.3, ry = rng() * 6.28, v = rng() < 0.5 ? 0 : 1, g = 0.85 + rng() * 0.25;
      if (h < WATER + 0.4 || Math.hypot(x, z) < 6 || nearLandmark(x, z, -2) || pathD(x, z) < 2) continue;
      stamp(T.rock[v], x, h - 0.1, z, sc, sc, sc, ry, g, g, g);
      ch.colliders.push({ type: 'circle', x, y: z, r: 0.8 * sc, shore: h < WATER + 1.2 }); // pedra na margem: gera espuma ao redor (rodada 11)
    }
    for (let i = 0; i < Math.round(14 * veg); i++) { // arbustos (rodada 17: maiores e em dobro; a grama alta escondia os de 0,5-1 m)
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, h = groundY(x, z), sc = 1.15 + rng() * 0.95, ry = rng() * 6.28, bm = biomeAt(x, z);
      if (h < WATER + 0.6 || h > 9 || Math.hypot(x, z) < 8 || pathD(x, z) < 2.6 || nearLandmark(x, z, -1)) continue;
      const c = (bm < 0.35 ? LEAF.ash : bm > 0.65 ? LEAF.gold : LEAF.green)[(rng() * 4) | 0];
      stamp(T.bush, x, h - 0.05, z, sc, sc, sc, ry, c.r, c.g, c.b);
    }
    for (let i = 0; i < Math.round(70 * veg); i++) { // trilha (rodada 15): pedrinhas achatadas no leito de terra e pedras maiores na beira, sem colisão
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, pd = pathD(x, z), ry = rng() * 6.28, v = rng() < 0.5 ? 0 : 1, g = 0.7 + rng() * 0.3, s0 = rng();
      if (pd > 2.9) continue;
      const h = groundY(x, z); if (h < WATER + 0.9 || nearLandmark(x, z, -3)) continue;
      const edge = pd > 1.9, sc = edge ? 0.3 + s0 * 0.3 : 0.1 + s0 * 0.2;
      if (!edge && rng() < 0.35) continue;
      stamp(T.rock[v], x, h - 0.03 - sc * 0.15, z, sc * 1.2, sc * (edge ? 0.7 : 0.45), sc, ry, g, g * 0.97, g * 0.92);
    }
    if (rng() < 0.3) { // ruínas espalhadas (rodada 16): grupo de 2 a 4 peças com árvores secas por perto
      const x0 = cx * CS + 6 + rng() * (CS - 12), z0 = cz * CS + 6 + rng() * (CS - 12), h0 = groundY(x0, z0);
      if (h0 > WATER + 1 && h0 < 9 && pathD(x0, z0) > 4.5 && !nearLandmark(x0, z0, 4) && Math.hypot(x0, z0) > 16) {
        const nP = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < nP; i++) {
          const a = rng() * 6.28, r = i ? 2.5 + rng() * 4 : 0, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, h = groundY(x, z), k = rng(), ry = rng() * 6.28, g = 0.82 + rng() * 0.22, sc = 0.8 + rng() * 0.5;
          if (pathD(x, z) < 3) continue;
          const t = k < 0.45 ? T.ruinWall : k < 0.8 ? T.ruinCol : T.ruinArch;
          stamp(t, x, h - 0.15, z, sc, sc, sc, ry, g, g, g * 0.96);
          ch.colliders.push({ type: 'circle', x, y: z, r: (t === T.ruinCol ? 0.6 : 1.1) * sc });
        }
        for (let i = 0; i < 2; i++) {
          const a = rng() * 6.28, r = 5 + rng() * 4, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, h = groundY(x, z), sc = 0.85 + rng() * 0.5;
          if (pathD(x, z) < 3 || h < WATER + 0.8) continue;
          stamp(T.dead[i], x, h - 0.05, z, sc, sc, sc, rng() * 6.28, 1, 1, 1); ch.colliders.push({ type: 'circle', x, y: z, r: 0.3 * sc });
        }
      }
    }
    for (let i = 0; i < 3; i++) { // árvores secas soltas nos campos (rodada 16)
      const x = cx * CS + rng() * CS, z = cz * CS + rng() * CS, sc = 0.8 + rng() * 0.6, ry = rng() * 6.28, v = rng() < 0.5 ? 0 : 1, keep = rng();
      if (keep > 0.55) continue;
      const h = groundY(x, z);
      if (h < WATER + 0.8 || h > 10 || pathD(x, z) < 3 || nearLandmark(x, z, 0) || Math.hypot(x, z) < 10) continue;
      stamp(T.dead[v], x, h - 0.05, z, sc, sc * (0.9 + keep * 0.4), sc, ry, 1, 1, 1); ch.colliders.push({ type: 'circle', x, y: z, r: 0.3 * sc });
    }
    if (sN > 0) { const pm = new THREE.Mesh(flushStamp(), propMat); pm.castShadow = true; pm.receiveShadow = true; scene.add(pm); ch.props = pm; for (const t of ch.trees) t.geo = pm.geometry; } else ch.trees.length = 0;

    // monstros determinísticos do chunk (não perto do ponto inicial); fluxo próprio de números aleatórios (independe da vegetação)
    const rngM = Env.mulberry32(Math.floor(hash2(cx, cz, SEED + 177) * 4294967295) >>> 0);
    let idx = 0;
    const nMon = rngM() < 0.24 ? (rngM() < 0.25 ? 2 : 1) : 0;
    for (let i = 0; i < nMon; i++) {
      const x = cx * CS + 4 + rngM() * (CS - 8), z = cz * CS + 4 + rngM() * (CS - 8), d = Math.hypot(x, z), id = pickId(d, rngM);
      const k = ckey(cx, cz) + ',' + idx++;
      if (groundY(x, z) < WATER + 0.6 || d < 30) continue;
      const t = killed.get(k);
      if (t !== undefined && now - t < Math.min((tb.monsters[id].respawn_seconds || 300), 240)) continue;
      ch.mons.push(spawnMonster(id, x, z, k, ch));
    }
    for (const st of STRUCT_CHUNK.get(ckey(cx, cz)) || []) buildStructure(st, ch);
    chunks.set(ckey(cx, cz), ch);
    addVegChunk(ch);
    spawnChunkFauna(ch);
    return ch;
  }
  function buildStructure(st, ch) {
    const g = genStruct(st), mesh = new THREE.Mesh(bake(g.P, 0.35), propMat);
    mesh.position.set(st.x, st.y, st.z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); ch.structs.push(mesh);
    if (g.G.length) { const gm = new THREE.Mesh(bake(g.G), glowMatS); gm.position.copy(mesh.position); scene.add(gm); ch.structs.push(gm); }
    for (const c of g.C) ch.colliders.push({ type: 'circle', x: st.x + c[0], y: st.z + c[1], r: c[2], shore: st.y < WATER + 1.5 });
    for (const e of g.S) (ch.smoke || (ch.smoke = [])).push({ x: st.x + e[0], y: st.y + e[1], z: st.z + e[2], t: Math.random(), rate: 4, a: 0.55 });
    for (const r of g.RF) { // telhado de cada casa: some quando o Kael está dentro (rodada 18)
      const rm = new THREE.Mesh(bake(r.parts, 0.35), propMat); rm.position.copy(mesh.position); rm.castShadow = true; rm.receiveShadow = true; scene.add(rm); ch.structs.push(rm);
      (ch.roofs || (ch.roofs = [])).push({ mesh: rm, x0: st.x + r.x0, x1: st.x + r.x1, z0: st.z + r.z0, z1: st.z + r.z1 });
    }
  }
  const pickId = (d, rng) => { const pool = TIER_POOLS[Math.min(3, Math.floor(d / 110))]; return pool[Math.floor(rng() * pool.length)]; };
  function disposeChunk(ch) {
    scene.remove(ch.mesh); ch.mesh.geometry.dispose();
    if (ch.props) { scene.remove(ch.props); ch.props.geometry.dispose(); }
    removeVegChunk(ch);
    for (const m of [...ch.mons]) removeMonster(m);
    for (const f of [...ch.fauna]) removeFauna(f);
    for (const m of ch.structs) { scene.remove(m); m.geometry.dispose(); }
    chunks.delete(ckey(ch.cx, ch.cz));
  }
  const collBuf = [];
  function collidersNear(x, z, r) {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS); collBuf.length = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const ch = chunks.get(ckey(cx + i, cz + j)); if (!ch) continue;
      const cs = ch.colliders;
      for (let k = 0; k < cs.length; k++) { const c = cs[k]; if (Math.abs(c.x - x) < r && Math.abs(c.y - z) < r) collBuf.push(c); }
    }
    for (let k = 0; k < staticColliders.length; k++) { const c = staticColliders[k]; if (Math.abs(c.x - x) < r + 1 && Math.abs(c.y - z) < r + 1) collBuf.push(c); }
    return collBuf;
  }
  let lastCC = [1e9, 1e9], wantList = [], backlog = 1;
  // célula central com histerese (4 m): ficar na divisa de dois chunks não cria/descarta chunks a cada passo
  const cellOf = (v, prev) => { const c = v / CS; return prev < 1e8 && c > prev - 0.12 && c < prev + 1.12 ? prev : Math.floor(c); };
  // Streaming distribuído: no máximo `budget` chunks novos por quadro (1 no jogo), do mais próximo ao mais distante.
  function streamChunks(force, budget) {
    const cx = cellOf(chr.pos.x, lastCC[0]), cz = cellOf(chr.pos.y, lastCC[1]);
    if (force || cx !== lastCC[0] || cz !== lastCC[1]) {
      wantList.length = 0;
      for (let i = -chunkRadius; i <= chunkRadius; i++) for (let j = -chunkRadius; j <= chunkRadius; j++) wantList.push([cx + i, cz + j, Math.hypot(i, j)]);
      wantList.sort((a, b) => a[2] - b[2]);
      for (const ch of [...chunks.values()]) if (Math.max(Math.abs(ch.cx - cx), Math.abs(ch.cz - cz)) > chunkRadius) disposeChunk(ch);
      lastCC[0] = cx; lastCC[1] = cz;
    }
    let made = 0, miss = 0;
    for (let k = 0; k < wantList.length; k++) {
      const w = wantList[k]; if (chunks.has(ckey(w[0], w[1]))) continue;
      if (made < budget) { buildChunk(w[0], w[1]); made++; } else miss++;
    }
    backlog = miss;
  }
  function resetWorld() {
    for (const ch of [...chunks.values()]) disposeChunk(ch);
    streamChunks(true, 1e9);
  }

  let _glowTex = null;
  const glowTex = () => { // gradiente radial (canvas) para brilhos aditivos sem borda dura
    if (_glowTex) return _glowTex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _glowTex = new THREE.CanvasTexture(cv); _glowTex.colorSpace = THREE.SRGBColorSpace; return _glowTex;
  };
  // ---------- pontos de referência perto do spawn: acampamento com fogueira e ruína de pedra ----------
  const landmarks = new THREE.Group(); scene.add(landmarks);
  let _contactTex = null;
  const contactTex = () => { // gradiente escuro radial: sombra de contato sem borda dura
    if (_contactTex) return _contactTex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _contactTex = new THREE.CanvasTexture(cv); return _contactTex;
  };
  // mancha escura achatada presa ao chão: ancora objetos estáticos mesmo sem sombra projetada (perfis baixos)
  const contactShadow = (x, z, sx, sz, rot, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, map: contactTex(), transparent: true, opacity: op, depthWrite: false, fog: false }));
    m.position.set(x, groundY(x, z) + 0.05, z); m.rotation.y = rot || 0; m.renderOrder = 1; landmarks.add(m); return m;
  };
  const camp = (() => {
    const gy = groundY(CAMP.x, CAMP.z), parts = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; parts.push([U.dodeca, i % 2 ? '#8b8882' : '#a29e95', [Math.cos(a) * 0.78, 0.13, Math.sin(a) * 0.78], [0.42, 0.3 + (i % 3) * 0.05, 0.4], [0, a, 0]]); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1; parts.push([U.cyl6, '#4d3524', [Math.cos(a) * 0.18, 0.2, Math.sin(a) * 0.18], [0.14, 1.0, 0.14], [0, a + 1.57, 1.45]]); }
    parts.push([U.cyl6, '#2c2724', [0, 0.04, 0], [1.3, 0.08, 1.3]]); // cinzas
    // tenda, tora-banco, caixote
    const tx = 3.2, tz = -1.6; parts.push([U.cone4, '#8f7a58', [tx, 0.8, tz], [2.8, 1.6, 2.2], [0, 0.7, 0]], [U.cone4, '#5f4a30', [tx + 0.85, 0.45, tz + 0.7], [1.0, 0.9, 0.35], [0, 0.7, 0]]);
    parts.push([U.cyl6, '#5a4130', [-1.6, 0.22, 1.9], [0.38, 1.8, 0.38], [0, 0.4, Math.PI / 2]], [U.box, '#6b5039', [-0.4, 0.24, -2.1], [0.6, 0.48, 0.6], [0, 0.5, 0]], [U.box, '#7a5d42', [-0.75, 0.2, -2.35], [0.45, 0.4, 0.45], [0, 0.1, 0]]);
    const geo = bake(parts), mesh = new THREE.Mesh(geo, lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    mesh.position.set(CAMP.x, gy, CAMP.z); mesh.castShadow = true; mesh.receiveShadow = true; landmarks.add(mesh);
    contactShadow(CAMP.x, CAMP.z, 3.2, 3.2, 0, 0.5); // base do acampamento
    contactShadow(CAMP.x, CAMP.z, 1.5, 1.5, 0, 0.7); // ponto de brasa sob a fogueira
    contactShadow(CAMP.x + tx, CAMP.z + tz, 3.6, 3.0, 0, 0.5); // tenda
    contactShadow(CAMP.x - 1.6, CAMP.z + 1.9, 2.4, 1.0, 0, 0.45); // tora
    // estandarte de tecido ao lado do acampamento: poste de madeira + pano de cor de ferrugem com losango de brasa; balança com o vento da capa (capeW)
    const bx = CAMP.x - 3.0, bz = CAMP.z - 2.6, banner = new THREE.Group(); banner.position.set(bx, groundY(bx, bz), bz); landmarks.add(banner);
    const poleM = lit(new THREE.MeshLambertMaterial({ color: '#4a3322', flatShading: true })), clothM = lit(new THREE.MeshLambertMaterial({ color: '#7a2c20', flatShading: true, side: THREE.DoubleSide }));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.0, 6), poleM); pole.position.y = 1.5; banner.add(pole);
    const cloth = new THREE.Group(); cloth.position.set(0.02, 2.85, 0); banner.add(cloth); banner.userData.cloth = cloth;
    cloth.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.03).translate(0.475, -0.75, 0), clothM));
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: '#ff6a1f', fog: false })); emblem.position.set(0.475, -0.7, 0.03); emblem.scale.set(1, 1.4, 0.2); cloth.add(emblem);
    staticColliders.push({ type: 'circle', x: bx, y: bz, r: 0.3 });
    const flameMats = [new THREE.MeshBasicMaterial({ color: '#ff6a1a', fog: false }), new THREE.MeshBasicMaterial({ color: '#ffa530', fog: false }), new THREE.MeshBasicMaterial({ color: '#ffe27a', fog: false })];
    const flames = [[0.34, 1.0, 0], [0.24, 0.75, 1], [0.15, 0.55, 2]].map(([r, h, k], i) => { const m = new THREE.Mesh(U.cone6, flameMats[k]); m.scale.set(r * 2, h, r * 2); m.position.set(CAMP.x, gy + 0.2 + h * 0.5, CAMP.z); m.userData = { h, r, k: i }; landmarks.add(m); return m; });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a3a', map: glowTex(), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.set(CAMP.x, gy + 0.12, CAMP.z); glow.renderOrder = 2; landmarks.add(glow);
    staticColliders.push({ type: 'circle', x: CAMP.x, y: CAMP.z, r: 1.0 }, { type: 'circle', x: CAMP.x + tx, y: CAMP.z + tz, r: 1.5 }, { type: 'circle', x: CAMP.x - 0.4, y: CAMP.z - 2.1, r: 0.5 });
    return { flames, glow, gy, cloth };
  })();
  (() => { // ruína: piso, pilares quebrados, arco, escombros e pedra rúnica
    const parts = [], gy0 = groundY(RUIN.x, RUIN.z);
    parts.push([U.box, '#8a877f', [0, 0.05, 0], [8.2, 0.3, 5.6]], [U.box, '#7b7870', [0.2, 0.22, 0.1], [6.6, 0.16, 4.2]]);
    const pil = [[-3.2, -2.0, 3.8], [3.2, -2.0, 3.4], [-3.2, 2.0, 2.2], [3.2, 2.0, 1.2]];
    pil.forEach(([x, z, h], i) => {
      parts.push([U.cyl8, '#a09c92', [x, 0.2 + h / 2, z], [0.85, h, 0.85]], [U.box, '#8f8b82', [x, 0.3, z], [1.15, 0.3, 1.15]], [U.box, '#8f8b82', [x, 0.2 + h + 0.1, z], [1.1, 0.24, 1.1], [0, 0.2 * i, 0]]);
      staticColliders.push({ type: 'circle', x: RUIN.x + x, y: RUIN.z + z, r: 0.65 });
    });
    parts.push([U.box, '#97938a', [0, 0.2 + 3.7, -2.0], [7.0, 0.55, 0.9]], [U.box, '#868278', [-1.1, 0.2 + 4.2, -2.0], [2.4, 0.5, 0.8], [0, 0, 0.1]]);
    for (let i = 0; i < 9; i++) { const a = i * 1.9; parts.push([U.dodeca, i % 3 ? '#8b877f' : '#a39f95', [Math.cos(a) * (1.5 + (i % 4)), 0.3, Math.sin(a) * (1.2 + (i % 3)) + 0.4], [0.9 + (i % 3) * 0.3, 0.6, 0.8], [0.2 * i, a, 0.1 * i]]); }
    for (const [ox, oz, v] of [[-5.6, -3.4, 0], [5.9, 2.7, 1], [4.7, -4.3, 0]]) for (const q of DEAD_PARTS(v)) parts.push([q[0], q[1], [q[2][0] + ox, q[2][1], q[2][2] + oz], q[3], q[4]]); // árvores secas (rodada 16)
    for (let i = 0; i < 6; i++) parts.push([U.ico0, '#5f8a42', [-3.4 + i * 1.3, 0.34 + (i % 2) * 0.08, 2.3 - (i % 3)], [1.1, 0.4, 1.0], [0, i, 0]]);
    const mesh = new THREE.Mesh(bake(parts), lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    mesh.position.set(RUIN.x, gy0, RUIN.z); mesh.rotation.y = 0.25; mesh.castShadow = true; mesh.receiveShadow = true; landmarks.add(mesh);
    const stone = new THREE.Mesh(bake([[U.box, '#6b6963', [0, 1.1, 0], [0.9, 2.2, 0.5], [0, 0, 0.04]], [U.box, '#7d7a73', [0, 2.3, 0], [0.7, 0.3, 0.4], [0, 0, 0.2]]]), lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    stone.position.set(RUIN.x + 0.2, gy0 + 0.2, RUIN.z + 0.2); stone.rotation.y = 0.9; stone.castShadow = true; landmarks.add(stone);
    const rune = new THREE.Mesh(U.octa, new THREE.MeshBasicMaterial({ color: '#ff8a3a', fog: false })); rune.scale.set(0.3, 0.46, 0.1);
    rune.position.set(RUIN.x + 0.2 + Math.sin(0.9) * 0.28, gy0 + 1.5, RUIN.z + 0.2 + Math.cos(0.9) * 0.28); rune.rotation.y = 0.9; landmarks.add(rune);
    staticColliders.push({ type: 'circle', x: RUIN.x + 0.2, y: RUIN.z + 0.2, r: 0.7 });
  })();
  function updateLandmarks(t, dark) {
    for (const f of camp.flames) { const u = f.userData, fl = 0.85 + Math.sin(t * 11 + u.k * 2) * 0.16 + Math.sin(t * 23 + u.k) * 0.08; f.scale.y = u.h * fl; f.position.y = camp.gy + 0.2 + u.h * fl * 0.5; f.rotation.y = t * 2 + u.k; }
    camp.glow.material.opacity = (0.08 + 0.7 * dark) * (0.9 + Math.sin(t * 9) * 0.1);
    // estandarte: balança com o vento da capa (capeW, mesmo sinal do tecido de Kael) e uma ondulação lenta
    camp.cloth.rotation.z = clamp(Math.sin(t * 1.9) * 0.04 + capeW[0] * 0.12, -0.5, 0.5); camp.cloth.rotation.x = clamp(Math.sin(t * 2.7) * 0.03 + capeW[2] * 0.05, -0.3, 0.3);
    if (campLight) { // luz da fogueira: oscila em duas frequências (chama viva) e fica mais forte à noite
      campLight.intensity = (2.5 + 3.5 * dark) * (1 + Math.sin(t * 11) * 0.07 + Math.sin(t * 23 + 1.3) * 0.05 + Math.sin(t * 5.3) * 0.04);
      campLight.distance = 9 + Math.sin(t * 7) * 0.6;
    }
  }
  // luzes pontuais: só no perfil alto (cada luz extra custa por pixel); nos outros o brilho vem do emissivo + halo.
  // Sem sombra projetada (castShadow falso): contraste quente × frio barato.
  let staffLight = null, campLight = null;
  function applyShadows() {
    const P = PROF[qState.profile];
    renderer.shadowMap.enabled = P.shadows; sun.castShadow = P.shadows;
    if (P.light && !staffLight) { staffLight = new THREE.PointLight('#ff8a3a', 6, 9, 2); scene.add(staffLight); }
    else if (!P.light && staffLight) { scene.remove(staffLight); staffLight.dispose && staffLight.dispose(); staffLight = null; }
    if (P.light && !campLight) { campLight = new THREE.PointLight('#ff7b29', 3, 9, 2); campLight.position.set(CAMP.x, camp.gy + 1.0, CAMP.z); scene.add(campLight); }
    else if (!P.light && campLight) { scene.remove(campLight); campLight = null; }
    for (const m of litMats) m.needsUpdate = true;
    for (const m of crMats) m.needsUpdate = true;
  }

  // ---------- partículas (Points + shader de brilho) ----------
  const PMAX = 1000;
  const particles = (() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(PMAX * 3), col = new Float32Array(PMAX * 3), size = new Float32Array(PMAX), alpha = new Float32Array(PMAX);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(35048));
    geo.setAttribute('pcol', new THREE.BufferAttribute(col, 3).setUsage(35048));
    geo.setAttribute('psize', new THREE.BufferAttribute(size, 1).setUsage(35048));
    geo.setAttribute('palpha', new THREE.BufferAttribute(alpha, 1).setUsage(35048));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 pcol;attribute float psize;attribute float palpha;varying vec3 vC;varying float vA;uniform float uScale;void main(){vC=pcol;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=min(psize*uScale/max(-mv.z,0.5),96.0);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-vec2(0.5));if(d>0.5)discard;float a=smoothstep(0.5,0.0,d);gl_FragColor=vec4(vC*(0.6+a*0.8),a*vA);}',
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 5;
    scene.add(pts);
    const P = { pts, geo, mat, n: 0, next: 0, life: new Float32Array(PMAX), maxLife: new Float32Array(PMAX), vel: new Float32Array(PMAX * 3), grav: new Float32Array(PMAX), size0: new Float32Array(PMAX), grow: new Float32Array(PMAX), drag: new Float32Array(PMAX), cap: 400 };
    P.spawn = (x, y, z, vx, vy, vz, life, sz, color, grav, grow, drag) => {
      const i = P.next; P.next = (P.next + 1) % P.cap; if (i >= P.n) P.n = i + 1; P.dirty = true;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; P.vel[i * 3] = vx; P.vel[i * 3 + 1] = vy; P.vel[i * 3 + 2] = vz;
      _col.set(color); col[i * 3] = _col.r; col[i * 3 + 1] = _col.g; col[i * 3 + 2] = _col.b;
      P.life[i] = P.maxLife[i] = life; P.size0[i] = sz; size[i] = sz; alpha[i] = 1; P.grav[i] = grav || 0; P.grow[i] = grow || 0; P.drag[i] = drag || 0;
    };
    P.dirty = false;
    P.update = (dt) => {
      if (P.n === 0 && !P.dirty) return; // nada vivo: nenhum upload de buffer
      let hi = 0;
      for (let i = 0; i < P.n; i++) {
        if (P.life[i] <= 0) { alpha[i] = 0; continue; }
        P.life[i] -= dt; hi = i + 1;
        if (P.life[i] <= 0) { alpha[i] = 0; continue; }
        const k = P.life[i] / P.maxLife[i], dr = Math.max(0, 1 - P.drag[i] * dt);
        P.vel[i * 3] *= dr; P.vel[i * 3 + 2] *= dr; P.vel[i * 3 + 1] = P.vel[i * 3 + 1] * dr - P.grav[i] * dt;
        pos[i * 3] += P.vel[i * 3] * dt; pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
        alpha[i] = Math.min(1, k * 1.6); size[i] = P.size0[i] * (1 + P.grow[i] * (1 - k));
      }
      P.n = Math.max(hi, 0); P.dirty = P.n > 0;
      geo.setDrawRange(0, P.n);
      for (const a of [geo.attributes.position, geo.attributes.pcol, geo.attributes.psize, geo.attributes.palpha]) { if (a.clearUpdateRanges) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, P.n) * a.itemSize); } a.needsUpdate = true; }
    };
    return P;
  })();
  const pscale = () => clamp(particles.cap / 400, 0.35, 1.8);
  const rnd = (a, b) => a + Math.random() * (b - a);
  // Padrões de partícula por nome (data/elements.json: reactions[].vfx.particle) e fallback por elemento.
  const PATTERN = { lightning_arc: 'spark', ice_shatter: 'shards', fire_swirl: 'swirl', mud_splash: 'splash', steam_cloud: 'mist', vine_burst: 'burst', holy_burst: 'up', dark_spirit: 'swirl', shard_ring: 'ring', singularity: 'implode', time_freeze: 'ring', void_drain: 'implode', nightmare_mist: 'mist', star_flare: 'burst' };
  const ELEM_PATTERN = { fire: 'up', water: 'splash', ice: 'shards', electric: 'spark', earth: 'splash', air: 'swirl', nature: 'burst', light: 'up', dark: 'implode', spirit: 'mist', arcane: 'ring', blood: 'splash', sound: 'ring', time: 'ring', gravity: 'implode', crystal: 'shards', dream: 'mist', void: 'implode', astral: 'burst' };
  // ---------- fumaça (rodada 14): chaminés e fogueira ----------
  // Partículas próprias com mistura normal (as de fxBurst são aditivas e só clareiam): sobem, abrem, derivam com o vento e somem.
  // Têm névoa e luz do dia (uLight), então ficam escuras à noite e somem no horizonte. Emissores: fogueira e ch.smoke (estruturas) a até 80 m.
  const SMOKE_MAX = 280;
  smokeFx = (() => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(SMOKE_MAX * 3), size = new Float32Array(SMOKE_MAX), alpha = new Float32Array(SMOKE_MAX), shade = new Float32Array(SMOKE_MAX);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(35048));
    geo.setAttribute('ssize', new THREE.BufferAttribute(size, 1).setUsage(35048));
    geo.setAttribute('salpha', new THREE.BufferAttribute(alpha, 1).setUsage(35048));
    geo.setAttribute('sshade', new THREE.BufferAttribute(shade, 1).setUsage(35048));
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uScale: { value: 600 }, uCol: { value: new THREE.Color('#5f6369') }, uLight: { value: 1 } }, THREE.UniformsLib.fog),
      fog: true, transparent: true, depthWrite: false,
      vertexShader: 'attribute float ssize;attribute float salpha;attribute float sshade;varying float vA;varying float vS;uniform float uScale;\n#include <fog_pars_vertex>\nvoid main(){vA=salpha;vS=sshade;vec4 mvPosition=modelViewMatrix*vec4(position,1.0);gl_PointSize=min(ssize*uScale/max(-mvPosition.z,0.5),160.0);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform vec3 uCol;uniform float uLight;varying float vA;varying float vS;\n#include <fog_pars_fragment>\nvoid main(){vec2 p=gl_PointCoord-0.5;float r=length(p);if(r>0.5)discard;gl_FragColor=vec4(uCol*vS*uLight,vA*smoothstep(0.5,0.12,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}',
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
    return { geo, mat, pts, pos, size, alpha, shade, list: [] };
  })();
  function smokePuff(e) {
    const L = smokeFx.list; if (L.length >= SMOKE_MAX) return;
    L.push({ x: e.x + rnd(-0.12, 0.12), y: e.y, z: e.z + rnd(-0.12, 0.12), vx: rnd(-0.15, 0.15), vy: rnd(0.9, 1.4), vz: rnd(-0.15, 0.15), age: 0, life: rnd(3.4, 5), s0: rnd(0.7, 1.05), a: e.a, sh: rnd(0.72, 1.12) });
  }
  const campSmoke = { x: 0, y: 0, z: 0, t: 0, rate: 7, a: 0.62 };
  function updateSmoke(dt) {
    const F = smokeFx; if (!F) return;
    const k = qState.profile === 'verylow' ? 0.35 : lowish() ? 0.6 : 1, px = chr.pos.x, pz = chr.pos.y;
    if (!RM) {
      const emit = (e) => { if ((e.x - px) ** 2 + (e.z - pz) ** 2 > 6400) return; e.t += dt * e.rate * k; while (e.t >= 1) { e.t -= 1; smokePuff(e); } };
      campSmoke.x = CAMP.x; campSmoke.z = CAMP.z; campSmoke.y = camp.gy + 1.1; emit(campSmoke);
      for (const ch of chunks.values()) if (ch.smoke) for (const e of ch.smoke) emit(e);
    }
    const ew = env.wind || {}, ws = (ew.strength || 0.2) * 1.6, wx = Math.cos(ew.direction || 0) * ws, wz = Math.sin(ew.direction || 0) * ws;
    const L = F.list; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.age += dt; if (p.age >= p.life) continue;
      const t = p.age / p.life, drift = Math.min(1, p.age * 0.6);
      p.x += (p.vx + wx * drift) * dt; p.y += p.vy * dt; p.z += (p.vz + wz * drift) * dt; p.vy *= 1 - 0.18 * dt;
      F.pos[n * 3] = p.x; F.pos[n * 3 + 1] = p.y; F.pos[n * 3 + 2] = p.z;
      F.size[n] = p.s0 * (1 + 3.8 * t); F.alpha[n] = p.a * Math.min(1, t / 0.12) * (1 - t) * (1 - t); F.shade[n] = p.sh;
      L[n++] = p;
    }
    L.length = n; F.geo.setDrawRange(0, n);
    if (n) for (const a of ['position', 'ssize', 'salpha', 'sshade']) F.geo.attributes[a].needsUpdate = true;
  }
  function fxBurst(x, y, z, color, pattern, n, power) {
    n = Math.max(4, Math.round(n * pscale())); power = power || 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, el = rnd(-0.2, 1), sp = rnd(2, 6) * power;
      const dx = Math.cos(a), dz = Math.sin(a);
      switch (pattern) {
        case 'ring': { const aa = (i / n) * 6.283; particles.spawn(x, y, z, Math.cos(aa) * 5 * power, 0.3, Math.sin(aa) * 5 * power, 0.7, 0.55, color, 0, 0.8, 1.2); break; }
        case 'up': particles.spawn(x + dx * rnd(0, 0.8), y, z + dz * rnd(0, 0.8), dx * 0.8, rnd(2, 5) * power, dz * 0.8, rnd(0.6, 1.1), rnd(0.35, 0.7), color, -1, 0.4, 0.3); break;
        case 'swirl': { const r = rnd(0.4, 1.4); particles.spawn(x + dx * r, y + rnd(0, 1.6), z + dz * r, -dz * 4 * power, rnd(0.5, 2.5), dx * 4 * power, rnd(0.6, 1), 0.45, color, 0, 0.3, 0.6); break; }
        case 'spark': particles.spawn(x, y + rnd(0, 1.4), z, dx * sp * 1.4, rnd(-1, 3), dz * sp * 1.4, rnd(0.18, 0.45), 0.3, color, 0, 0, 2); break;
        case 'shards': particles.spawn(x, y + 0.6, z, dx * sp, rnd(2, 6), dz * sp, rnd(0.6, 1.0), 0.32, color, 14, 0, 0.3); break;
        case 'splash': particles.spawn(x, y + 0.3, z, dx * sp, rnd(2, 5), dz * sp, rnd(0.5, 0.9), 0.4, color, 12, 0, 0.4); break;
        case 'mist': particles.spawn(x + dx * rnd(0, 1), y + rnd(0, 1), z + dz * rnd(0, 1), dx * 0.7, rnd(0.3, 1.2), dz * 0.7, rnd(1, 1.7), 0.9, color, -0.2, 1.4, 0.5); break;
        case 'implode': { const r = rnd(2, 3.5); particles.spawn(x + dx * r, y + rnd(0.2, 1.8), z + dz * r, -dx * r * 1.8, 0, -dz * r * 1.8, 0.7, 0.45, color, 0, -0.3, 0); break; }
        default: particles.spawn(x, y + 0.8, z, dx * sp, el * sp * 0.8 + 1, dz * sp, rnd(0.4, 0.85), 0.5, color, 4, 0, 0.5);
      }
    }
  }
  function fxRing(x, y, z, color, radius, n) {
    n = Math.max(10, Math.round(n * pscale()));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; particles.spawn(x + Math.cos(a) * radius, y + 0.25, z + Math.sin(a) * radius, Math.cos(a) * 1.2, rnd(0.2, 1.5), Math.sin(a) * 1.2, rnd(0.5, 0.9), 0.5, color, -0.5, 0.2, 0.3); }
  }

  // ---------- texto flutuante (DOM projetado) ----------
  const fxLayer = $('fx'), floaters = [];
  function floatText(txt, x, y, z, cls, color) {
    if (floaters.length > 26) { const o = floaters.shift(); o.el.remove(); }
    const el = document.createElement('div'); el.className = 'ft ' + (cls || ''); el.textContent = txt; if (color) el.style.color = color;
    fxLayer.appendChild(el);
    floaters.push({ el, x, y, z, t: 0, life: cls && cls.includes('big') ? 1.6 : 1.1, jx: rnd(-12, 12) });
  }
  const _pv = new THREE.Vector3();
  function updateFloaters(dt) {
    const w = W.innerWidth, h = W.innerHeight;
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.t += dt;
      if (f.t >= f.life) { f.el.remove(); floaters.splice(i, 1); continue; }
      _pv.set(f.x, f.y + (RM ? 0.6 : f.t * 1.1), f.z).project(camera);
      if (_pv.z > 1 || _pv.z < -1) { f.el.style.opacity = 0; continue; }
      const sx = (_pv.x * 0.5 + 0.5) * w + f.jx, sy = (-_pv.y * 0.5 + 0.5) * h;
      f.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
      f.el.style.opacity = f.t > f.life * 0.6 ? Math.max(0, 1 - (f.t - f.life * 0.6) / (f.life * 0.4)).toFixed(2) : 1;
    }
  }

  // ---------- Kael (personagem procedural, fiel ao turnaround do artbook: cabelo castanho-escuro bagunçado, gola carvão, ombreiras de aço com fissuras, cinto com losango, botas de couro, manto carvão com runas de brasa) ----------
  const heroMats = [];
  const part = (g, m, p, s) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (s) o.scale.set(...s); return o; };
  const cylCache = {};
  const cylG = (rt, rb, h, seg) => { const k = [rt, rb, h, seg].join(); return cylCache[k] || (cylCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg)); };
  const GLOW_A = new THREE.Color('#ff5a12'), GLOW_B = new THREE.Color('#ff8a28');
  // capa em tiras facetadas: duas seções (a de baixo balança mais), borda inferior serrilhada. Retorna partes para bake() via triângulos cruus.
  function capeStrip(y0, y1, w0, w1, cols, hem, c0, c1, zAt, seed) {
    const rng = Env.mulberry32(seed), P = [], C = [], a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color();
    const row = (y, w, i, jag) => { const u = (i / cols) * 2 - 1; return [u * w, y - (jag && i % 2 ? hem : 0), zAt(y) - 0.045 * (1 - u * u)]; };
    for (let i = 0; i < cols; i++) {
      const t0 = row(y0, w0, i, 0), t1 = row(y0, w0, i + 1, 0), b0 = row(y1, w1, i, 1), b1 = row(y1, w1, i + 1, 1);
      for (const tri of [[t0, t1, b1], [t0, b1, b0]]) {
        c.copy(a).lerp(b, rng() * 0.7 + 0.15).multiplyScalar(0.9 + rng() * 0.2);
        for (const v of tri) { P.push(v[0], v[1], v[2]); C.push(c.r, c.g, c.b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    return g;
  }
  function buildKael() {
    const R = {};
    const bodyMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    const capeMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ff6a1f' });
    heroMats.length = 0; heroMats.push(bodyMat, capeMat); R.glowMat = glowMat;
    const mesh = (parts, mat) => { const m = new THREE.Mesh(bake(parts), mat); m.castShadow = true; return m; };
    const root = new THREE.Group(); root.rotation.order = 'YXZ'; R.root = root;
    const body = new THREE.Group(); body.position.y = 0.88; root.add(body); R.body = body;
    const upper = new THREE.Group(); body.add(upper); R.upper = upper;
    // paleta do artbook do Kael (docs/referencias/artbook-kael-estruturas.pdf): capa carvão, aço, couro marrom
    const CL = '#2b2a30', CL2 = '#353340', ST = '#9aa0a8', ST2 = '#6f7178', LE = '#5a3a24', LE2 = '#3f2818', BR = '#51413a', DK = '#1d1c21';
    // tronco, cinto, casaco, tabardo, ombreiras, gola, tiras
    upper.add(mesh([
      [cylG(0.25, 0.175, 0.52, 8), CL, [0, 0.33, 0], [1, 1, 0.62]],
      [cylG(0.205, 0.215, 0.075, 8), LE, [0, 0.07, 0], [1, 1, 0.68]],
      [cylG(0.2, 0.3, 0.36, 8), CL2, [0, -0.11, 0], [1, 1, 0.74]],
      [U.box, ST2, [0, -0.13, 0.2], [0.2, 0.46, 0.035]],
      [U.box, ST, [0, -0.4, 0.2], [0.13, 0.13, 0.035], [0, 0, Math.PI / 4]],
      [U.box, LE2, [0, 0.36, 0.158], [0.045, 0.62, 0.02], [0, 0, 0.52]], [U.box, LE2, [0, 0.36, 0.158], [0.045, 0.62, 0.02], [0, 0, -0.52]],
      [U.box, LE, [-0.17, 0.045, 0.1], [0.1, 0.12, 0.1]],
      [cylG(0.15, 0.255, 0.17, 8), '#2b2a30', [0, 0.67, 0], [1, 1, 0.9]],
      [U.ico, '#2b2a30', [0, 0.64, -0.13], [0.42, 0.4, 0.3]],
      [U.ico0, ST, [-0.305, 0.635, 0], [0.34, 0.15, 0.32], [0, 0, 0.3]], [U.ico0, ST, [0.305, 0.635, 0], [0.34, 0.15, 0.32], [0, 0, -0.3]],
      [U.ico0, ST2, [-0.325, 0.56, 0], [0.28, 0.11, 0.27], [0, 0, 0.45]], [U.ico0, ST2, [0.325, 0.56, 0], [0.28, 0.11, 0.27], [0, 0, -0.45]],
      [U.cone, ST, [-0.42, 0.66, 0], [0.05, 0.1, 0.05], [0, 0, 1.1]], [U.cone, ST, [0.42, 0.66, 0], [0.05, 0.1, 0.05], [0, 0, -1.1]],
    ], bodyMat));
    upper.add(mesh([ // brasa: losango do peito e do cinto, runa vertical do tabardo, gemas das ombreiras
      [U.octa, '#ffffff', [0, 0.5, 0.157], [0.09, 0.13, 0.04]],
      [U.box, '#ffffff', [0, 0.3, 0.151], [0.016, 0.26, 0.012]],
      [U.box, '#ffffff', [-0.07, 0.43, 0.152], [0.016, 0.17, 0.012], [0, 0, 0.9]], [U.box, '#ffffff', [0.07, 0.43, 0.152], [0.016, 0.17, 0.012], [0, 0, -0.9]],
      [U.octa, '#ffffff', [0, 0.073, 0.147], [0.1, 0.13, 0.045]],
      [U.box, '#ffffff', [0, -0.14, 0.222], [0.016, 0.36, 0.01]],
      [U.octa, '#ffffff', [-0.31, 0.72, 0.02], [0.06, 0.09, 0.05]], [U.octa, '#ffffff', [0.31, 0.72, 0.02], [0.06, 0.09, 0.05]],
      // fissuras emissivas nas ombreiras (artbook: três placas de aço com rachaduras laranja)
      [U.box, '#ffffff', [-0.3, 0.6, 0.15], [0.012, 0.11, 0.012], [0, 0, 0.7]], [U.box, '#ffffff', [-0.24, 0.5, 0.15], [0.012, 0.08, 0.012], [0, 0, -0.5]],
      [U.box, '#ffffff', [0.3, 0.6, 0.15], [0.012, 0.11, 0.012], [0, 0, -0.7]], [U.box, '#ffffff', [0.24, 0.5, 0.15], [0.012, 0.08, 0.012], [0, 0, 0.5]],
    ], glowMat));
    // cabeça: pele, cabelo castanho-escuro bagunçado, barba curta, olhos
    const head = new THREE.Group(); head.position.set(0, 0.74, 0); upper.add(head); R.head = head;
    const HR = '#3b312c', SK = '#dcab84'; // cabelo castanho-escuro (artbook: #3b312c)
    const hp = [[U.ico, SK, [0, 0.1, 0], [0.3, 0.34, 0.32]], [U.ico0, SK, [-0.16, 0.09, 0], [0.06, 0.1, 0.08]], [U.ico0, SK, [0.16, 0.09, 0], [0.06, 0.1, 0.08]],
      [U.ico, HR, [0, 0.19, -0.075], [0.35, 0.3, 0.33]],
      [U.ico, HR, [0, -0.03, 0.1], [0.25, 0.17, 0.2]], [U.box, HR, [0, 0.03, 0.18], [0.13, 0.03, 0.04]],
      [U.box, '#100c0d', [-0.07, 0.115, 0.158], [0.05, 0.028, 0.02]], [U.box, '#100c0d', [0.07, 0.115, 0.158], [0.05, 0.028, 0.02]],
      [U.box, HR, [-0.07, 0.15, 0.16], [0.08, 0.022, 0.02], [0, 0, 0.2]], [U.box, HR, [0.07, 0.15, 0.16], [0.08, 0.022, 0.02], [0, 0, -0.2]],
      [U.tetra, '#c59270', [0, 0.07, 0.172], [0.06, 0.09, 0.06]],
      [U.cone, HR, [-0.09, 0.2, 0.15], [0.09, 0.14, 0.07], [Math.PI, 0, 0.2]], [U.cone, HR, [0.02, 0.22, 0.16], [0.09, 0.15, 0.07], [Math.PI, 0, -0.1]], [U.cone, HR, [0.1, 0.2, 0.14], [0.08, 0.13, 0.07], [Math.PI, 0, -0.3]],
      [U.cone, HR, [-0.15, 0.27, 0.05], [0.07, 0.16, 0.06], [0.5, 0, 0.7]], [U.cone, HR, [0.16, 0.29, 0.02], [0.07, 0.15, 0.06], [0.3, 0, -0.8]]]; // mechas bagunçadas
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.4; hp.push([U.cone, HR, [Math.sin(a) * 0.13, 0.28, Math.cos(a) * 0.13 - 0.05], [0.1, 0.11, 0.1], [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15]]); }
    head.add(mesh(hp, bodyMat));
    // capa: seção de cima (R.cape) + seção de baixo (R.capeLow, balança com atraso)
    const capeP = new THREE.Group(); capeP.position.set(0, 0.6, -0.15); upper.add(capeP); R.cape = capeP;
    const zAt = (y) => -0.02 + y * 0.085;
    const capeMesh = (g, glow) => { const m = new THREE.Mesh(g, capeMat); m.castShadow = true; return m; };
    capeP.add(capeMesh(capeStrip(0, -0.64, 0.27, 0.37, 4, 0, '#3a3945', '#2b2a30', zAt, 11)));
    const capeLow = new THREE.Group(); capeLow.position.set(0, -0.64, zAt(-0.64)); capeP.add(capeLow); R.capeLow = capeLow;
    capeLow.add(capeMesh(capeStrip(0, -0.74, 0.37, 0.54, 6, 0.15, '#2b2a30', '#1d1c21', (y) => zAt(-0.64 + y) - zAt(-0.64), 23)));
    // veios rúnicos laranja na barra da capa (artbook, close-up da capa): faixas emissivas em zigue-zague, na face de fora
    for (const [x0, ph] of [[-0.2, 0], [0.0, 1.3], [0.2, 2.4]]) {
      for (let k = 0; k < 6; k++) {
        const y = -0.08 - k * 0.1, x = x0 + Math.sin(ph + k * 1.7) * 0.07;
        const v = part(U.box, glowMat, [x, y, zAt(-0.64 + y) - zAt(-0.64) - 0.05], [0.035, 0.16, 0.02]);
        v.rotation.z = k % 2 ? 0.5 : -0.5; capeLow.add(v);
      }
    }
    const gz = (y) => zAt(y) - 0.062;
    capeP.add(mesh([
      [U.octa, '#ffffff', [0, -0.24, gz(-0.24)], [0.15, 0.22, 0.03]],
      [U.box, '#ffffff', [-0.1, -0.08, gz(-0.08)], [0.018, 0.2, 0.014], [0, 0, 0.75]], [U.box, '#ffffff', [0.1, -0.08, gz(-0.08)], [0.018, 0.2, 0.014], [0, 0, -0.75]],
      [U.box, '#ffffff', [0, -0.47, gz(-0.47)], [0.022, 0.34, 0.014]],
      [U.box, '#ffffff', [-0.17, -0.31, gz(-0.31)], [0.016, 0.22, 0.012], [0, 0, -0.35]], [U.box, '#ffffff', [0.17, -0.31, gz(-0.31)], [0.016, 0.22, 0.012], [0, 0, 0.35]],
    ], glowMat));
    capeLow.add(mesh([
      [U.box, '#ffffff', [0, -0.28, -0.075], [0.022, 0.5, 0.014]], [U.octa, '#ffffff', [0, -0.2, -0.078], [0.08, 0.12, 0.025]],
      [U.box, '#ffffff', [-0.07, -0.55, -0.08], [0.018, 0.22, 0.012], [0, 0, 0.55]], [U.box, '#ffffff', [0.07, -0.55, -0.08], [0.018, 0.22, 0.012], [0, 0, -0.55]],
      [U.box, '#ffffff', [-0.41, -0.36, -0.07], [0.016, 0.74, 0.012], [0, 0, -0.21]], [U.box, '#ffffff', [0.41, -0.36, -0.07], [0.016, 0.74, 0.012], [0, 0, 0.21]],
    ], glowMat));
    // braços: manga, braçadeira de aço, luva
    const arm = (sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.31, 0.58, 0); upper.add(p);
      p.add(mesh([[cylG(0.078, 0.062, 0.3, 6), BR, [0, -0.17, 0]], [cylG(0.07, 0.078, 0.2, 6), ST, [0, -0.4, 0]], [cylG(0.08, 0.08, 0.035, 6), LE, [0, -0.33, 0]], [U.ico0, DK, [0, -0.55, 0], [0.15, 0.17, 0.15]]], bodyMat));
      return p;
    };
    R.armL = arm(-1); R.armR = arm(1);
    // cajado com cristal de brasa (a cor do cristal, do halo e da luz segue o elemento da última magia)
    const staff = new THREE.Group(); staff.position.set(0, -0.54, 0.02); R.armR.add(staff);
    staff.add(mesh([[cylG(0.03, 0.03, 1.75, 6), '#4a3626', [0, 0.3, 0]], [cylG(0.045, 0.045, 0.06, 6), ST, [0, 1.12, 0]], [cylG(0.075, 0.05, 0.09, 6), ST, [0, 1.19, 0]], [U.octa, ST2, [0, -0.58, 0], [0.07, 0.16, 0.07]],
      [U.cone, ST, [0.075, 1.3, 0], [0.045, 0.24, 0.045], [0, 0, -0.25]], [U.cone, ST, [-0.04, 1.3, 0.065], [0.045, 0.24, 0.045], [0.25, 0, 0.12]], [U.cone, ST, [-0.04, 1.3, -0.065], [0.045, 0.24, 0.045], [-0.25, 0, 0.12]]], bodyMat));
    R.orbCol = new THREE.Color('#ff7a2a'); R.orbTarget = new THREE.Color('#ff7a2a');
    const orbMat = new THREE.MeshBasicMaterial({ color: '#ff7a2a', fog: false }); R.orbMat = orbMat;
    const orb = part(U.octa, orbMat, [0, 1.38, 0], [0.2, 0.32, 0.2]); staff.add(orb); R.orb = orb;
    const haloMat = new THREE.MeshBasicMaterial({ color: '#ff7a2a', map: glowTex(), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); R.haloMat = haloMat;
    const halo = part(new THREE.PlaneGeometry(1, 1), haloMat, [0, 1.38, 0], [1.2, 1.2, 1]); halo.renderOrder = 4; staff.add(halo); R.halo = halo;
    // armas na mão direita (pedido do usuário): só aparece a da mão principal equipada; o cajado é o item ITEM_CAJADO_DE_MADEIRA_SIMPLES
    R.held = { staff };
    const hold = (k, parts) => { const g = new THREE.Group(); g.position.set(0, -0.54, 0.02); g.visible = false; g.add(mesh(parts, bodyMat)); R.armR.add(g); R.held[k] = g; };
    hold('dagger', [[U.box, '#3a2a1e', [0, -0.02, 0], [0.05, 0.16, 0.05]], [U.box, ST, [0, 0.08, 0], [0.14, 0.03, 0.05]], [U.cone4, '#a7a9ac', [0, 0.27, 0], [0.06, 0.34, 0.025]]]);
    hold('sword', [[U.box, '#3a2a1e', [0, -0.02, 0], [0.05, 0.2, 0.05]], [U.box, ST, [0, 0.1, 0], [0.24, 0.04, 0.06]], [U.box, '#b9bcc0', [0, 0.55, 0], [0.07, 0.85, 0.02]], [U.cone4, '#b9bcc0', [0, 1.02, 0], [0.07, 0.12, 0.02]]]);
    hold('bow', [[U.box, '#5a3d26', [0, 0, 0], [0.05, 0.3, 0.05]], [U.box, '#5a3d26', [0, 0.42, 0.12], [0.045, 0.6, 0.045], [-0.35, 0, 0]], [U.box, '#5a3d26', [0, -0.42, 0.12], [0.045, 0.6, 0.045], [0.35, 0, 0]], [U.box, '#e8e0cc', [0, 0, 0.27], [0.012, 1.3, 0.012]]]);
    hold('hammer', [[cylG(0.03, 0.03, 1.0, 6), '#4a3626', [0, 0.25, 0]], [U.box, ST2, [0, 0.78, 0], [0.34, 0.2, 0.2]]]);
    hold('spear', [[cylG(0.025, 0.025, 2.0, 6), '#4a3626', [0, 0.4, 0]], [U.cone4, '#b9bcc0', [0, 1.5, 0], [0.08, 0.28, 0.04]]]);
    hold('book', [[U.box, '#5a2a2a', [0, 0.05, 0.05], [0.22, 0.28, 0.06]], [U.box, '#e8e0cc', [0, 0.05, 0.085], [0.2, 0.26, 0.01]]]);
    staff.visible = false;
    // espada curta no quadril
    const sword = new THREE.Group(); sword.position.set(-0.22, 0.02, -0.03); sword.rotation.set(0.32, 0, 0.06); body.add(sword);
    sword.add(mesh([[U.box, '#2a2220', [0, -0.36, 0], [0.05, 0.62, 0.07]], [U.box, ST, [0, -0.04, 0], [0.04, 0.05, 0.075]], [U.box, ST, [0, 0.03, 0], [0.17, 0.03, 0.05]], [cylG(0.02, 0.02, 0.15, 6), LE2, [0, 0.12, 0]], [U.box, ST, [0, -0.66, 0], [0.06, 0.05, 0.085]]], bodyMat));
    sword.add(part(U.octa, glowMat, [0, 0.21, 0], [0.06, 0.09, 0.06]));
    // pernas: calça, bota alta, joelheira, cintas
    const leg = (sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.13, 0, 0); body.add(p);
      p.add(mesh([[cylG(0.105, 0.085, 0.46, 6), '#4c423b', [0, -0.24, 0]], [cylG(0.108, 0.088, 0.42, 6), '#5a3a24', [0, -0.66, 0]], [cylG(0.112, 0.112, 0.04, 6), ST, [0, -0.52, 0]], [cylG(0.095, 0.095, 0.04, 6), ST, [0, -0.78, 0]],
        [U.box, '#4a301c', [0, -0.83, 0.07], [0.19, 0.09, 0.34]], [U.octa, ST, [0, -0.44, 0.085], [0.15, 0.17, 0.11]], [U.box, ST2, [0, -0.85, 0.2], [0.14, 0.05, 0.06]]], bodyMat));
      return p;
    };
    R.legL = leg(-1); R.legR = leg(1);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.06; root.add(blob); R.blob = blob;
    R.phase = 0; R.flash = 0; R.faceAng = 0; R.pulse = 0; R.swayV = 0; R.prevAng = 0;
    return R;
  }
  const kael = buildKael();
  scene.add(kael.root);
  // Capa de tecido (web3d/lib/cloth-cape.js): ombros de Kael são as âncoras; colisores = cápsulas do corpo; vento do WindManager. A capa em tiras antiga fica oculta quando a nova existe.
  kael.shL = new THREE.Object3D(); kael.shR = new THREE.Object3D();
  kael.shL.position.set(0.25, 0.6, -0.13); kael.shR.position.set(-0.25, 0.6, -0.13); kael.upper.add(kael.shL, kael.shR);
  let cape = null, capeQ = '';
  const capeCols = [0, 1, 2, 3, 4, 5].map(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.1 }));
  const capeW = [0, 0, 0];
  const capeWindFn = (x, y, z, t) => { const k = 0.8 + 0.35 * Math.sin(t * 2.1 + x * 1.7 + z * 1.3); return [capeW[0] * k, capeW[1] + Math.sin(t * 3.1 + z) * 0.25 * capeW[2], capeW[2] * k]; };
  function setupCape() {
    const q = qState.profile;
    if (q === 'verylow') { // sem capa de tecido: volta a capa simples em tiras
      if (cape) { scene.remove(cape.mesh); cape.dispose(); cape = null; }
      capeQ = q; if (kael.cape) kael.cape.visible = true; return;
    }
    if (cape && capeQ === q) return;
    if (cape) { scene.remove(cape.mesh); cape.dispose(); cape = null; }
    cape = AL.clothCape.createCape({ anchors: [kael.shL, kael.shR], width: 0.54, length: 1.18, quality: q }); capeQ = q;
    cape.mesh.castShadow = PROF[q].shadows; scene.add(cape.mesh);
    if (kael.cape) kael.cape.visible = false;
  }
  const cLocal = [[kael.upper, [0, -0.2, 0], [0, 0.55, 0], 0.17], [kael.legL, [0, -0.05, 0], [0, -0.8, 0], 0.1], [kael.legR, [0, -0.05, 0], [0, -0.8, 0], 0.1], [kael.armL, [0, -0.05, 0], [0, -0.45, 0], 0.075], [kael.armR, [0, -0.05, 0], [0, -0.45, 0], 0.075]];
  // Modelo .glb opcional de Kael: troca só a aparência do corpo. Pose, capa e animações continuam no modelo de blocos (não aplicadas ao .glb).
  let kaelGlb = null; // { scene, name } quando um .glb está em uso
  function setKaelStatus(msg, bad) { const el = $('charModelStatus'); if (el) { el.textContent = msg; el.style.color = bad ? '#ff8a6a' : ''; } }
  function setKaelBodyVisible(v) { kael.root.children.forEach((c) => { if (c !== kael.blob && (!kaelGlb || c !== kaelGlb.scene)) c.visible = v; }); }
  function clearKaelGlb() {
    const old = kaelGlb; kaelGlb = null;
    if (old) { kael.root.remove(old.scene); old.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); }
    setKaelBodyVisible(true);
  }
  function loadKaelFile(file) {
    const fr = new FileReader();
    fr.onerror = () => setKaelStatus('Não foi possível ler o arquivo.', true);
    fr.onload = () => {
      const buf = fr.result;
      const chk = KM.checkGlbFile({ name: file.name, size: file.size, header: buf.slice(0, 12) });
      if (!chk.ok) { setKaelStatus(chk.reason, true); return; }
      new THREE.GLTFLoader().parse(buf, '', (gltf) => {
        clearKaelGlb();
        const sc = gltf.scene;
        sc.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(sc), h = (b.max.y - b.min.y) || 1;
        sc.scale.setScalar(1.85 / h); sc.updateMatrixWorld(true); // altura de referência ~1,85 m
        sc.position.y -= new THREE.Box3().setFromObject(sc).min.y; // pés no chão
        sc.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        kael.root.add(sc); kaelGlb = { scene: sc, name: file.name };
        setKaelBodyVisible(false);
        setKaelStatus(KM.kaelModelStatus({ source: 'glb', name: file.name }).text, false);
      }, () => setKaelStatus('O .glb não pôde ser lido (arquivo corrompido ou com recursos externos).', true));
    };
    fr.readAsArrayBuffer(file);
  }
  const capeColsUsed = [], capeLast = { x: 0, y: 4 };
  function updateCape(dt) {
    if (!cape || dt <= 0) return;
    const gy = groundY(chr.pos.x, chr.pos.y), hv = { x: chr.vel.x, y: 0, z: chr.vel.y };
    if (Math.hypot(chr.pos.x - capeLast.x, chr.pos.y - capeLast.y) > 4) { capeQ = ''; setupCape(); } // teletransporte/renascimento/carga: recria a capa no lugar
    capeLast.x = chr.pos.x; capeLast.y = chr.pos.y;
    kael.root.updateMatrixWorld(true);
    capeColsUsed.length = 0;
    if (capeQ !== 'low') for (let i = 0; i < (capeQ === 'high' ? 5 : 3); i++) { const c = cLocal[i], o = capeCols[i]; o.a.set(c[1][0], c[1][1], c[1][2]).applyMatrix4(c[0].matrixWorld); o.b.set(c[2][0], c[2][1], c[2][2]).applyMatrix4(c[0].matrixWorld); o.r = c[3]; capeColsUsed.push(o); }
    const wv = windMgr.sample(chr.pos.x, chr.pos.y, gy + 1.2, fwind.time); // m/s (x,y horizontais) -> aceleração da capa (eixos three: x, y, z)
    capeW[0] = wv.x * 0.45; capeW[1] = wv.z * 0.45; capeW[2] = wv.y * 0.45;
    cape.update(dt, { heroVelocity: hv, wind: capeWindFn, bodyColliders: capeColsUsed, ground: groundY });
  }
  const swingKey = (p) => (p < 0.3 ? lerp(0.2, -2.7, p / 0.3) : p < 0.55 ? lerp(-2.7, -0.2, (p - 0.3) / 0.25) : lerp(-0.2, 0, (p - 0.55) / 0.45));
  // Alvos de pose por estado (src/animation.js manda o estado; aqui só se desenha).
  function poseFor(st, p, ph, speed, t) {
    const o = { aL: 0, aR: 0, lL: 0, lR: 0, lean: 0, twist: 0, bob: 0, crouch: 0, cape: 0.15, aLz: 0.06, aRz: -0.06, tilt: 0 };
    switch (st) {
      case 'idle': o.aL = Math.sin(t * 1.6) * 0.05 + 0.04; o.aR = -Math.sin(t * 1.6) * 0.05; o.bob = Math.sin(t * 2.2) * 0.012; o.cape = 0.12 + Math.sin(t * 1.3) * 0.04; break;
      case 'walk': o.lL = Math.sin(ph) * 0.7; o.lR = -o.lL; o.aL = -o.lL * 0.7; o.aR = -o.lR * 0.4; o.bob = Math.abs(Math.sin(ph)) * 0.04; o.lean = 0.06; o.cape = 0.3; o.twist = Math.sin(ph) * 0.07; break;
      case 'run': o.lL = Math.sin(ph) * 1.0; o.lR = -o.lL; o.aL = -o.lL * 1.0 - 0.3; o.aR = -o.lR * 0.5 - 0.1; o.bob = Math.abs(Math.sin(ph)) * 0.075; o.lean = 0.24; o.cape = 0.75; o.twist = Math.sin(ph) * 0.12; break;
      case 'turn': o.twist = Math.sin(p * Math.PI) * 0.7; o.lean = 0.1; o.aL = -0.3; o.aR = 0.2; break;
      case 'jump': o.lL = -0.7; o.lR = 0.3; o.aL = -2.3; o.aR = -2.0; o.cape = 0.9; o.lean = 0.05; break;
      case 'fall': o.lL = 0.35; o.lR = -0.25; o.aL = -0.9; o.aR = -0.8; o.aLz = 0.9; o.aRz = -0.9; o.cape = 1.0; break;
      case 'land': o.crouch = 0.16 * (1 - p); o.lL = -0.5; o.lR = -0.5; o.aL = -0.5; o.aR = -0.4; o.lean = 0.2; break;
      case 'interact': o.aR = swingKey(p); o.twist = p < 0.3 ? -0.5 * (p / 0.3) : lerp(-0.5, 0.4, clamp((p - 0.3) / 0.25, 0, 1)) * (1 - clamp((p - 0.6) / 0.4, 0, 1)); o.aL = -0.3; o.lean = p > 0.3 && p < 0.6 ? 0.25 : 0; o.lL = -0.25; o.lR = 0.25; break;
      case 'cast': // 3 etapas (cast dura MIN_TIME.cast = 0,5 s): formação 0–50%, lançamento 50–80%, resíduo 80–100%
        if (p < 0.5) { o.aL = o.aR = lerp(-0.4, -1.4, p / 0.5); o.lean = -0.15 + 0.1 * (p / 0.5); }
        else if (p < 0.8) { o.aL = o.aR = -1.9; o.lean = 0.3; }
        else { const q = (p - 0.8) / 0.2; o.aL = o.aR = lerp(-1.9, -0.6, q); o.lean = 0.3 - 0.3 * q; }
        o.aLz = 0.25; o.aRz = -0.25; o.lL = -0.2; o.lR = 0.2; o.cape = 0.5; break;
      case 'hurt': o.lean = -0.35; o.aL = 0.5; o.aR = 0.7; o.aLz = 0.5; o.aRz = -0.5; o.bob = -0.03; o.lL = 0.3; o.lR = -0.3; o.cape = 0.6; break;
      case 'death': o.aL = 0.4; o.aR = 0.4; o.aLz = 0.7; o.aRz = -0.7; o.cape = 0.2; break;
      default: break;
    }
    return o;
  }
  // poses de terreno (nado, escalada, deslize): substituem a pose do estado de animação enquanto o terreno manda
  function poseTerrain(m, ph) {
    const o = { aL: 0, aR: 0, lL: 0, lR: 0, lean: 0, twist: 0, bob: 0, crouch: 0, cape: 0.2, aLz: 0.06, aRz: -0.06, tilt: 0 };
    if (m === 'swim') { o.aL = -1.4 + Math.sin(ph) * 0.9; o.aR = -1.4 - Math.sin(ph) * 0.9; o.aLz = 0.2; o.aRz = -0.2; o.lean = 0.9; o.lL = Math.sin(ph * 0.5) * 0.4; o.lR = -o.lL; o.bob = -0.08; o.cape = 0.5; }
    else if (m === 'climb') { o.aL = -2.2 + Math.sin(ph) * 0.35; o.aR = -2.2 - Math.sin(ph) * 0.35; o.lL = 0.25 + Math.sin(ph) * 0.5; o.lR = 0.25 - Math.sin(ph) * 0.5; o.lean = 0.3; o.aLz = 0.2; o.aRz = -0.2; o.cape = 0.35; }
    else if (m === 'slide') { o.lean = 0.45; o.aL = -0.2; o.aR = -0.2; o.aLz = 0.9; o.aRz = -0.9; o.lL = -0.35; o.lR = -0.35; o.cape = 0.9; }
    return o;
  }
  // brilho do cristal ao longo da conjuração: sobe na formação, pica no lançamento, dissipa no resíduo
  function castPulse(p) { if (p < 0.5) return 1 + (p / 0.5) * 0.5; if (p < 0.8) return 1.5 + Math.sin((p - 0.5) / 0.3 * Math.PI) * 0.4; return 1.5 * (1 - (p - 0.8) / 0.2) + 0.9 * ((p - 0.8) / 0.2); }
  const ease = (cur, tar, k) => cur + (tar - cur) * k;
  const _tip = new THREE.Vector3();
  const staffTip = (out) => { kael.orb.getWorldPosition(out); return out; };
  function poseKael(R, anim, dt, speed, t, facing, terr) {
    const st = anim.state, k = 1 - Math.exp(-(st === 'interact' || st === 'cast' ? 30 : 16) * dt);
    R.phase += dt * (st === 'run' ? (speed > 5.5 ? 15.5 : 11.5) : 7.5) * (speed > 0.1 ? 1 : 0);
    const o = terr && terr !== 'walk' ? poseTerrain(terr, R.phase) : poseFor(st, anim.progress, R.phase, speed, t);
    R.armL.rotation.x = ease(R.armL.rotation.x, o.aL, k); R.armR.rotation.x = ease(R.armR.rotation.x, o.aR, k);
    R.armL.rotation.z = ease(R.armL.rotation.z, o.aLz, k); R.armR.rotation.z = ease(R.armR.rotation.z, o.aRz, k);
    R.legL.rotation.x = ease(R.legL.rotation.x, o.lL, k); R.legR.rotation.x = ease(R.legR.rotation.x, o.lR, k);
    R.upper.rotation.x = ease(R.upper.rotation.x, o.lean, k); R.upper.rotation.y = ease(R.upper.rotation.y, o.twist, k);
    R.body.position.y = ease(R.body.position.y, 0.88 + o.bob - o.crouch, k);
    R.upper.scale.y = 1 + (st === 'idle' ? Math.sin(t * 2.2) * 0.012 : 0); // respiração contínua no idle (o peito sobe e desce)
    // capa: seção de cima segue a pose; a de baixo balança com atraso (e inclina para o lado ao girar)
    const sw = Math.sin(t * 5) * 0.05 * (0.3 + speed * 0.2), swing = Math.sin(R.phase * 0.5) * 0.1 * Math.min(1, speed * 0.3);
    R.cape.rotation.x = ease(R.cape.rotation.x, o.cape + sw, k);
    R.capeLow.rotation.x = ease(R.capeLow.rotation.x, o.cape * 0.55 + Math.sin(t * 4.2 - 1.2) * 0.1 * (0.35 + speed * 0.25), k * 0.6);
    R.cape.rotation.z = ease(R.cape.rotation.z, swing + R.swayV * 0.9, k); R.capeLow.rotation.z = ease(R.capeLow.rotation.z, -swing * 1.4 + R.swayV * 1.6, k * 0.6);
    // brilho das runas e do cristal; pulso ao conjurar
    R.pulse = Math.max(0, R.pulse - dt * 2.4);
    const pul = st === 'cast' ? castPulse(anim.progress) : 1 + Math.sin(t * 3) * 0.06;
    R.orb.scale.set(0.2 * pul * (1 + R.pulse * 0.5), 0.32 * pul * (1 + R.pulse * 0.5), 0.2 * pul * (1 + R.pulse * 0.5));
    R.orb.rotation.y = t * 1.4;
    R.orbCol.lerp(R.orbTarget, 1 - Math.exp(-7 * dt));
    R.orbMat.color.copy(R.orbCol).multiplyScalar(1.0 + R.pulse * 0.6); R.haloMat.color.copy(R.orbCol);
    R.haloMat.opacity = 0.4 + 0.1 * Math.sin(t * 3) + R.pulse * 0.4; R.halo.scale.setScalar(1.1 + R.pulse * 0.9 + Math.sin(t * 2.4) * 0.05); R.halo.lookAt(camera.position);
    R.glowMat.color.copy(GLOW_A).lerp(GLOW_B, 0.5 + 0.5 * Math.sin(t * 2.2)).multiplyScalar(0.9 + R.pulse * 0.5);
    if (staffLight) { staffTip(_tip); staffLight.position.copy(_tip); staffLight.color.copy(R.orbCol); staffLight.intensity = (5 + Math.sin(t * 3) * 0.8 + Math.sin(t * 19) * 0.5 + Math.sin(t * 31 + 2) * 0.3) + R.pulse * 14; }
    // direção
    const targetAng = Math.atan2(facing.x, facing.y);
    let d = targetAng - R.faceAng; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    R.faceAng += d * (1 - Math.exp(-14 * dt));
    R.swayV = ease(R.swayV, clamp(d * 0.5, -0.5, 0.5), 1 - Math.exp(-6 * dt));
    R.root.rotation.y = R.faceAng;
    R.root.rotation.x = st === 'death' ? -Math.PI / 2 * Math.min(1, anim.progress * 1.2) : 0;
    R.flash = Math.max(0, R.flash - dt * 4.5);
    for (const m of heroMats) m.emissive.setRGB(R.flash * 0.5, R.flash * 0.05, R.flash * 0.05);
    R.blob.visible = true; // sombra de contato sempre presente: ancora os pés mesmo com sombra projetada
    R.blob.material.opacity = renderer.shadowMap.enabled ? 0.2 : 0.3;
  }

  // ---------- monstros procedurais ----------
  const SPEC = {
    MOB_001: { a: 'quad', c1: '#6d6c70', c2: '#3c3c40', s: 0.95, fangs: 1 },
    MOB_002: { a: 'quad', c1: '#4a3a3a', c2: '#2a2020', s: 1.15, flame: 1, nohead: 1 },
    MOB_003: { a: 'biped', c1: '#6b8a3a', c2: '#c4562a', s: 0.8, hair: 1 },
    MOB_004: { a: 'quad', c1: '#8b8478', c2: '#5c574e', s: 1.0, long: 1 },
    MOB_005: { a: 'quad', c1: '#3a2f55', c2: '#d46a2a', s: 1.15, tails: 3, flame: 0 },
    MOB_006: { a: 'wing', c1: '#3f8a6a', c2: '#e8c24a', s: 1.5 },
    MOB_007: { a: 'quad', c1: '#7d8896', c2: '#444c58', s: 1.3, fangs: 2 },
    MOB_008: { a: 'quad', c1: '#c4a24a', c2: '#2b2418', s: 1.05, ears: 2 },
    MOB_009: { a: 'biped', c1: '#a8382c', c2: '#2c1a18', s: 1.45, horns: 1 },
    MOB_010: { a: 'snake', c1: '#c0501c', c2: '#ffb347', s: 1.2 },
  };
  const RARITY_S = { comum: 1, incomum: 1.05, raro: 1.15, raro_alfa: 1.25, elite: 1.2 };
  const monGeo = {};
  const mg = (k, f) => monGeo[k] || (monGeo[k] = f());
  function buildMonster(id, def) {
    const sp = SPEC[id] || { a: 'biped', c1: '#5a4a6a', c2: '#2a2030', s: 2.2, horns: 1 };
    const eye = ecolor((def.elements.primary || [])[0]);
    const mat = vcMat();
    const root = new THREE.Group(); root.rotation.order = 'YXZ';
    const inner = new THREE.Group(); root.add(inner); inner.scale.setScalar(sp.s * (RARITY_S[def.rarity] || 1.6));
    const M = { root, inner, mat, legs: [], arms: [], extras: [], sp, eye, height: 1.6 };
    const addLeg = (x, y, z, w, h) => { const g = mg('leg' + w + h + sp.c2, () => bake([[U.box, sp.c2, [0, -h / 2, 0], [w, h, w]]])); const p = new THREE.Group(); p.position.set(x, y, z); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.legs.push(p); return p; };
    const flameMat = new THREE.MeshBasicMaterial({ color: eye, fog: true }); M.flameMat = flameMat;
    if (sp.a === 'quad') {
      const L = sp.long ? 1.6 : 1.25;
      const parts = [[U.ico, sp.c1, [0, 0.78, 0], [0.7, 0.6, L]], [U.box, sp.c1, [0, 0.9, L * 0.25], [0.5, 0.4, 0.5]]];
      if (!sp.nohead) {
        parts.push([U.ico, sp.c1, [0, 1.0, L * 0.55 + 0.1], [0.42, 0.4, 0.5]], [U.box, sp.c2, [0, 0.93, L * 0.55 + 0.4], [0.22, 0.2, 0.3]],
          [U.box, eye, [-0.1, 1.06, L * 0.55 + 0.32], [0.07, 0.06, 0.04]], [U.box, eye, [0.1, 1.06, L * 0.55 + 0.32], [0.07, 0.06, 0.04]]);
        const ears = sp.ears === 2 ? 0.34 : 0.22;
        parts.push([U.cone, sp.c2, [-0.14, 1.28, L * 0.55], [0.13, ears, 0.13]], [U.cone, sp.c2, [0.14, 1.28, L * 0.55], [0.13, ears, 0.13]]);
      } else {
        parts.push([U.box, sp.c2, [0, 1.02, L * 0.55 + 0.1], [0.3, 0.3, 0.3]]);
        const fl = new THREE.Mesh(mg('flameC', () => new THREE.ConeGeometry(0.28, 0.7, 5)), flameMat); fl.position.set(0, 1.4, L * 0.55 + 0.1); inner.add(fl); M.flame = fl;
      }
      if (sp.fangs) parts.push([U.cone, '#e8e2d0', [-0.07, 0.8, L * 0.55 + 0.45], [0.05, 0.16 * sp.fangs, 0.05], [Math.PI, 0, 0]], [U.cone, '#e8e2d0', [0.07, 0.8, L * 0.55 + 0.45], [0.05, 0.16 * sp.fangs, 0.05], [Math.PI, 0, 0]]);
      const nt = sp.tails || 1;
      for (let i = 0; i < nt; i++) parts.push([U.cone, sp.c2, [(i - (nt - 1) / 2) * 0.25, 0.92, -L * 0.5 - 0.25], [0.15, 0.8, 0.15], [-1.25, 0, (i - (nt - 1) / 2) * 0.5]]);
      inner.add(new THREE.Mesh(mg('q' + id, () => bake(parts)), mat));
      addLeg(-0.22, 0.6, L * 0.32, 0.17, 0.62); addLeg(0.22, 0.6, L * 0.32, 0.17, 0.62); addLeg(-0.22, 0.6, -L * 0.32, 0.17, 0.62); addLeg(0.22, 0.6, -L * 0.32, 0.17, 0.62);
      M.height = 1.5;
    } else if (sp.a === 'biped') {
      const parts = [[U.ico, sp.c1, [0, 1.2, 0], [0.7, 0.85, 0.5]], [U.ico, sp.c1, [0, 1.85, 0.03], [0.4, 0.42, 0.4]], [U.box, eye, [-0.1, 1.9, 0.19], [0.07, 0.06, 0.04]], [U.box, eye, [0.1, 1.9, 0.19], [0.07, 0.06, 0.04]], [U.box, sp.c2, [0, 0.78, 0], [0.5, 0.18, 0.34]]];
      if (sp.horns) parts.push([U.cone, '#e8dfc8', [-0.17, 2.18, 0], [0.1, 0.32, 0.1], [0, 0, 0.4]], [U.cone, '#e8dfc8', [0.17, 2.18, 0], [0.1, 0.32, 0.1], [0, 0, -0.4]]);
      if (sp.hair) parts.push([U.cone, sp.c2, [0, 2.2, -0.02], [0.45, 0.55, 0.45]]);
      inner.add(new THREE.Mesh(mg('b' + id, () => bake(parts)), mat));
      addLeg(-0.2, 0.85, 0, 0.22, 0.85); addLeg(0.2, 0.85, 0, 0.22, 0.85);
      for (const sx of [-1, 1]) { const g = mg('arm' + sp.c2, () => bake([[U.box, sp.c1, [0, -0.35, 0], [0.18, 0.72, 0.18]]])); const p = new THREE.Group(); p.position.set(sx * 0.5, 1.5, 0); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.arms.push(p); }
      M.height = 2.6;
    } else if (sp.a === 'wing') {
      inner.add(new THREE.Mesh(mg('w' + id, () => bake([[U.ico, sp.c1, [0, 0, 0], [0.55, 0.5, 1.2]], [U.ico, sp.c1, [0, 0.12, 0.7], [0.3, 0.3, 0.38]], [U.cone, sp.c2, [0, 0.08, 1.05], [0.12, 0.34, 0.12], [Math.PI / 2, 0, 0]], [U.box, eye, [-0.08, 0.2, 0.84], [0.06, 0.06, 0.04]], [U.box, eye, [0.08, 0.2, 0.84], [0.06, 0.06, 0.04]], [U.cone, sp.c2, [0, 0, -0.9], [0.3, 1.0, 0.1], [-Math.PI / 2, 0, 0]]])), mat));
      inner.position.y = 0;
      for (const sx of [-1, 1]) { const g = mg('wing' + sp.c2, () => bake([[U.box, sp.c2, [sx * 0.7, 0, 0], [1.4, 0.05, 0.7]]])); const p = new THREE.Group(); p.position.set(sx * 0.2, 0.1, 0); p.add(new THREE.Mesh(g, mat)); inner.add(p); M.arms.push(p); }
      M.fly = 1.9; M.height = 3.2;
    } else { // snake
      M.segs = [];
      const sg = mg('seg' + sp.c1, () => bake([[U.ico, sp.c1, [0, 0, 0], [1, 1, 1]]]));
      for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(sg, mat); const sc = i === 0 ? 0.62 : 0.55 - i * 0.03; m.scale.setScalar(sc * 1.5); inner.add(m); M.segs.push(m); }
      const fl = new THREE.Mesh(mg('flameC', () => new THREE.ConeGeometry(0.28, 0.7, 5)), flameMat); fl.position.set(0, 0.7, 0); M.segs[0].add(fl); fl.scale.setScalar(0.5); M.flame = fl;
      M.height = 1.6;
    }
    const blob = new THREE.Mesh(mg('blobG', () => new THREE.CircleGeometry(0.8, 12)), mg('blobM', () => new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.07; root.add(blob); M.blob = blob;
    return M;
  }
  // barra de vida flutuante + marcas de aura
  const barGeo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  const barBgMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65, depthTest: false, depthWrite: false, fog: false });
  const hpMat = new THREE.MeshBasicMaterial({ color: '#d4463c', depthTest: false, depthWrite: false, fog: false });
  const auraMats = {};
  const auraBarMat = (el) => auraMats['b' + el] || (auraMats['b' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), depthTest: false, depthWrite: false, fog: false }));
  const ringGeo = new THREE.RingGeometry(0.85, 1.0, 30).rotateX(-Math.PI / 2);
  const orbGeo = new THREE.IcosahedronGeometry(0.16, 0);
  const auraRingMat = (el) => auraMats['r' + el] || (auraMats['r' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  const auraOrbMat = (el) => auraMats['o' + el] || (auraMats['o' + el] = new THREE.MeshBasicMaterial({ color: ecolor(el), fog: false }));

  const mons = [];
  let monUid = 1;
  function spawnMonster(id, x, z, key, ch) {
    const def = Combat.spawnMonster(data, id);
    def.uid = monUid++; def.pos = { x, y: z };
    const M = buildMonster(id, def);
    const m = { def, id, M, key, ch, pos: def.pos, facing: { x: Math.sin(hash2(Math.floor(x), Math.floor(z), 3) * 6.28), y: Math.cos(hash2(Math.floor(x), Math.floor(z), 3) * 6.28) }, home: { x, y: z }, st: 'idle', atkCd: rnd(0.5, 1.5), atkT: 0, phase: Math.random() * 6, dying: false, deathT: 0, flash: 0, impactAt: 0, wander: null, wt: rnd(1, 4), tickAcc: 0, speed: 0, aggro: id.startsWith('BOSS') ? 26 : 15 + (def.level > 30 ? 4 : 0), auraViz: {} };
    m.bar = new THREE.Group(); m.bar.renderOrder = 20;
    const bg = new THREE.Mesh(barGeo, barBgMat); bg.scale.set(1.3, 0.16, 1); bg.position.x = -0.65; bg.renderOrder = 20;
    m.fill = new THREE.Mesh(barGeo, hpMat); m.fill.scale.set(1.24, 0.1, 1); m.fill.position.set(-0.62, 0, 0.001); m.fill.renderOrder = 21;
    m.bar.add(bg, m.fill); m.bar.position.y = M.height * (M.sp.s * (RARITY_S[def.rarity] || 1.6)) + 0.5 + (M.fly || 0);
    M.root.add(m.bar);
    M.root.position.set(x, groundY(x, z), z);
    scene.add(M.root); mons.push(m);
    return m;
  }
  function removeMonster(m) {
    crRelease(m);
    scene.remove(m.M.root); m.M.mat.dispose(); m.M.flameMat.dispose();
    const i = mons.indexOf(m); if (i >= 0) mons.splice(i, 1);
    if (m.ch) { const c = m.ch.mons.indexOf(m); if (c >= 0) m.ch.mons.splice(c, 1); }
    if (focus === m) focus = null;
  }

  // ---------- estado do herói ----------
  const mastery = {}; Object.keys(tb.elements).forEach((e) => (mastery[e] = 5));
  const stam = createStamina(100), dash = { t: 0, cd: 0, until: -1, dx: 0, dy: 0, trail: 0 };
  let shiftHeld = false, lastSprint = false;
  const hero = { id: 'HERO', stats: heroStats(1), hp: 0, mana: 0, level: 1, mastery, cooldowns: {}, defeated: [], statuses: {} };
  hero.hp = hero.stats.hp; hero.mana = hero.stats.mana;
  const equipment = {}; hero.equipment = equipment; // slot -> itemId; o motor de combate (src/equipment.js) soma ataque/defesa/magia dos itens equipados quando `hero.equipment` existe
  const heroDef = () => Combat.equipment.combatStats(data, hero).defense; // defesa base + equipamentos (dano recebido)
  const chr = Chr.createCharacter({ pos: { x: 0, y: 4 }, facing: { x: 0, y: -1 } });
  hero.pos = chr.pos;
  const anim = Anim.createAnimation('idle');
  const WATER_VIS = WATER + 0.55; // superfície desenhada da água (water.position.y)
  const STAFF_ID = 'ITEM_CAJADO_DE_MADEIRA_SIMPLES'; // cajado inicial do Kael (item real: volta à bolsa ao equipar outra arma)
  let firstPerson = false, heldId, indoor = false; // câmera em 1ª pessoa (V ou botão do olho); arma mostrada na mão
  const _fpD = new THREE.Vector3();
  let now = 0, dead = false, lastHit = -99, camYaw = -Math.PI / 2, pitchScale = 1, paused = true, timeLock = null, forcedWeather = null;
  const cam = Cam.createCamera({ yaw: camYaw, focus: { x: chr.pos.x, y: chr.pos.y }, pos: { x: chr.pos.x, y: chr.pos.y + 8 } });
  let focus = null;
  const later = [];
  const after = (dt, fn) => later.push({ t: now + dt, fn });

  // ---------- notificações (toasts) e HUD ----------
  // Sem registro de ações na tela: só toasts de item ganho, erro, nível, magia destravada e missão. Cada um dura TOAST_MS e some com fade curto; no máximo TOAST_MAX empilhados.
  const toastsEl = $('toasts'), TOAST_MS = 2000, TOAST_MAX = 3, FADE_MS = 180, newItems = new Set();
  function dropToast(el) { clearTimeout(el._t); if (el.parentNode) el.parentNode.removeChild(el); }
  function armToast(el) {
    clearTimeout(el._t); el.classList.remove('out');
    el._t = setTimeout(() => { if (RM) { dropToast(el); return; } el.classList.add('out'); el._t = setTimeout(() => dropToast(el), FADE_MS); }, TOAST_MS);
  }
  function toast(msg, cls, key) { // mensagem igual (ou mesma chave) ainda visível: reaproveita o toast e reinicia o tempo
    let el = null;
    for (const c of toastsEl.children) if (c._key === (key || msg)) el = c;
    if (el) { el.textContent = msg; armToast(el); return el; }
    el = document.createElement('div'); el._key = key || msg; el.className = 'toast' + (cls ? ' ' + cls : ''); el.textContent = msg; toastsEl.appendChild(el);
    while (toastsEl.children.length > TOAST_MAX) dropToast(toastsEl.firstChild);
    armToast(el); return el;
  }
  const toastBad = (msg) => toast(msg, 'bad');
  function toastItem(id, qty, how) { // item ganho/coletado: soma quantidades repetidas enquanto o toast está visível; marca como novo na bolsa
    const name = itemName(id), key = 'i:' + id, q = qty || 1; let tot = q;
    for (const c of toastsEl.children) if (c._key === key) tot += c._qty || 0;
    const el = toast('+' + tot + ' ' + name + (how ? ' (' + how + ')' : ''), '', key); el._qty = tot; newItems.add(id);
  }
  const hotbar = $('hotbar'), slotsEl = $('slots'), slots = [];
  let unlocked = STARTER_SPELLS.slice(), hotIds = STARTER_SPELLS.slice(), loadout = SB.createLoadout(STARTER_SPELLS); // loadout: 9 posições (src/spellbookUi.js); hotIds = o mesmo, sem vazios no fim
  const spellList = [...data.maps.spells.values()];
  function rebuildHotbar() { // slots = loadout do Grimório (escolha do jogador); mostra até o último slot preenchido (mín. 3); slot vazio abre o Grimório
    loadout = SB.sanitize(loadout, unlocked); hotIds = loadout.slice(); slots.length = 0; slotsEl.textContent = '';
    let n = 3; loadout.forEach((id, i) => { if (id) n = Math.max(n, i + 1); });
    slotsEl.style.setProperty('--n', n);
    for (let i = 0; i < n; i++) {
      const id = loadout[i], sp = id ? data.maps.spells.get(id) : null, b = document.createElement('button');
      b.type = 'button'; b.className = 'slot'; b.dataset.i = i;
      if (!sp) {
        b.classList.add('empty'); b.dataset.openGrim = String(i); b.setAttribute('aria-label', `Slot ${i + 1} vazio. Abrir o Grimório para escolher uma magia`); b.title = `Slot ${i + 1} vazio: abrir o Grimório (G)`;
        b.innerHTML = `<span class="k">${i + 1}</span><span class="c" style="display:block">vazio</span>`;
        slotsEl.appendChild(b); slots.push({ b, sp: null }); continue;
      }
      b.style.setProperty('--ec', ecolor(sp.school)); b.dataset.key = 'btn_spell_' + (i + 1);
      const cost = Combat.spellCost(data, sp, mastery[sp.school]);
      b.setAttribute('aria-label', `${sp.name}, tecla ${i + 1}, custo ${cost.type === 'mana' ? cost.amount + ' de mana' : 'vida'}, elemento ${ename(sp.school)}`);
      b.title = `${sp.name} (${i + 1}): ${sp.description}`;
      b.innerHTML = `<span class="k">${i + 1}</span>${glyph(sp.school)}<span class="c">${cost.type === 'mana' ? cost.amount : '-'}</span><span class="cd"></span><span class="t"></span>`;
      slotsEl.appendChild(b); slots.push({ b, sp, cost, cd: b.querySelector('.cd'), t: b.querySelector('.t') });
    }
  }
  // Destrava (regra no cabeçalho): sobe o domínio do elemento ao grau da magia, atualiza a barra e avisa.
  function applyUnlocks(announce) {
    const before = new Set(unlocked); unlocked = unlockedSpellIds(prog.level, spellList, unlocked);
    for (const id of unlocked) { const sp = data.maps.spells.get(id); if (sp && sp.grade > mastery[sp.school]) mastery[sp.school] = sp.grade; }
    const fresh = unlocked.filter((id) => !before.has(id));
    const placed = SB.autoPlace(SB.sanitize(loadout, unlocked), fresh); loadout = placed.loadout; // nova magia: primeiro slot livre, sem sobrescrever a escolha do jogador
    if (fresh.length || !slots.length) rebuildHotbar();
    if (panel === 'spell' && fresh.length) renderGrim();
    if (announce) for (const id of fresh) { const sp = data.maps.spells.get(id), pl = placed.placed.find((x) => x.id === id); toast('Magia destravada: ' + sp.name + (pl ? ' (tecla ' + (pl.slot + 1) + ')' : ' (Grimório)')); }
    return fresh;
  }
  let vlBad = 0; const VL_SECONDS = 6;
  const PNAME = { verylow: 'Muito baixa', low: 'Baixa', medium: 'Média', high: 'Alta' };
  const STN = { shocked: 'Eletrocutado', frozen: 'Congelado', slowed: 'Lento', blinded: 'Cego', corrupted: 'Corrompido', silenced: 'Silenciado', armor_shred: 'Armadura rasgada', mud_locked: 'Preso na lama', stealth: 'Furtivo', bleeding: 'Sangrando', regen: 'Regeneração' };
  const fmtClock = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  const WXN = { clear: 'Encoberto', cloudy: 'Nublado', rain: 'Chuva', storm: 'Tempestade', fog: 'Neblina' };
  let camDebug = null; // câmera livre para testes/capturas (AETH3D.camDebug = {x,y,z,lx,ly,lz})
  const touchUI = !!(W.matchMedia && W.matchMedia('(pointer:coarse)').matches);
  let lvTxt = '', badgeTxt = '', hudT = 0, fpsAcc = 0, fpsN = 0, fpsShown = 0, fpsTimer = 0, qAcc = 0, qN = 0;
  function updateHud(dt) {
    $('hpFill').style.width = (100 * clamp(hero.hp / hero.stats.hp, 0, 1)).toFixed(1) + '%';
    $('mpFill').style.width = (100 * clamp(hero.mana / hero.stats.mana, 0, 1)).toFixed(1) + '%';
    $('stFill').style.width = (100 * clamp(stam.cur / stam.max, 0, 1)).toFixed(1) + '%'; $('stBar').classList.toggle('exh', stam.exhausted);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
    hudT += dt; if (hudT < 0.1) return; hudT = 0;
    const need = Prog.xpForNextLevel(prog.level), xpP = need ? clamp(prog.xp / need, 0, 1) : 1;
    $('xpFill').style.width = (100 * xpP).toFixed(1) + '%'; $('xpTxt').textContent = need ? `XP ${prog.xp} / ${need}` : 'Nível máximo'; $('xpBar').setAttribute('aria-valuenow', Math.round(100 * xpP));
    const lv = `Nv ${prog.level}` + (prog.attributePoints > 0 ? ` +${prog.attributePoints} pts` : ''); if (lv !== lvTxt) { lvTxt = lv; $('lvl').textContent = lvTxt; }
    const nb = newItems.size, bt = nb > 0 ? String(Math.min(nb, 9)) + (nb > 9 ? '+' : '') : prog.attributePoints > 0 ? '!' : '';
    if (bt !== badgeTxt) { badgeTxt = bt; const bd = $('invBadge'); bd.hidden = !bt; bd.textContent = bt; $('invBtn').title = nb > 0 ? 'Inventário (I): ' + nb + ' item(ns) novo(s)' : prog.attributePoints > 0 ? 'Inventário (I): pontos de atributo disponíveis' : 'Inventário (I)'; }
    $('hpTxt').textContent = `${Math.max(0, Math.round(hero.hp))} / ${hero.stats.hp}`; $('mpTxt').textContent = `${Math.round(hero.mana)} / ${hero.stats.mana}`;
    $('hpBar').setAttribute('aria-valuenow', Math.round((100 * hero.hp) / hero.stats.hp)); $('mpBar').setAttribute('aria-valuenow', Math.round((100 * hero.mana) / hero.stats.mana)); $('stTxt').textContent = `${Math.round(stam.cur)} / ${stam.max}`; $('stBar').setAttribute('aria-valuenow', Math.round((100 * stam.cur) / stam.max));
    for (const s of slots) {
      if (!s.sp) continue;
      const cd = (hero.cooldowns[s.sp.id] || 0) - now, low = s.cost.type === 'mana' && hero.mana < s.cost.amount;
      s.b.classList.toggle('cool', cd > 0); s.b.classList.toggle('nomana', low); s.b.classList.toggle('off', cd > 0 || low || dead);
      s.cd.style.height = cd > 0 ? Math.min(100, (100 * cd) / Combat.spellCooldown(data, s.sp, mastery[s.sp.school])) + '%' : '0';
      s.t.textContent = cd > 0 ? Math.ceil(cd) : '';
    }
    const tg = $('target');
    if (focus && !focus.dying) {
      tg.hidden = false; $('tName').textContent = focus.def.name; $('tLvl').textContent = 'Nv ' + focus.def.level;
      $('tFill').style.width = (100 * clamp(focus.def.hp / focus.def.stats.hp, 0, 1)).toFixed(1) + '%'; $('tTxt').textContent = `${Math.max(0, Math.round(focus.def.hp))} / ${focus.def.stats.hp}`;
      let h = '';
      for (const [el, t0] of Object.entries(focus.def.auras)) { const left = AURA_WINDOW - (now - t0); if (left > 0) h += `<span class="chip" style="--c:${ecolor(el)}" title="${esc(ename(el))}">${glyph(el)}${left.toFixed(1)}s</span>`; }
      for (const [k, s] of Object.entries(focus.def.statuses || {})) if (s.until > now) h += `<span class="chip" style="--c:#ff9a5c">${esc(STN[k] || k.replace(/_/g, ' '))} ${(s.until - now).toFixed(0)}s</span>`;
      $('auras').innerHTML = h;
      const th = $('tHint'), bl = aim.reason === 'bloqueado', hint = bl ? 'Sem linha de visão' : aim.reason === 'fora_de_visao' || aim.reason === 'fora_de_alcance' ? 'Alvo saindo de alcance...' : touchUI ? 'Toque em Alvo para trocar' : '<kbd>Tab</kbd> troca de alvo';
      if (th.dataset.h !== hint) { th.dataset.h = hint; th.innerHTML = hint; th.classList.toggle('bad', bl); }
    } else tg.hidden = true;
    $('clock').textContent = fmtClock(env.hour);
    $('wx').textContent = WXN[env.weather] || env.weather;
    const fe = $('fps'), fcls = fpsShown >= 40 ? '' : fpsShown >= 24 ? 'mid' : 'bad'; fe.textContent = fpsShown + ' FPS'; if (fe.className !== fcls) fe.className = fcls;
    if (menuOpen()) $('mPerf').textContent = `${fpsShown} FPS · perfil ${PNAME[qState.profile]} · resolução ${Math.round(prCur * 100)}%` + (fpsShown < 24 && qState.profile !== 'verylow' ? ' · FPS baixo: tente \u201cMuito baixa\u201d' : '');
  }

  // ---------- combate: alvo, magias, ataque ----------
  const _fwd = { x: 0, y: 0 };
  const camFwd = () => { _fwd.x = Math.cos(cam.yaw); _fwd.y = Math.sin(cam.yaw); return _fwd; };
  // Mira inteligente (src/targeting.js): alvo persistente (Tab/botão troca), perda após 1,5 s fora de visão/alcance/linha de visão, mira assistida com previsão de interceptação.
  // Monstros têm prioridade sobre a fauna; a fauna só entra a até 14 m. Colisores de linha de visão = os círculos do mundo (árvores, pedras, estruturas).
  const tm = new Tgt.TargetingManager({ maxRange: 28, projectileSpeed: 30, projectileRange: 40 });
  const tmCands = [];
  let aim = { target: null, aimDir: { x: 1, y: 0 }, canHit: false, reason: 'sem_alvo' };
  function tmCand(e, id, prio) {
    const c = e._tc || (e._tc = { id: '', pos: e.pos, radius: 0.5, vel: { x: 0, y: 0 }, priority: 0, ref: e });
    c.id = id; c.priority = prio; c.radius = 0.4 + e.M.sp.s * 0.4;
    const sp = e.dying || (!e.fa && St.isImmobilized(e.def, now)) ? 0 : e.speed || 0; c.vel.x = e.facing.x * sp; c.vel.y = e.facing.y * sp;
    return c;
  }
  function updateTargeting(dt) {
    tmCands.length = 0;
    for (const m of mons) if (!m.dying && m.def.hp > 0) tmCands.push(tmCand(m, 'm' + m.def.uid, 1));
    for (const f of faunaList) {
      if (f.dying || f.def.hp <= 0 || !f.M.root.visible) continue;
      const id = 'f' + f.uid;
      if (id !== tm.targetId && Math.hypot(f.pos.x - chr.pos.x, f.pos.y - chr.pos.y) > 14) continue;
      tmCands.push(tmCand(f, id, 0));
    }
    if (tm.targetId && !tmCands.some((c) => c.id === tm.targetId)) tm.clear(); // alvo morto/removido: adquire o próximo na hora
    tm.colliders = collidersNear(chr.pos.x, chr.pos.y, 30);
    const r = tm.update(paused ? 0 : dt, chr.pos, camFwd(), tmCands);
    aim = r; focus = r.target ? r.target.ref : null;
    return r;
  }
  function cycleTarget(dir) {
    if (paused || dead) return;
    updateTargeting(0);
    const c = tm.cycle(chr.pos, camFwd(), dir);
    if (!c) { tm.clear(); updateTargeting(0); toastBad('Nenhum alvo à vista.'); return; }
    updateTargeting(0);
  }
  // Mira livre (sem alvo): o primeiro ser vivo no caminho de uma linha reta saindo do herói, na direção da câmera.
  function freeAimHit(dir) {
    let best = null, bt = 1e9;
    for (const m of combatants()) {
      const dx = m.pos.x - chr.pos.x, dy = m.pos.y - chr.pos.y, t = dx * dir.x + dy * dir.y;
      if (t < 0.5 || t > 28) continue;
      if (Math.abs(dx * dir.y - dy * dir.x) > 0.9 + m.M.sp.s * 0.45 || t >= bt) continue;
      if (!Tgt.hasLineOfSight(chr.pos, m.pos, tm.colliders)) continue;
      bt = t; best = m;
    }
    return best;
  }
  const combatants = () => mons.concat(faunaList).filter((m) => !m.dying && m.def.hp > 0 && (!m.fa || m.M.root.visible));
  const REASON = { em_recarga: 'Em recarga', mana_insuficiente: 'Mana insuficiente', dominio_insuficiente: 'Domínio insuficiente', hp_insuficiente: 'Vida insuficiente', magia_bloqueada: 'Magia bloqueada', sem_criatura_derrotada: 'Derrote uma criatura primeiro' };
  const handPos = () => { const t = staffTip(_tip); return { x: t.x, y: t.y, z: t.z }; }; // ponta do cajado (cristal)
  const projectiles = [];
  function faceTo(x, y) { const dx = x - chr.pos.x, dy = y - chr.pos.y, d = Math.hypot(dx, dy); if (d > 0.01) chr.facing = { x: dx / d, y: dy / d }; }
  const tgtVel = (e) => { const sp = e.dying ? 0 : e.speed || 0; return { x: e.facing.x * sp, y: e.facing.y * sp }; };
  function beginState(st) {
    if (anim.state === st) return true;
    if (anim.state === 'run' || anim.state === 'land') Anim.requestState(anim, 'idle');
    return Anim.requestState(anim, st).ok;
  }
  function castSlot(i) {
    if (dead || paused) return;
    const sp = slots[i] && slots[i].sp; if (!sp) return;
    const heal = (sp.effects || []).some((e) => e.type === 'heal_allies');
    let tgt = null, aimDir = null, icp = null, freeBolt = false;
    if (!heal) {
      const a = updateTargeting(0); // mira assistida: aimDir/interceptação do TargetingManager quando há alvo
      if (a.target) {
        tgt = a.target.ref; aimDir = a.aimDir; icp = a.interceptPoint || null;
        if (Math.hypot(tgt.pos.x - chr.pos.x, tgt.pos.y - chr.pos.y) > 28 || a.reason === 'fora_de_alcance') { toastBad('Alvo longe demais.'); return; }
        if (a.reason === 'bloqueado') { toastBad('Sem linha de visão para ' + tgt.def.name + '.'); return; }
      } else { // sem alvo: mira livre na direção da câmera; acerta o primeiro ser vivo no caminho
        const f = camFwd(); aimDir = { x: f.x, y: f.y }; tgt = freeAimHit(aimDir);
        if (tgt) { const ip = Tgt.interceptPoint(chr.pos, tgt.pos, tgtVel(tgt), tm.projectileSpeed); if (ip) { aimDir = ip.dir; icp = ip.point; } } else freeBolt = true;
      }
    }
    if (freeBolt) { // nada no caminho: o raio sai e se dissipa (não gasta mana nem recarga)
      if (!beginState('cast')) return;
      chr.facing = { x: aimDir.x, y: aimDir.y };
      const col = ecolor(sp.school), hp0 = handPos(); kael.orbTarget.set(col); kael.pulse = 1;
      fxBurst(hp0.x, hp0.y, hp0.z, col, 'spark', 8, 0.4);
      castFx(col, hp0);
      projectiles.push({ x0: hp0.x, y0: hp0.y, z0: hp0.z, tgt: null, free: { x: aimDir.x, z: aimDir.y }, t0: now + 0.12, dur: 0.55, color: col, pattern: 'spark', last: 0 });
      toastBad('Sem alvo: o feitiço se dissipa.');
      return;
    }
    const alive = combatants();
    const before = new Map(alive.map((m) => [m, m.def.hp]));
    const hpHero = hero.hp;
    const res = Combat.castSpell(data, hero, sp, tgt ? tgt.def : hero, now, { allies: [], nearby: alive.filter((m) => m !== tgt).map((m) => m.def) });
    if (!res.ok) { const s = slots[i]; toastBad(`${sp.name}: ${REASON[res.reason] || res.reason}.`); s.b.animate && !RM && s.b.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 160 }); return; }
    if (tgt) { chr.facing = { x: aimDir.x, y: aimDir.y }; focus = tgt; }
    beginState('cast');
    const col = ecolor(sp.school), el = sp.school.replace('ELEM_', '').toLowerCase(), hp0 = handPos();
    kael.orbTarget.set(col); kael.pulse = 1; // cristal, halo e luz mudam para a cor do elemento; pulso de luz e fagulhas saem do cajado
    fxBurst(hp0.x, hp0.y, hp0.z, col, 'spark', 12, 0.5); fxRing(hp0.x, hp0.y - 0.3, hp0.z, col, 0.35, 10);
    castFx(col, hp0);
    if (heal) {
      after(0.2, () => { const gy = groundY(chr.pos.x, chr.pos.y); fxBurst(chr.pos.x, gy, chr.pos.y, col, 'up', 36, 1); fxRing(chr.pos.x, gy, chr.pos.y, col, 1.4, 22); const gain = Math.round(hero.hp - hpHero); floatText(gain > 0 ? '+' + gain : 'Vida cheia', chr.pos.x, gy + 2.2, chr.pos.y, 'good', '#9be07a'); });
      return;
    }
    const dist = Math.hypot(tgt.pos.x - chr.pos.x, tgt.pos.y - chr.pos.y), delay = clamp(0.18 + dist / 38, 0.2, 0.9);
    projectiles.push({ x0: hp0.x, y0: hp0.y, z0: hp0.z, tgt, ix: icp ? icp.x : tgt.pos.x, iz: icp ? icp.y : tgt.pos.y, t0: now + 0.15, dur: delay, color: col, pattern: ELEM_PATTERN[el] || 'burst', last: 0 });
    for (const m of alive) m.impactAt = Math.max(m.impactAt, now + 0.15 + delay);
    const aoeEff = (sp.effects || []).find((e) => e.type === 'damage_aoe');
    after(0.15 + delay, () => {
      const ty = groundY(tgt.pos.x, tgt.pos.y) + tgt.M.height * 0.45;
      const reaction = res.reaction;
      fxBurst(tgt.pos.x, ty, tgt.pos.y, col, ELEM_PATTERN[el] || 'burst', 34, 1);
      if (el === 'air') windMgr.addMagicWind({ id: 'air-cast', x: tgt.pos.x, y: tgt.pos.y, radius: 7, strength: 0.55, until: fwind.time + 1.6, radial: true }); // rajada mágica curva a grama em volta
      if (aoeEff) fxRing(tgt.pos.x, groundY(tgt.pos.x, tgt.pos.y), tgt.pos.y, col, Math.min(aoeEff.radius || 4, 6), 28);
      for (const m of alive) {
        const d = before.get(m) - m.def.hp;
        if (d > 0) { m.flash = 1; const crit = m === tgt && res.isCrit; floatText((crit ? '' : '') + d + (crit ? '!' : ''), m.pos.x, groundY(m.pos.x, m.pos.y) + m.M.height * 0.9, m.pos.y, crit ? 'big' : '', crit ? '#ffd45a' : '#fff'); }
      }
      if (res.elementMultiplier === 0) floatText('Imune', tgt.pos.x, ty + 0.8, tgt.pos.y, '', '#aaa');
      else if (res.elementMultiplier > 1) floatText('Fraqueza', tgt.pos.x, ty + 1.0, tgt.pos.y, '', ecolor(sp.school));
      else if (res.elementMultiplier < 1) floatText('Resiste', tgt.pos.x, ty + 1.0, tgt.pos.y, '', '#9a9a9a');
      if (reaction) {
        const v = reaction.vfx || {}, rc = v.color || col;
        floatText(v.label || reaction.name, tgt.pos.x, ty + 1.7, tgt.pos.y, 'big', rc);
        fxBurst(tgt.pos.x, ty, tgt.pos.y, rc, PATTERN[v.particle] || 'burst', 54, 1.2);
        fxRing(tgt.pos.x, groundY(tgt.pos.x, tgt.pos.y), tgt.pos.y, rc, Math.max(1.5, Math.min(reaction.radius_m || 3, 6)), 32);
        Cam.shake(cam, v.screen_shake || 0.1);
      } else if (aoeEff) Cam.shake(cam, 0.12);
    });
  }
  function attack() {
    if (dead || paused) return;
    if (anim.state === 'interact' || anim.state === 'cast') return;
    const a = updateTargeting(0), t = a.target ? a.target.ref : null;
    if (t) chr.facing = { x: a.aimDir.x, y: a.aimDir.y }; else { const f = camFwd(); chr.facing = { x: f.x, y: f.y }; } // sem alvo: golpe na direção da câmera
    if (!beginState('interact')) return;
    after(0.25, () => {
      const tt = (t && !t.dying && t.def.hp > 0) ? t : null;
      if (!tt || Math.hypot(tt.pos.x - chr.pos.x, tt.pos.y - chr.pos.y) > 3.4 + tt.M.sp.s * 0.4) { floatText('Errou', chr.pos.x + chr.facing.x * 1.6, groundY(chr.pos.x, chr.pos.y) + 1.5, chr.pos.y + chr.facing.y * 1.6, '', '#aaa'); return; }
      const hp0 = tt.def.hp, r = Combat.physicalAttack(data, hero, tt.def, { now });
      const d = hp0 - tt.def.hp; tt.flash = 1; tt.impactAt = now; focus = tt;
      fxBurst(tt.pos.x, groundY(tt.pos.x, tt.pos.y) + tt.M.height * 0.5, tt.pos.y, '#e8e2d0', 'spark', 14, 0.8);
      floatText(String(d) + (r.isCrit ? '!' : ''), tt.pos.x, groundY(tt.pos.x, tt.pos.y) + tt.M.height * 0.9, tt.pos.y, r.isCrit ? 'big' : '', r.isCrit ? '#ffd45a' : '#fff');
      Cam.shake(cam, 0.05);
    });
  }
  function hurtHero(dmg, from) {
    if (now < dash.until) return; // i-frames do dash
    hero.hp -= dmg; lastHit = now; kael.flash = 1;
    floatText('-' + dmg, chr.pos.x, groundY(chr.pos.x, chr.pos.y) + 2.2, chr.pos.y, 'hurt');
    if (!RM) Cam.shake(cam, 0.18);
    if (hero.hp <= 0) { hero.hp = 0; dead = true; Anim.requestState(anim, 'death'); $('dead').hidden = false; $('mRespawn').focus(); return; }
    Anim.requestState(anim, 'hurt');
  }
  // ---------- fratura 3D (rodada 13) ----------
  // Ao morrer, o monstro some e se parte em blocos com as cores dele: velocidade para fora, giro, gravidade, quique no terreno e encolhimento no fim.
  // Um InstancedMesh (1 draw call) com até FRAC_MAX blocos; quantidade por morte cai nos perfis baixos.
  const FRAC_MAX = 320;
  const frac = (() => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lit(new THREE.MeshLambertMaterial({ color: '#ffffff' })), FRAC_MAX);
    im.instanceMatrix.setUsage(35048); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FRAC_MAX * 3), 3);
    im.count = 0; im.frustumCulled = false; scene.add(im);
    return { im, sh: [], o: new THREE.Object3D(), c: new THREE.Color() };
  })();
  function shatter(cx, cy, cz, size, cols) {
    const n = qState.profile === 'verylow' ? 10 : lowish() ? 18 : 34, base = clamp(size / 4.5, 0.1, 0.45);
    for (let i = 0; i < n && frac.sh.length < FRAC_MAX; i++) {
      const ox = rnd(-0.5, 0.5) * size, oy = rnd(0, 1) * size, oz = rnd(-0.5, 0.5) * size, len = Math.hypot(ox, oy - size * 0.4, oz) || 1, sp = rnd(2, 5.5);
      frac.sh.push({ x: cx + ox, y: cy + oy, z: cz + oz, vx: (ox / len) * sp, vy: (Math.max(0, oy - size * 0.4) / len) * sp + rnd(2, 4.5), vz: (oz / len) * sp,
        rx: rnd(0, 6.28), ry: rnd(0, 6.28), rz: rnd(0, 6.28), wx: rnd(-9, 9), wy: rnd(-9, 9), wz: rnd(-9, 9), s: base * rnd(0.55, 1.25), age: 0, life: rnd(1.6, 2.6),
        col: cols[i % 10 < 7 ? 0 : i % 10 < 9 ? 1 : 2] });
    }
  }
  function updateFrac(dt) {
    const sh = frac.sh, o = frac.o, c = frac.c, im = frac.im;
    let k = 0;
    for (let i = 0; i < sh.length; i++) {
      const f = sh[i]; f.age += dt; if (f.age >= f.life) continue;
      f.vy -= 16 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.rx += f.wx * dt; f.ry += f.wy * dt; f.rz += f.wz * dt;
      const gy = groundY(f.x, f.z) + f.s * 0.5;
      if (f.y < gy) { f.y = gy; if (f.vy < 0) f.vy *= -0.35; f.vx *= 0.7; f.vz *= 0.7; f.wx *= 0.6; f.wy *= 0.6; f.wz *= 0.6; }
      const sc = f.s * Math.min(1, (f.life - f.age) / 0.5);
      o.position.set(f.x, f.y, f.z); o.rotation.set(f.rx, f.ry, f.rz); o.scale.setScalar(sc); o.updateMatrix();
      im.setMatrixAt(k, o.matrix); im.setColorAt(k, c.set(f.col)); sh[k++] = f;
    }
    sh.length = k; im.count = k;
    if (k) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  function killMonster(m) {
    m.dying = true; m.deathT = 0;
    if (m.key) killed.set(m.key, now);
    Sm.recordDefeat(hero, m.id); WM.markSeen(WS, m.id);
    rollDrops(m.def.drops, m.pos.x, m.pos.y); // itens viram gemas no chão (tecla E para coletar)
    grantXp(Prog.monsterXp(m.def.level, m.def.rarity, prog.level) * XP_RATE, m.def.name);
    journalEvent({ type: 'kill', id: m.id });
    fxBurst(m.pos.x, groundY(m.pos.x, m.pos.y) + 0.8, m.pos.y, '#cfae6a', 'up', 24, 0.8);
    const sz = (m.M.sp.s || 1) * (RARITY_S[m.def.rarity] || 1) * 0.9;
    shatter(m.pos.x, groundY(m.pos.x, m.pos.y), m.pos.y, sz, [m.M.sp.c1, m.M.sp.c2, '#' + new THREE.Color(m.M.eye).getHexString()]);
    m.M.root.visible = false; if (m.cr && m.cr.object3d) m.cr.object3d.visible = false; m.bar.visible = false;
  }

  // ---------- IA e animação dos monstros ----------
  const _want = { x: 0, y: 0 };
  function updateMonster(m, dt) {
    const M = m.M, d = m.def;
    if (m.dying) {
      m.deathT += dt;
      M.root.visible = false; m.bar.visible = false; // fratura 3D: o corpo virou blocos (shatter)
      if (m.deathT > 2.4) removeMonster(m);
      return;
    }
    if (d.hp <= 0 && now >= m.impactAt - 0.001) { killMonster(m); return; }
    m.tickAcc += dt; if (m.tickAcc >= 1) { St.tick(d, now, 1); m.tickAcc = 0; }
    const dx = chr.pos.x - m.pos.x, dy = chr.pos.y - m.pos.y, dist = Math.hypot(dx, dy);
    const frozen = St.isImmobilized(d, now), mult = St.moveSpeedMultiplier(d, now);
    const hx = m.home.x - m.pos.x, hy = m.home.y - m.pos.y, hd = Math.hypot(hx, hy);
    let want = null, spd = 0;
    const reach = 1.5 + M.sp.s * 0.7;
    if (!dead && dist < m.aggro && !frozen && (hd < 55 || dist < 8)) {
      m.st = 'chase'; faceM(m, dx, dy, dt);
      if (dist > reach) { want = _want; _want.x = dx / dist; _want.y = dy / dist; spd = (1.9 + d.stats.speed * 0.08) * mult; }
      else if (m.atkCd <= 0 && m.atkT <= 0) { m.atkT = 0.5; m.atkCd = 1.7; }
    } else if (hd > 3 && (dead || dist >= m.aggro || hd >= 55)) { m.st = 'return'; want = _want; _want.x = hx / hd; _want.y = hy / hd; spd = 2.2 * mult; if (frozen) spd = 0; }
    else {
      m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(2, 5); const a = Math.random() * 6.28, r = rnd(0, 6); m.wander = { x: m.home.x + Math.cos(a) * r, y: m.home.y + Math.sin(a) * r }; }
      if (m.wander && !frozen) { const wx = m.wander.x - m.pos.x, wy = m.wander.y - m.pos.y, wd = Math.hypot(wx, wy); if (wd > 0.6) { want = _want; _want.x = wx / wd; _want.y = wy / wd; spd = 1.0 * mult; } }
    }
    m.atkCd -= dt;
    if (m.atkT > 0) {
      m.atkT -= dt; spd = 0; want = null;
      if (m.atkT <= 0) {
        if (!dead && dist < reach + 0.9 && !frozen) {
          const r = Combat.computeDamage(data, { base: Math.round(d.stats.attack * 0.5), defense: heroDef() });
          hurtHero(r.damage, m);
        }
      }
    }
    if (want) { const kf = 1 - Math.exp(-8 * dt); m.facing.x = lerp(m.facing.x, want.x, kf); m.facing.y = lerp(m.facing.y, want.y, kf); m.pos.x += want.x * spd * dt; m.pos.y += want.y * spd * dt; }
    m.speed = spd; m.phase += dt * (3 + spd * 2.2) * (spd > 0 ? 1 : 0);
    // visual
    const gy = groundY(m.pos.x, m.pos.y);
    M.root.position.set(m.pos.x, gy + (M.fly ? M.fly + Math.sin(now * 3 + m.phase) * 0.2 : 0), m.pos.y);
    M.root.rotation.y = Math.atan2(m.facing.x, m.facing.y); M.root.rotation.z = 0;
    const lunge = m.atkT > 0 ? Math.sin((1 - m.atkT / 0.5) * Math.PI) : 0;
    M.inner.position.z = lunge * 0.5; M.inner.position.y = (M.fly ? 0 : Math.abs(Math.sin(m.phase)) * 0.05 * (spd > 0 ? 1 : 0)) + (spd === 0 && !M.fly ? Math.sin(now * 2 + m.phase) * 0.012 : 0);
    M.inner.rotation.x = -lunge * 0.3;
    if (M.legs.length === 4) { const s = Math.sin(m.phase) * 0.7 * (spd > 0 ? 1 : 0); M.legs[0].rotation.x = s; M.legs[3].rotation.x = s; M.legs[1].rotation.x = -s; M.legs[2].rotation.x = -s; }
    else if (M.legs.length === 2) { const s = Math.sin(m.phase) * 0.8 * (spd > 0 ? 1 : 0); M.legs[0].rotation.x = s; M.legs[1].rotation.x = -s; if (M.arms.length) { M.arms[0].rotation.x = -s * 0.8 - lunge * 1.8; M.arms[1].rotation.x = s * 0.8 - lunge * 1.8; } }
    if (M.sp.a === 'wing') { const f = Math.sin(now * 9 + m.phase) * 0.7; M.arms[0].rotation.z = f; M.arms[1].rotation.z = -f; }
    if (M.segs) for (let i = 0; i < M.segs.length; i++) { const s = M.segs[i]; s.position.set(Math.sin(now * 2.6 - i * 0.8 + m.phase) * 0.28 * (i / 3 + 0.3), 0.32 + (i === 0 ? 0.25 : 0) + (i === 0 ? 0 : Math.max(0, 0.25 - i * 0.03)), -i * 0.5); }
    if (M.flame) { M.flame.scale.y = 0.8 + Math.sin(now * 14 + m.phase) * 0.25; M.flame.rotation.y = now * 3; }
    m.flash = Math.max(0, m.flash - dt * 3.5);
    M.mat.emissive.setRGB(m.flash * 0.55, m.flash * 0.08, m.flash * 0.05);
    M.mat.color.set(frozen ? '#9fd3ff' : '#ffffff');
    // barra, auras
    const showBar = d.hp < d.stats.hp || focus === m || dist < (lowish() ? 9 : 18);
    m.bar.visible = showBar;
    if (showBar) {
      m.bar.quaternion.copy(camera.quaternion);
      m.bar.scale.setScalar(clamp(camera.position.distanceTo(M.root.position) / 7, 0.12, 1)); // barra não vira um retângulo gigante quando o bicho está colado na câmera
      m.fill.scale.x = 1.24 * clamp(d.hp / d.stats.hp, 0, 1);
      let row = 0;
      for (const el in d.auras) {
        const t0 = d.auras[el], left = AURA_WINDOW - (now - t0);
        let v = m.auraViz[el];
        if (left <= 0) { if (v) v.bar.visible = false; continue; }
        if (!v) { const bar = new THREE.Mesh(barGeo, auraBarMat(el)); bar.renderOrder = 22; m.bar.add(bar); v = m.auraViz[el] = { bar }; }
        v.bar.visible = true; v.bar.scale.set(1.24 * (left / AURA_WINDOW), 0.07, 1); v.bar.position.set(-0.62, -0.17 - row * 0.1, 0.002); row++;
      }
    }
    let ringN = 0;
    const ringsOn = !lowish() || focus === m; // anéis de aura: só no alvo em qualidade baixa
    for (const el in d.auras) {
      const t0 = d.auras[el], left = AURA_WINDOW - (now - t0); let v = m.auraViz[el];
      if (!v) continue;
      if (!ringsOn) { if (v.ring) v.ring.visible = false; if (v.orb) v.orb.visible = false; continue; }
      if (left <= 0) { if (v.ring) v.ring.visible = false; if (v.orb) v.orb.visible = false; continue; }
      if (!v.ring) { v.ring = new THREE.Mesh(ringGeo, auraRingMat(el)); v.ring.renderOrder = 6; M.root.add(v.ring); v.orb = new THREE.Mesh(orbGeo, auraOrbMat(el)); M.root.add(v.orb); }
      const k = left / AURA_WINDOW, rr = (0.9 + ringN * 0.35) * (0.6 + 0.4 * k) * (M.sp.s * 0.9 + 0.5);
      v.ring.visible = v.orb.visible = true; v.ring.scale.set(rr, 1, rr); v.ring.position.y = 0.12 + ringN * 0.04; v.ring.rotation.y = now * (1 + ringN);
      v.orb.position.set(Math.cos(now * 3 + ringN * 2) * rr, M.height * 0.4 + 0.3 + Math.sin(now * 4) * 0.12, Math.sin(now * 3 + ringN * 2) * rr);
      ringN++;
    }
  }
  function faceM(m, dx, dy, dt) { const l = Math.hypot(dx, dy) || 1, kf = 1 - Math.exp(-10 * dt); m.facing.x = lerp(m.facing.x, dx / l, kf); m.facing.y = lerp(m.facing.y, dy / l, kf); }

  // ---------- ambiente visual: céu em gradiente, dia/noite, clima ----------
  // Céu procedural: cúpula desenhada por último com z = far (só custa onde o céu aparece); topo azul -> horizonte dourado, cores por hora e clima.
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: topCol }, uHor: { value: horCol }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#ffd9a0') }, uSunAmt: { value: 1 } },
    vertexShader: 'varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0);gl_Position=p.xyww;}',
    fragmentShader: 'uniform vec3 uTop;uniform vec3 uHor;uniform vec3 uSunDir;uniform vec3 uSunCol;uniform float uSunAmt;varying vec3 vDir;void main(){vec3 d=normalize(vDir);float t=clamp(d.y,0.0,1.0);vec3 c=mix(uHor,uTop,pow(t,0.4));float s=max(dot(d,uSunDir),0.0);c+=uSunCol*(pow(s,6.0)*0.07+pow(s,120.0)*0.7)*uSunAmt;gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), skyMat); skyDome.frustumCulled = false; skyDome.renderOrder = 999; scene.add(skyDome);
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(11, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff0c0', fog: false }));
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), new THREE.MeshBasicMaterial({ color: '#dfe6ff', fog: false }));
  scene.add(sunMesh, moonMesh);
  const stars = (() => {
    const p = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) { const a = Math.random() * 6.283, e = Math.acos(Math.random() * 0.95 + 0.05), r = 270; p[i * 3] = Math.sin(e) * Math.cos(a) * r; p[i * 3 + 1] = Math.cos(e) * r; p[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'void main(){gl_PointSize=2.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform float uA;void main(){gl_FragColor=vec4(1.0,1.0,0.95,uA);}' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); return pts;
  })();
  const RAIN_N = 160;
  const rain = (() => {
    const p = new Float32Array(RAIN_N * 6), g = new THREE.BufferGeometry();
    for (let i = 0; i < RAIN_N; i++) { p[i * 6] = rnd(-18, 18); p[i * 6 + 1] = rnd(0, 14); p[i * 6 + 2] = rnd(-18, 18); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(35048));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fb4d0', transparent: true, opacity: 0.55 })); l.frustumCulled = false; l.visible = false; scene.add(l); return l;
  })();
  const SK = { dT: new THREE.Color('#3b76cf'), dH: new THREE.Color('#b9c8d6'), kT: new THREE.Color('#4a4a98'), kH: new THREE.Color('#d08f78'), nT: new THREE.Color('#060b26'), nH: new THREE.Color('#24344f'), gT: new THREE.Color('#66707c'), gH: new THREE.Color('#a4abb2') };
  const SUN_LO = new THREE.Color('#ff9a55'), SUN_HI = new THREE.Color('#ffe2a2'), SUN_NIGHT = new THREE.Color('#8fa4ff'), G_DAY = new THREE.Color('#9a7a52'), G_NIGHT = new THREE.Color('#12141f'), C_WHITE = new THREE.Color('#ffffff'), W_DAY = new THREE.Color('#2e86ad');
  const _g1 = new THREE.Color(), _g2 = new THREE.Color(), sdir = new THREE.Vector3();
  const WEATHER_GREY = { clear: 0, cloudy: 0.35, rain: 0.6, storm: 0.8, fog: 0.5 }, WEATHER_FOG = { clear: 1, cloudy: 0.9, rain: 0.7, storm: 0.55, fog: 0.4 };
  const WEATHER_LIGHT = { clear: 1, cloudy: 0.85, rain: 0.7, storm: 0.5, fog: 0.75 };
  // Rodada 12 (referência do usuário: vila nublada e enevoada): piso de céu cinza e de névoa sobre qualquer clima; o sol fica mais suave sob o cinza.
  const MOOD = { grey: 0.5, fog: 0.72, sunCut: 0.45 };
  const FAR_FOG = { verylow: 110, low: 160, medium: 210, high: 260 }; // fim da névoa (m) por perfil (rodada 19; antes = borda dos chunks)
  let fogK = 1, dayKNow = 1;
  function applyEnv(dt, hx, hz) {
    const ang = ((env.hour - 6) / 12) * Math.PI, sy = Math.sin(ang); sdir.set(Math.cos(ang) * 0.8, sy, 0.35).normalize();
    const dayK = smooth(-0.1, 0.35, sy), duskK = smooth(-0.3, 0.0, sy), dayH = smooth(0.04, 0.5, sy); dayKNow = dayK;
    topCol.copy(SK.nT).lerp(SK.kT, duskK).lerp(SK.dT, dayK);
    horCol.copy(SK.nH).lerp(SK.kH, duskK).lerp(SK.dH, dayH);
    const grey = Math.max(WEATHER_GREY[env.weather] || 0, MOOD.grey) * (0.35 + 0.65 * dayK), gl = 0.25 + 0.75 * Math.max(dayK, 0.2);
    if (grey > 0.001) { topCol.lerp(_g1.copy(SK.gT).multiplyScalar(gl), grey); horCol.lerp(_g2.copy(SK.gH).multiplyScalar(gl), grey); }
    const fk = Math.min(WEATHER_FOG[env.weather] || 1, MOOD.fog); fogK = lerp(fogK, fk, 1 - Math.exp(-0.8 * dt));
    // FogExp2 corta o alcance logo depois da borda dos chunks carregados (exp(-(d*dens)^2) ~ 2% em fogEnd)
    scene.fog.color.copy(horCol); scene.fog.density = 1.9 / ((FAR_FOG[qState.profile] || FAR_FOG.medium) * fogK); // rodada 19: névoa termina longe (horizonte com relevo e florestas)
    const lightK = clamp(env.light, 0.12, 1), up = sy > 0.02;
    if (up) { sun.color.copy(SUN_LO).lerp(SUN_HI, dayK); sun.intensity = (0.25 + 2.5 * dayK) * (0.45 + 0.55 * lightK) * (1 - MOOD.sunCut * grey); }
    else { sun.color.copy(SUN_NIGHT); sun.intensity = 0.55; }
    const dirx = up ? sdir.x : -sdir.x, diry = up ? sdir.y : Math.abs(sdir.y), dirz = up ? sdir.z : -sdir.z;
    // sol seguindo o jogador; com sombras o alvo é "encaixado" numa grade de 2 m (sem tremer) e o frustum é curto (±22 m)
    const tx = renderer.shadowMap.enabled ? Math.round(hx / 2) * 2 : hx, tz = renderer.shadowMap.enabled ? Math.round(hz / 2) * 2 : hz;
    sun.target.position.set(tx, 0, tz); sun.position.set(tx + dirx * 60, diry * 60 + 6, tz + dirz * 60);
    hemi.color.copy(topCol).lerp(C_WHITE, 0.2); hemi.groundColor.copy(G_NIGHT).lerp(G_DAY, dayK);
    hemi.intensity = 0.3 + 1.3 * lightK;
    skyMat.uniforms.uSunDir.value.set(dirx, diry, dirz); skyMat.uniforms.uSunCol.value.copy(sun.color); skyMat.uniforms.uSunAmt.value = (up ? 1 : 0.25) * (1 - grey * 0.8);
    // corpos celestes e estrelas seguem a câmera
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    sunMesh.position.set(cx + sdir.x * 240, cy + sdir.y * 240, cz + sdir.z * 240); sunMesh.visible = sy > -0.05 && env.weather !== 'storm';
    moonMesh.position.set(cx - sdir.x * 240, cy - sdir.y * 240, cz - sdir.z * 240); moonMesh.visible = -sy > -0.05;
    stars.position.set(cx, cy, cz); stars.material.uniforms.uA.value = clamp(1 - dayK * 1.4, 0, 1) * (1 - grey);
    const wu = waterMat.uniforms; // água: cor profunda segue o céu; a rasa e o brilho acompanham a luz
    wu.uDeep.value.copy(W_DAY).lerp(horCol, 0.12); wu.uShallow.value.copy(W_DAY).lerp(WATER_SHALLOW, 0.4); wu.uSky.value.copy(horCol);
    wu.uLight.value = 0.3 + 0.7 * lightK;
    if (smokeFx) smokeFx.mat.uniforms.uLight.value = 0.22 + 0.78 * lightK;
    // chuva
    const raining = env.weather === 'rain' || env.weather === 'storm';
    rain.visible = raining && qState.profile !== 'verylow';
    if (rain.visible) {
      const p = rain.geometry.attributes.position.array, fall = (env.weather === 'storm' ? 26 : 18) * dt;
      for (let i = 0; i < RAIN_N; i++) {
        const o = i * 6; p[o + 1] -= fall; if (p[o + 1] < -2) { p[o] = rnd(-18, 18); p[o + 1] = 14; p[o + 2] = rnd(-18, 18); }
        p[o + 3] = p[o] - 0.12; p[o + 4] = p[o + 1] + 0.7; p[o + 5] = p[o + 2];
      }
      rain.geometry.attributes.position.needsUpdate = true; rain.position.set(cx, cy - 4, cz);
    }
  }

  // ---------- entrada (teclado, mouse, toque) ----------
  const bindings = JSON.parse(JSON.stringify(Input.DEFAULT_BINDINGS));
  bindings.attack = { keyboard: ['f'], gamepad: ['button_b'], touch: ['btn_attack'] };
  bindings.inventory = { keyboard: ['i'], gamepad: [], touch: ['btn_inventory'] };
  bindings.quests = { keyboard: ['j'], gamepad: [], touch: ['btn_quests'] };
  bindings.spellbook = { keyboard: ['g'], gamepad: [], touch: ['btn_spellbook'] };
  bindings.map = { keyboard: ['m'], gamepad: [], touch: ['btn_map'] };
  bindings.pov = { keyboard: ['v'], gamepad: [], touch: ['btn_pov'] }; // 1ª / 3ª pessoa
  bindings.dash = { keyboard: ['q'], gamepad: ['button_x'], touch: ['btn_dash'] };
  bindings.target = { keyboard: ['Tab'], gamepad: ['button_y'], touch: ['btn_target'] }; // trocar alvo (Shift+Tab: anterior)
  const imap = Input.createInputMap(bindings), held = new Set(), raw = [];
  const stick = { on: false, id: null, dx: 0, dy: 0 };
  let walkSlow = false;
  const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const HANDLED = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'f', 'q', 'e', 'i', 'j', 'm', 'g', 'v', 'Escape', 'Tab', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  W.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Shift') { walkSlow = true; shiftHeld = true; }
    const k = keyOf(e);
    if (!HANDLED.has(k)) return;
    if (!(menuOpen() || panel) || k === 'Escape') { if (e.target && e.target.tagName === 'BUTTON' && (k === ' ' || k === 'Enter')) return; e.preventDefault(); }
    if (e.repeat) return;
    raw.push({ source: 'keyboard', key: k, pressed: true });
  });
  W.addEventListener('keyup', (e) => { if (e.key === 'Shift') { walkSlow = false; shiftHeld = false; } const k = keyOf(e); if (HANDLED.has(k)) raw.push({ source: 'keyboard', key: k, pressed: false }); });
  W.addEventListener('blur', () => { held.clear(); stick.on = false; walkSlow = false; shiftHeld = false; $('knob').style.transform = ''; });
  // câmera: arrastar (mouse) / arrastar fora do joystick (toque); clique rápido do mouse = ataque
  const drag = { id: null, x: 0, y: 0, moved: 0, t: 0, type: '' };
  canvas.addEventListener('pointerdown', (e) => { if (paused) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; drag.t = performance.now(); drag.type = e.pointerType; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ok */ } canvas.focus({ preventScroll: true }); });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    camYaw += dx * 0.0065; pitchScale = clamp(pitchScale + dy * 0.004, 0.45, 1.9);
  });
  const endDrag = (e) => {
    if (e.pointerId !== drag.id) return; drag.id = null;
    if (drag.type === 'mouse' && drag.moved < 7 && performance.now() - drag.t < 400 && e.button === 0) raw.push({ source: 'touch', key: 'btn_attack', pressed: true });
  };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === drag.id) drag.id = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // joystick virtual
  const stickEl = $('stick'), knob = $('knob'), STICK_R = 46;
  const stickMove = (e) => { const r = stickEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const l = Math.hypot(dx, dy); if (l > STICK_R) { dx = (dx / l) * STICK_R; dy = (dy / l) * STICK_R; } stick.dx = dx; stick.dy = dy; knob.style.transform = `translate(${dx}px,${dy}px)`; };
  stickEl.addEventListener('pointerdown', (e) => { stick.on = true; stick.id = e.pointerId; try { stickEl.setPointerCapture(e.pointerId); } catch (_) { /* ok */ } stickMove(e); e.preventDefault(); });
  stickEl.addEventListener('pointermove', (e) => { if (stick.on && e.pointerId === stick.id) stickMove(e); });
  const stickEnd = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.dx = stick.dy = 0; knob.style.transform = ''; };
  stickEl.addEventListener('pointerup', stickEnd); stickEl.addEventListener('pointercancel', stickEnd);
  // botões de toque e barra de magias
  // delegação: os slots da hotbar são recriados quando uma magia é destravada
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('[data-key]'); if (!b) return; e.preventDefault(); raw.push({ source: 'touch', key: b.dataset.key, pressed: true }); });
  document.addEventListener('keydown', (e) => { const b = e.target.closest && e.target.closest('[data-key]'); if (b && e.key === 'Enter') raw.push({ source: 'touch', key: b.dataset.key, pressed: true }); });

  // ---------- menu, salvar/carregar ----------
  const adapter = (() => { try { const ls = W.localStorage; ls.setItem('aeth3d:t', '1'); ls.removeItem('aeth3d:t'); return { getItem: (k) => ls.getItem(k), setItem: (k, v) => ls.setItem(k, v), removeItem: (k) => ls.removeItem(k) }; } catch (_) { return Store.memoryAdapter(); } })();
  const SLOT = 'web3d';
  const menuOpen = () => !$('menu').hidden;
  let menuView = 'cmds';
  function setMenuView(v) { menuView = v; $('pvCmds').hidden = v !== 'cmds'; $('pvSet').hidden = v !== 'set'; $('mSettings').setAttribute('aria-pressed', String(v === 'set')); }
  function setMenu(open) {
    if (open && panel) closePanel(true);
    if (open) panelFromMenu = false;
    $('menu').hidden = !open; syncPaused();
    if (open) { setMenuView('cmds'); $('mResume').focus(); $('menuMsg').textContent = ''; $('mQuality').value = qState.auto ? 'auto' : qState.profile; $('mRes').value = resScale === null ? 'auto' : String(resScale); } else canvas.focus({ preventScroll: true });
  }
  // "Salvou?": assinatura do que o save guarda (sem posição, que muda o tempo todo)
  const stateSig = () => JSON.stringify([inv, equipment, prog, wallet.copper, qlog, rep, unlocked, loadout]);
  let savedSig = '';
  const isDirty = () => stateSig() !== savedSig;
  function askConfirm(title, text, buttons) { // buttons: [{ label, cls, fn }]; Esc ou clique fora cancela
    $('cfTitle').textContent = title; $('cfText').textContent = text; const box = $('cfBtns'); box.textContent = '';
    for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; el.addEventListener('click', () => { $('confirm').hidden = true; if (b.fn) b.fn(); }); box.appendChild(el); }
    $('confirm').hidden = false; box.firstChild.focus();
  }
  function showTitle() { setMenu(false); closePanel(true); $('title').hidden = false; syncPaused(); $('ttMsg').textContent = ''; $('ttLoad').disabled = !Store.exportSave(adapter, SLOT).ok; $('ttResume').focus(); }
  function hideTitle() { $('title').hidden = true; syncPaused(); canvas.focus({ preventScroll: true }); }
  function requestExit() {
    if (!isDirty()) { showTitle(); return; }
    askConfirm('Voltar ao menu principal', 'Há progresso que não foi salvo. Deseja salvar antes de sair?', [
      { label: 'Salvar e sair', cls: 'main', fn: () => { if (saveNow()) showTitle(); else $('menuMsg').textContent = 'Não foi possível salvar; continue jogando.'; } },
      { label: 'Sair sem salvar', cls: 'danger', fn: showTitle }, { label: 'Cancelar' }]);
  }
  function openFromMenu(name, cat) { if (cat) { invCat = cat; sel = null; } setMenu(false); openPanel(name, true); }
  const toState = () => {
    const st = Save.defaultState(data);
    st.survival.hp = Math.max(0, Math.round(hero.hp)); st.survival.dead = hero.hp <= 0; st.survival.mana = Math.round(hero.mana); st.survival.maxHp = hero.stats.hp; st.survival.maxMana = hero.stats.mana;
    st.defeated = hero.defeated.slice(-5); st.cooldowns = { ...hero.cooldowns }; st.position = { x: chr.pos.x, y: chr.pos.y };
    st.progression = JSON.parse(JSON.stringify(prog)); st.inventory = JSON.parse(JSON.stringify(inv)); st.equipment = { ...equipment }; st.wallet = { copper: wallet.copper };
    st.quests = JSON.parse(JSON.stringify(qlog)); st.reputation = JSON.parse(JSON.stringify(rep));
    st.discovered = [...unlocked, SB.serialize(loadout), ...WM.serialize(WS), WM.serializeFilters(mapFilters), 'KIT:CAJADO']; // src/save.js só guarda strings em `discovered` (névoa EXPL:, STRUCT_/REGION_, MSEEN:/MCOLL:/MDISC:, filtros MAPF:)
    return st;
  };
  function saveNow() {
    const r = Store.saveGame(adapter, SLOT, toState(), data, { gameTime: now });
    const msg = r.ok ? 'Jogo salvo neste navegador.' : 'Não foi possível salvar (' + r.reason + ').';
    $('menuMsg').textContent = msg; if (r.ok) savedSig = stateSig(); return r.ok;
  }
  function loadNow() {
    const r = Store.loadGame(adapter, SLOT, data, { now });
    if (!r.ok) { const msg = r.reason === 'sem_save' ? 'Nenhum jogo salvo ainda.' : 'Save inválido (' + r.reason + ').'; $('menuMsg').textContent = msg; return false; }
    const s = r.state;
    chr.pos = { x: s.position.x, y: s.position.y }; chr.vel = { x: 0, y: 0 }; hero.pos = chr.pos; cam.focus = { ...chr.pos };
    prog = s.progression; inv = s.inventory; for (const k of Object.keys(equipment)) delete equipment[k]; Object.assign(equipment, Ui.sanitizeEquipment(data, s.equipment)); if (!(s.discovered || []).includes('KIT:CAJADO')) { if (!equipment.main_hand) equipment.main_hand = STAFF_ID; else Inv.addItem(inv, STAFF_ID, 1, data); } wallet = s.wallet; qlog = s.quests; QJ.restore(qlog, jcat); rep = s.reputation; hbuff.left = 0; recalcHero(true);
    hero.hp = Math.min(hero.stats.hp, Math.max(1, s.survival.hp)); hero.mana = Math.min(hero.stats.mana, s.survival.mana); hero.cooldowns = { ...s.cooldowns }; hero.defeated = (s.defeated || []).slice();
    dead = false; $('dead').hidden = true; anim.state = 'idle'; anim.time = 0; anim.progress = 0; kael.root.rotation.x = 0;
    const dis = s.discovered || [];
    unlocked = unlockedSpellIds(prog.level, spellList, dis.filter((x) => data.maps.spells.has(x))); loadout = SB.restore(dis, unlocked) || SB.createLoadout(unlocked); applyUnlocks(false); rebuildHotbar(); newItems.clear(); // save antigo sem HOT: => ordem padrão
    for (const set of [WS.cells, WS.found, WS.regions, WS.seen, WS.collected]) set.clear(); exColor.clear(); lastExKey = -1; mapSel = null;
    WM.restore(dis, WS); // aceita saves antigos (EXPL:/STRUCT_/REGION_) e os novos (MSEEN:/MCOLL:/MDISC:)
    const mf = dis.find((x) => typeof x === 'string' && x.startsWith('MAPF:')); if (mf) { mapFilters = WM.restoreFilters(mf); prefs.mapf = mf; savePrefs(); }
    lastKS = knownStructs.size; lastVR = visitedRegions.size; revealAround(true, true); mapDirty = true; mmT = 1; updateTracker(); journalSync();
    killed.clear(); mons.slice().forEach(removeMonster); drops.length = 0; dropsDirty = true; for (const e of npcs.slice()) removeNpc(e); closePanel(); resetWorld();
    const msg = 'Jogo carregado.' + (r.recovered ? ' (cópia de segurança)' : ''); $('menuMsg').textContent = msg; savedSig = stateSig(); return true;
  }
  function respawn() {
    dead = false; $('dead').hidden = true; hero.hp = hero.stats.hp; hero.mana = hero.stats.mana; stam.cur = stam.max; stam.exhausted = false; dash.t = 0; dash.cd = 0; chr.pos = { x: 0, y: 4 }; chr.vel = { x: 0, y: 0 }; hero.pos = chr.pos; cam.focus = { ...chr.pos };
    anim.state = 'idle'; anim.time = 0; anim.progress = 0; kael.root.rotation.x = 0; paused = menuOpen(); mons.slice().forEach(removeMonster); resetWorld();
  }
  function applyQuality(rebuild) {
    const P = PROF[qState.profile];
    qParams = qpar(qState.profile); chunkRadius = P.radius; particles.cap = Math.min(PMAX, qParams.maxParticles); particles.next = 0;
    if (rebuild || !VG) {
      for (const ch of [...chunks.values()]) disposeChunk(ch);
      mons.slice().forEach(removeMonster);
      for (const f of faunaList.slice()) removeFauna(f);
      setupVegetation(); prCur = P.pr[2]; dr.hold = 3; dr.since = 0;
    }
    if (terrainTexSize !== P.tex) { if (terrainTex) terrainTex.dispose(); terrainTex = makeTerrainTex(P.tex); terrainTexSize = P.tex; terrainMat.map = terrainTex; terrainMat.needsUpdate = true; }
    applyShadows(); setupCape();
    resize(); if (rebuild) streamChunks(true, 1e9);
  }
  $('menuBtn').addEventListener('click', () => setMenu(!menuOpen()));
  $('mResume').addEventListener('click', () => setMenu(false));
  $('menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]'); if (!b) return; const g = b.dataset.go;
    if (g === 'map') openFromMenu('map'); else if (g === 'inv') openFromMenu('inv'); else if (g === 'char') openFromMenu('char'); else if (g === 'spells') openFromMenu('spell'); else if (g === 'quest') openFromMenu('quest');
    else if (g === 'settings') setMenuView(menuView === 'set' ? 'cmds' : 'set'); else if (g === 'exit') requestExit();
  });
  $('ttResume').addEventListener('click', () => { hideTitle(); setMenu(false); });
  $('ttLoad').addEventListener('click', () => { if (loadNow()) { hideTitle(); setMenu(false); } else $('ttMsg').textContent = $('menuMsg').textContent; });
  $('ttNew').addEventListener('click', () => W.location.reload());
  $('mRes').addEventListener('change', (e) => { resScale = e.target.value === 'auto' ? null : Number(e.target.value); resize(); $('menuMsg').textContent = 'Resolução: ' + (resScale === null ? 'automática' : Math.round(resScale * 100) + '% do máximo do aparelho') + '.'; });
  $('mSave').addEventListener('click', saveNow);
  $('mLoad').addEventListener('click', loadNow);
  $('mRespawn').addEventListener('click', respawn);
  $('mQuality').addEventListener('change', (e) => {
    const v = e.target.value, prev = qState.profile;
    qState = v === 'auto' ? capAuto(Quality.autoProfile(device)) : v === 'verylow' ? { ...qState, profile: 'verylow', auto: false, bad: 0, good: 0 } : Quality.setManual(qState, v);
    vlBad = 0; $('menuMsg').textContent = 'Qualidade: ' + (v === 'auto' ? 'automática (' + PNAME[qState.profile] + ')' : PNAME[v]) + '.';
    applyQuality(qState.profile !== prev);
  });
  $('mTime').addEventListener('change', (e) => { timeLock = e.target.value === '' ? null : Number(e.target.value); $('menuMsg').textContent = timeLock === null ? 'Ciclo de dia e noite ativo.' : 'Hora fixada em ' + fmtClock(timeLock) + '.'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) setMenu(true); });

  // brasas: fogueira (perto dela) e fagulhas leves das runas de Kael; limitadas pela cota de partículas do perfil
  let emberT = 0;
  function ambientFx(dt) {
    if (RM) return;
    emberT -= dt; if (emberT > 0 || particles.n > particles.cap * 0.6) return;
    emberT = lowish() ? 0.28 : 0.12;
    if (Math.hypot(chr.pos.x - CAMP.x, chr.pos.y - CAMP.z) < 36) particles.spawn(CAMP.x + rnd(-0.3, 0.3), camp.gy + 0.6, CAMP.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(1.2, 2.4), rnd(-0.3, 0.3), rnd(0.8, 1.6), 0.22, Math.random() < 0.5 ? '#ff9a3a' : '#ffcf6a', -0.2, -0.3, 0.2);
    if (!lowish() && Math.random() < 0.5) particles.spawn(chr.pos.x + rnd(-0.25, 0.25), groundY(chr.pos.x, chr.pos.y) + chr.z + rnd(0.7, 1.4), chr.pos.y + rnd(-0.25, 0.25), rnd(-0.1, 0.1), rnd(0.4, 0.9), rnd(-0.1, 0.1), rnd(0.7, 1.2), 0.12, '#ff8a3a', 0, -0.2, 0.3);
  }

  // ---------- laço principal ----------
  // Passo variável: no máximo 1/40 s por passo (1 passo a 60 FPS, 2-4 quando o quadro demora) para não entrar em espiral de lentidão.
  const MAXSTEP = 1 / 40;
  let last = performance.now(), yawCam = camYaw;
  const perf = { sim: 0, render: 0, chunk: 0, chunkMax: 0, frame: 0 }; // ms (média móvel)
  const cmdObj = { move: { x: 0, y: 0 }, run: true, jump: false };
  let sprintMult = 1;
  const stepCtx = { colliders: null, terrain: (p) => (groundY(p.x, p.y) < WATER + 0.25 ? 0.5 : 1) * sprintMult };
  const exhaustToast = () => toastBad('Sem fôlego');
  // efeitos de chão das 3 etapas da conjuração: círculo de runas (formação), onda de pressão (lançamento) e aura que se dissipa (resíduo)
  function castFx(col, hp) {
    const gy0 = groundY(chr.pos.x, chr.pos.y), cx = chr.pos.x, cz = chr.pos.y;
    fxRing(cx, gy0 + 0.05, cz, col, 0.9, 14);
    after(0.25, () => { const g = groundY(cx, cz); fxRing(cx, g + 0.05, cz, col, 2.2, 22); fxBurst(cx, g + 0.1, cz, col, 'spark', 14, 0.5); });
    after(0.4, () => fxBurst(hp.x, hp.y, hp.z, col, 'spark', 6, 0.6));
  }
  function tryDash(wx, wy, moving) {
    if (dash.cd > 0 || dash.t > 0 || paused) return;
    if (stam.cur < ST.DASH_COST) { exhaustToast(); return; }
    let dx = wx, dy = wy; const l = Math.hypot(dx, dy);
    if (!moving || l < 0.1) { dx = chr.facing.x; dy = chr.facing.y; } else { dx /= l; dy /= l; }
    const fl = Math.hypot(dx, dy) || 1; dx /= fl; dy /= fl;
    if (groundY(chr.pos.x + dx * ST.DASH_DIST, chr.pos.y + dy * ST.DASH_DIST) < WATER + 0.25) { toastBad('Água no caminho'); return; } // não atravessa água
    spendStamina(stam, ST.DASH_COST); dash.t = ST.DASH_TIME; dash.cd = ST.DASH_CD; dash.dx = dx; dash.dy = dy; dash.until = now + ST.DASH_IFRAMES; dash.trail = 0;
    chr.facing = { x: dx, y: dy };
  }
  function dashTrail(dt) {
    if (qState.profile === 'verylow') return;
    dash.trail -= dt; if (dash.trail > 0) return; dash.trail = 0.04;
    fxBurst(chr.pos.x, groundY(chr.pos.x, chr.pos.y) + 0.9, chr.pos.y, '#e8e2d0', 'spark', 3, 0.3);
  }
  function simulate(dt) {
    // entrada -> comandos do motor
    const evs = raw.splice(0);
    if (stick.on) evs.push({ source: 'joystick', dx: stick.dx, dy: stick.dy, radius: STICK_R });
    const actions = Input.resolve(imap, evs, held);
    let mv = { x: 0, y: 0 }, jump = false, wantDash = false;
    for (const a of actions) {
      if (a.action === 'move') mv = a.value;
      else if (a.action === 'menu') { if (confirmOpen()) $('confirm').hidden = true; else if (titleOpen()) { /* menu principal: sem Esc */ } else if (panel) closePanel(); else if (menuOpen() && menuView === 'set') setMenuView('cmds'); else setMenu(!menuOpen()); }
      else if (a.action === 'inventory') togglePanel('inv');
      else if (a.action === 'quests') togglePanel('quest');
      else if (a.action === 'spellbook') togglePanel('spell');
      else if (a.action === 'map') togglePanel('map');
      else if (a.action === 'pov') togglePov();
      else if (a.action === 'jump') jump = true;
      else if (a.action === 'dash') wantDash = true;
      else if (a.action === 'attack') attack();
      else if (a.action === 'target') cycleTarget(walkSlow ? -1 : 1);
      else if (a.action === 'interact') doInteract();
      else if (/^spell_\d$/.test(a.action)) castSlot(Number(a.action.slice(6)) - 1);
    }
    if (paused) return;
    now += dt;
    const f = camFwd(), rx = -f.y, ry = f.x;
    let wx = f.x * -mv.y + rx * mv.x, wy = f.y * -mv.y + ry * mv.x;
    const busy = anim.state === 'cast' || anim.state === 'interact';
    const slow = busy ? 0.35 : 1;
    if (dead || St.isImmobilized(hero, now)) { wx = 0; wy = 0; }
    // estamina: Shift = correr (x1,6 sobre a velocidade padrão); pular e dash gastam estamina
    const moving = Math.hypot(wx, wy) > 0.1 && !dead;
    if (jump && (dead || chr.z > 0 || !spendStamina(stam, ST.JUMP_COST))) { if (!dead && chr.z <= 0) exhaustToast(); jump = false; }
    if (stam.exhausted && shiftHeld && moving && stam.cur <= 0.01) exhaustToast();
    const sprinting = stepStamina(stam, dt, shiftHeld && moving && !busy);
    sprintMult = sprinting ? ST.SPRINT_MULT : 1;
    if (wantDash && !dead && !St.isImmobilized(hero, now)) tryDash(wx, wy, moving);
    let dashEnd = false;
    if (dash.t > 0) { dash.t -= dt; dashEnd = dash.t <= 0; wx = dash.dx; wy = dash.dy; sprintMult = ST.DASH_DIST / ST.DASH_TIME / 4.5; chr.vel.x = dash.dx * 4.5 * sprintMult; chr.vel.y = dash.dy * 4.5 * sprintMult; dashTrail(dt); }
    if (dash.cd > 0) dash.cd -= dt;
    // terreno: nado (água profunda), escalada (parede íngreme, gasta estamina) e deslize (declive forte)
    const gr = TM.gradientAt(groundY, chr.pos.x, chr.pos.y);
    const towardUp = gr.up.x * wx + gr.up.y * wy;
    let tmode = dead ? 'walk' : TM.terrainMode({ grade: gr.grade, groundZ: groundY(chr.pos.x, chr.pos.y), waterZ: WATER_VIS, wantsForward: moving && towardUp > 0.5, stamina: stam.cur }); // nível desenhado da água (antes WATER: andava com água no peito)
    const cl = TM.stepClimb(stam.cur, dt);
    if (tmode === 'climb' && !(cl.ok && spendStamina(stam, cl.cost))) tmode = 'slide';
    hero.terrain = tmode;
    let mvx = wx * (dash.t > 0 ? 1 : slow), mvy = wy * (dash.t > 0 ? 1 : slow), mag = 1;
    if (tmode === 'swim') mag = TM.SWIM_MULT;
    if (tmode === 'climb') { mvx = gr.up.x; mvy = gr.up.y; mag = TM.CLIMB_SPEED / Chr.RUN_SPEED; }
    if (tmode === 'slide') { mvx = 0; mvy = 0; }
    cmdObj.move.x = mvx * mag; cmdObj.move.y = mvy * mag; cmdObj.run = true; cmdObj.jump = jump && !dead && tmode !== 'swim' && tmode !== 'climb'; stepCtx.colliders = collidersNear(chr.pos.x, chr.pos.y, 3);
    Chr.stepCharacter(chr, cmdObj, dt, stepCtx);
    slideVel = TM.stepSlide(slideVel, { x: -gr.up.x, y: -gr.up.y }, tmode === 'slide' ? gr.grade : 0, dt);
    if (slideVel.x || slideVel.y) { chr.pos.x += slideVel.x * dt; chr.pos.y += slideVel.y * dt; }
    if (dashEnd) { const sp = Math.hypot(chr.vel.x, chr.vel.y); if (sp > 4.5) { chr.vel.x *= 4.5 / sp; chr.vel.y *= 4.5 / sp; } }
    hero.pos = chr.pos;
    if (!dead) {
      Anim.updateAnimation(anim, chr, dt);
      if (anim.state === 'hurt' && anim.time > 0.29) Anim.requestState(anim, 'idle');
      hero.mana = Math.min(hero.stats.mana, hero.mana + 9 * dt);
      if (now - lastHit > 6) hero.hp = Math.min(hero.stats.hp, hero.hp + 4 * dt);
    } else Anim.updateAnimation(anim, chr, dt);
    // fila de efeitos
    for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= now) { const fn = later[i].fn; later.splice(i, 1); fn(); }
    // ambiente
    if (timeLock !== null) env.time = (((timeLock - env.startHour) / 24) % 1 + 1) % 1 * env.dayLength;
    Env.stepEnvironment(env, dt);
    if (forcedWeather) { const o = env.weather; env.weather = forcedWeather; env.light = clamp(env.light / (WEATHER_LIGHT[o] || 1) * (WEATHER_LIGHT[forcedWeather] || 1), 0, 1); }
    for (let i = mons.length - 1; i >= 0; i--) { const m = mons[i]; if (m) updateMonster(m, dt); }
    dayNow = isDay(env.hour);
    for (let i = faunaList.length - 1; i >= 0; i--) { const f = faunaList[i]; if (f) updateFauna(f, dt); }
    updateNpcs(dt); updateDrops();
    if (hbuff.left > 0 && !dead) { const t = Math.min(dt, hbuff.left); hero.hp = Math.min(hero.stats.hp, hero.hp + hbuff.rate * t); hbuff.left -= t; }
    // projéteis
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i], k = (now - p.t0) / p.dur;
      if (k < 0) continue;
      if (k >= 1 || (p.tgt && p.tgt.dying && k > 0.6)) { if (p.free) fxBurst(p.x0 + p.free.x * 16, p.y0, p.z0 + p.free.z * 16, p.color, 'spark', 8, 0.5); projectiles.splice(i, 1); continue; }
      let x, y, z;
      if (p.free) { x = p.x0 + p.free.x * 16 * k; z = p.z0 + p.free.z * 16 * k; y = p.y0 + Math.sin(k * Math.PI) * 0.25; } // raio sem alvo: linha reta na direção da mira
      else { // vai ao ponto de interceptação previsto e fecha no alvo no fim (a previsão corrige o atraso; o alvo ainda manda no impacto)
        const tx = p.tgt.pos.x, tz = p.tgt.pos.y, ty = groundY(tx, tz) + p.tgt.M.height * 0.45, bl = smooth(0.5, 1, k), gx = lerp(p.ix, tx, bl), gz = lerp(p.iz, tz, bl);
        x = lerp(p.x0, gx, k); z = lerp(p.z0, gz, k); y = lerp(p.y0, ty, k) + Math.sin(k * Math.PI) * 0.6;
      }
      p.last += dt;
      for (let j = 0; j < Math.max(1, Math.round(3 * pscale())); j++) particles.spawn(x + rnd(-0.1, 0.1), y + rnd(-0.1, 0.1), z + rnd(-0.1, 0.1), rnd(-0.6, 0.6), rnd(-0.2, 1.0), rnd(-0.6, 0.6), rnd(0.25, 0.5), p.pattern === 'spark' ? 0.4 : 0.6, p.color, 0, -0.3, 1);
      particles.spawn(x, y, z, 0, 0, 0, 0.12, 1.1, '#ffffff', 0, 0, 0);
    }
  }
  function frame(tnow) {
    rafTicks++;
    requestAnimationFrame(frame);
    const t0 = performance.now(), rawDt = (tnow - last) / 1000, dt = Math.min(0.1, rawDt); last = tnow;
    fpsAcc += rawDt; fpsN++; fpsTimer += rawDt; qAcc += rawDt; qN++;
    if (fpsTimer >= 0.5) { fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; fpsTimer = 0; }
    if (qAcc >= 1) { // perfil de qualidade (src/quality.js): só desce se a resolução dinâmica já está no mínimo; só sobe se já está no máximo
      const sample = Math.round(qN / qAcc); qAcc = 0; qN = 0;
      if (!paused && qState.profile !== 'verylow') { // 'verylow' fica fora de src/quality.js (LEVELS): não sobe nem desce sozinha
        const r = prRange(), atMin = prCur <= r[0] + 0.01, atMax = prCur >= r[1] - 0.01, before = qState.profile;
        qState = capAuto(Quality.adjustForFps(qState, [sample < 24 && !atMin ? 40 : sample >= 55 && !atMax ? 40 : sample]));
        if (qState.profile !== before) { applyQuality(true); $('menuMsg').textContent = 'Qualidade ajustada automaticamente: ' + PNAME[qState.profile] + '.'; }
      }
    }
    if (!paused && rawDt < 0.25) dynamicRes(rawDt);
    // Automática em 'low' na resolução mínima com FPS < 24 por 6 s seguidos: passa para 'Muito baixa'.
    if (qState.auto && qState.profile === 'low' && !paused && prCur <= prRange()[0] + 0.01 && fpsShown < 24) {
      vlBad += rawDt;
      if (vlBad >= VL_SECONDS) { vlBad = 0; qState = { ...qState, profile: 'verylow', bad: 0, good: 0 }; applyQuality(true); $('menuMsg').textContent = 'FPS baixo na qualidade Baixa: usando Muito baixa.'; }
    } else vlBad = 0;
    const nSteps = Math.max(1, Math.ceil(dt / MAXSTEP)), h = dt / nSteps;
    for (let i = 0; i < nSteps; i++) simulate(h);
    updateTargeting(dt);
    updateInteract();
    const t1 = performance.now();
    // streaming de chunks: no máximo um chunk novo por quadro
    const ccx = cellOf(chr.pos.x, lastCC[0]), ccz = cellOf(chr.pos.y, lastCC[1]);
    if (ccx !== lastCC[0] || ccz !== lastCC[1] || backlog > 0) { const c0 = performance.now(); streamChunks(false, 1); const c = performance.now() - c0; perf.chunk = c; if (c > perf.chunkMax) perf.chunkMax = c; }
    // visual do herói
    const gy = groundY(chr.pos.x, chr.pos.y);
    kael.root.position.set(chr.pos.x, hero.terrain === 'swim' ? WATER_VIS - 1.2 + Math.sin(now * 2.4) * 0.05 : gy + chr.z, chr.pos.y); // nadando: ombros na linha d'água
    if (!paused || dead) poseKael(kael, anim, Math.min(dt, 0.05), Math.hypot(chr.vel.x, chr.vel.y), now, chr.facing, hero.terrain);
    if (!paused) { const vdt = Math.min(dt, 0.05); updateVegetation(vdt); crUpdate(vdt); updateCape(vdt); }
    // câmera (src/camera.js decide posição, foco, distância e tremor)
    { const tk = sprintMult > 1.05 && dash.t <= 0 ? 1 : 0; sprintK += (tk - sprintK) * Math.min(1, dt * 6); const nf = fovBase + (RM ? 0 : 7 * sprintK); if (Math.abs(camera.fov - nf) > 0.05) { camera.fov = nf; camera.updateProjectionMatrix(); } }
    const near = focus && Math.hypot(focus.pos.x - chr.pos.x, focus.pos.y - chr.pos.y) < 14;
    Cam.stepCamera(cam, { pos: chr.pos, facing: chr.facing }, Math.min(dt, 0.05), near ? 'combat' : 'exploration', { yaw: camYaw, colliders: collidersNear(cam.focus.x, cam.focus.y, 12), reduceMotion: RM });
    const fy = groundY(cam.focus.x, cam.focus.y), cpx = cam.pos.x + cam.offset.x, cpz = cam.pos.y + cam.offset.y;
    camera.position.set(cpx, Math.max(fy + cam.height * pitchScale * 0.55 + chr.z * 0.5 + 0.8, groundY(cpx, cpz) + 1.0), cpz);
    camera.lookAt(cam.focus.x, gy + chr.z + 1.3, cam.focus.y);
    if (firstPerson && !camDebug) { // 1ª pessoa: olhos do Kael, mesma direção da câmera de 3ª pessoa (o joystick anda para onde se olha)
      const kp = kael.root.position, ey = kp.y + 1.62;
      _fpD.set(cam.focus.x - camera.position.x, 0, cam.focus.y - camera.position.z); if (_fpD.lengthSq() < 1e-4) _fpD.set(chr.facing.x, 0, chr.facing.y); _fpD.normalize();
      camera.position.set(kp.x + _fpD.x * 0.25, ey, kp.z + _fpD.z * 0.25); camera.lookAt(kp.x + _fpD.x * 10, ey - 0.9, kp.z + _fpD.z * 10);
    }
    if (indoor && !firstPerson && !camDebug) { const kp = kael.root.position; camera.position.y = Math.max(camera.position.y, kp.y + 5.2); camera.lookAt(kp.x, kp.y + 0.6, kp.z); } // dentro de casa: câmera acima das paredes (telhado escondido)
    kael.root.visible = !firstPerson; if (cape) cape.mesh.visible = !firstPerson;
    { const hx = chr.pos.x, hz = chr.pos.y; indoor = false; // telhado da casa onde o Kael está some (rodada 18)
      for (const ch of chunks.values()) if (ch.roofs) for (const r of ch.roofs) { const inn = hx > r.x0 + 0.15 && hx < r.x1 - 0.15 && hz > r.z0 + 0.15 && hz < r.z1 - 0.15; r.mesh.visible = !inn; if (inn) indoor = true; } }
    if (heldId !== (equipment.main_hand || null)) { // arma na mão segue o equipamento (equipar, desequipar, carregar, reiniciar)
      heldId = equipment.main_hand || null; const hd = heldId ? itemDef(heldId) : null, hk = hd ? Ui.iconOf(hd) : null;
      for (const n in kael.held) kael.held[n].visible = n === hk;
    }
    if (staffLight) staffLight.visible = kael.held.staff.visible;
    if (camDebug) { camera.position.set(camDebug.x, camDebug.y, camDebug.z); camera.lookAt(camDebug.lx, camDebug.ly, camDebug.lz); camera.updateMatrixWorld(); }
    applyEnv(Math.min(dt, 0.05), chr.pos.x, chr.pos.y);
    // marcador de alvo: anel no chão + seta flutuante (vermelhos quando a linha de visão está bloqueada)
    marker.visible = tArrow.visible = !!focus && !paused;
    if (focus) {
      const fgy = groundY(focus.pos.x, focus.pos.y), blocked = aim.reason === 'bloqueado';
      marker.position.set(focus.pos.x, fgy + 0.15, focus.pos.y); const s = (focus.M.sp.s * 0.9 + 0.7) * (1 + Math.sin(now * 5) * 0.05); marker.scale.set(s, 1, s); marker.rotation.y = now * 1.5;
      const top = (focus.fa ? focus.M.height : focus.M.height * focus.M.sp.s * (RARITY_S[focus.def.rarity] || 1.6) + (focus.M.fly || 0)) + 0.55;
      tArrow.position.set(focus.pos.x, fgy + top + Math.sin(now * 4) * 0.08, focus.pos.y); tArrow.rotation.y = now * 2;
      marker.material.color.set(blocked ? '#ff6a5a' : '#f3d98a'); tArrow.material.color.set(blocked ? '#ff6a5a' : '#ff9a5c');
    }
    const wsx = Math.round(chr.pos.x / 8) * 8, wsz = Math.round(chr.pos.y / 8) * 8;
    water.position.set(wsx, WATER + 0.55 + Math.sin(tnow / 900) * 0.04, wsz);
    waterMat.uniforms.uTime.value = tnow / 1000; waterMat.uniforms.uFoamC.value.set(wsx, wsz); updateFoam(wsx, wsz);
    updateLandmarks(now, 1 - dayKNow);
    ambientFx(dt);
    particles.update(Math.min(dt, 0.05));
    updateFrac(Math.min(dt, 0.05));
    updateFar();
    updateSmoke(Math.min(dt, 0.05));
    updateFloaters(dt);
    updateHud(dt);
    if (!paused) { revealAround(false); drawMinimap(rawDt); } if (mapDirty && panel === 'map') drawMap();
    const t2 = performance.now();
    if (pixelArt && pix.rt) { renderer.setRenderTarget(pix.rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(pix.scene, camera); }
    else renderer.render(scene, camera);
    const t3 = performance.now();
    perf.sim = lerp(perf.sim, t1 - t0, 0.1); perf.render = lerp(perf.render, t3 - t2, 0.1); perf.frame = lerp(perf.frame, t3 - t0, 0.1);
  }
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f3d98a', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  marker.visible = false; marker.renderOrder = 6; scene.add(marker);
  const tArrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff9a5c', fog: false, depthTest: false, transparent: true, opacity: 0.95 }));
  tArrow.visible = false; tArrow.renderOrder = 7; scene.add(tArrow);
  // Água (rodada 10): ondas suaves no vertex shader, Fresnel e brilho do sol no fragment, e espuma nas margens.
  // A espuma vem de uma textura 64x64 (2 m por célula) com a altura do terreno ao redor do jogador, atualizada a cada passo de 8 m.
  const FOAM_N = 64, FOAM_CELL = 2;
  const foamData = new Uint8Array(FOAM_N * FOAM_N * 4);
  const foamTex = new THREE.DataTexture(foamData, FOAM_N, FOAM_N, THREE.RGBAFormat);
  foamTex.magFilter = THREE.LinearFilter; foamTex.minFilter = THREE.LinearFilter;
  foamTex.wrapS = foamTex.wrapT = THREE.ClampToEdgeWrapping; foamTex.needsUpdate = true;
  let foamCX = NaN, foamCZ = NaN;
  function updateFoam(cx, cz) {
    if (cx === foamCX && cz === foamCZ) return;
    foamCX = cx; foamCZ = cz;
    const half = FOAM_N * FOAM_CELL / 2;
    // obstáculos na margem (pedras e estruturas marcadas com shore): anel de espuma em volta da base
    const shoreProps = collidersNear(cx, cz, half).filter((c) => c.shore);
    for (let j = 0; j < FOAM_N; j++) for (let i = 0; i < FOAM_N; i++) {
      const x = cx - half + (i + 0.5) * FOAM_CELL, z = cz - half + (j + 0.5) * FOAM_CELL;
      const d = groundY(x, z) - WATER; // d < 0: fundo abaixo da linha d'água
      let v = clamp(1 - Math.abs(d + 0.02) / 0.12, 0, 1); // faixa estreita junto à linha d'água
      for (let k = 0; k < shoreProps.length; k++) {
        const p = shoreProps[k];
        v = Math.max(v, clamp(1 - (Math.hypot(x - p.x, z - p.y) - p.r) / 1.2, 0, 1)); // anel de ~1,2 m em volta da base
      }
      const o = (j * FOAM_N + i) * 4;
      foamData[o] = v * 255;
      foamData[o + 1] = foamData[o + 2] = foamData[o + 3] = 0;
    }
    foamTex.needsUpdate = true;
  }
  const WATER_SHALLOW = new THREE.Color('#9fe0ea');
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsLib.fog,
      uTime: { value: 0 }, uDeep: { value: new THREE.Color('#2e86ad') }, uShallow: { value: new THREE.Color('#6fc3d6') },
      uSky: { value: new THREE.Color('#9fc4d8') }, uSunDir: skyMat.uniforms.uSunDir, uSunCol: skyMat.uniforms.uSunCol, uLight: { value: 1 },
      uFoam: { value: foamTex }, uFoamC: { value: new THREE.Vector2() }, uFoamSize: { value: FOAM_N * FOAM_CELL },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld; varying vec3 vN;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        vec2 q = (modelMatrix * vec4(position, 1.0)).xz; // fase pelo mundo: sem saltos quando a malha é reposicionada
        vec2 d1 = vec2(0.894, 0.447), d2 = vec2(-0.707, 0.707);
        float ph1 = dot(d1, q) * 0.7 + uTime * 1.2, ph2 = dot(d2, q) * 1.2 + uTime * 1.7;
        p.y += 0.10 * sin(ph1) + 0.04 * sin(ph2);
        vec2 g = 0.07 * cos(ph1) * d1 + 0.048 * cos(ph2) * d2; // gradiente da altura, para a normal
        vN = normalize(vec3(-g.x, 1.0, -g.y));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky;
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uLight;
      uniform sampler2D uFoam; uniform vec2 uFoamC; uniform float uFoamSize;
      varying vec3 vWorld; varying vec3 vN;
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize(vN + vec3(sin(vWorld.x * 3.1 + uTime * 2.3), 0.0, cos(vWorld.z * 2.7 - uTime * 2.0)) * 0.035);
        vec3 V = normalize(cameraPosition - vWorld);
        float fr = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        vec3 col = mix(uDeep, uShallow, 0.25 + 0.5 * fr);
        col = mix(col, uSky, fr * 0.55);
        vec3 H = normalize(normalize(uSunDir) + V);
        col += uSunCol * pow(max(dot(n, H), 0.0), 160.0) * 0.9;
        float f = texture2D(uFoam, clamp((vWorld.xz - uFoamC) / uFoamSize + 0.5, 0.0, 1.0)).r;
        float br = 0.55 + 0.45 * sin(vWorld.x * 1.7 + uTime * 1.3) * sin(vWorld.z * 1.9 - uTime * 0.9);
        float crest = 0.5 + 0.5 * sin(dot(vec2(0.894, 0.447), vWorld.xz) * 0.7 + uTime * 1.2); // mesma fase da onda do vertex shader
        float foam = smoothstep(0.35, 0.9, f * br) * (0.6 + 0.4 * crest); // espuma acompanha a crista das ondas
        col = mix(col, vec3(0.92, 0.97, 0.99), foam * 0.9) * uLight;
        gl_FragColor = vec4(col, max(mix(0.66, 0.9, fr), foam * 0.9));
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: true, transparent: true, depthWrite: false,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(300, 300, 150, 150).rotateX(-Math.PI / 2), waterMat);
  water.renderOrder = 1; scene.add(water);

  // ---------- horizonte (rodada 19: mapa inteiro renderizado) ----------
  // Anel de terreno de baixa resolução em volta dos chunks carregados (mesma altura e cor; buraco onde já há chunk detalhado),
  // florestas distantes instanciadas pela mesma densidade de árvores dos chunks e anel de água além do plano de ondas.
  // Refeito quando os chunks terminam de carregar numa célula nova ou o perfil muda. Valores por perfil (provisórios).
  const FAR = { verylow: { r: 150, n: 40, trees: 0 }, low: { r: 210, n: 56, trees: 500 }, medium: { r: 270, n: 72, trees: 1200 }, high: { r: 330, n: 88, trees: 2000 } };
  const farTerr = new THREE.Mesh(new THREE.BufferGeometry(), terrainMat); farTerr.frustumCulled = false; scene.add(farTerr);
  const farMats = [0, 1].map(() => lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  const farTree = [
    new THREE.InstancedMesh(bake([[U.cyl, '#4a3626', [0, 1, 0], [0.5, 2, 0.5]], [U.cone, '#ffffff', [0, 3.6, 0], [3.4, 4.6, 3.4]], [U.cone, '#e4e4e4', [0, 5.4, 0], [2.4, 3.2, 2.4]]]), farMats[0], 2000),
    new THREE.InstancedMesh(bake([[U.cyl, '#4a3626', [0, 1, 0], [0.5, 2, 0.5]], [U.ico0, '#ffffff', [0, 3.4, 0], [3.6, 3.0, 3.6]]]), farMats[1], 2000),
  ];
  for (const t of farTree) { t.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2000 * 3), 3); t.count = 0; t.frustumCulled = false; scene.add(t); }
  const farWater = new THREE.Mesh(new THREE.RingGeometry(150, 1, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#46748a', fog: true }));
  farWater.renderOrder = 0; scene.add(farWater);
  let farSig = '';
  const _fo = new THREE.Object3D(), _fc = new THREE.Color();
  function rebuildFar() {
    const F = FAR[qState.profile] || FAR.medium, n = F.n, R = F.r, step = (2 * R) / n;
    const cx0 = Math.round(chr.pos.x / step) * step, cz0 = Math.round(chr.pos.y / step) * step, N1 = n + 1;
    const H = new Float32Array(N1 * N1), pos = new Float32Array(N1 * N1 * 3), col = new Float32Array(N1 * N1 * 3), nrm = new Float32Array(N1 * N1 * 3);
    for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) { const k = j * N1 + i, x = cx0 - R + i * step, z = cz0 - R + j * step, h = groundY(x, z); H[k] = h; pos[k * 3] = x; pos[k * 3 + 1] = h - 0.3; pos[k * 3 + 2] = z; terrainColor(x, z, h, cTmp); col[k * 3] = cTmp.r; col[k * 3 + 1] = cTmp.g; col[k * 3 + 2] = cTmp.b; }
    for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) { // normais pela própria grade (sem chamadas extras ao terreno)
      const k = j * N1 + i, a = H[j * N1 + Math.max(0, i - 1)] - H[j * N1 + Math.min(n, i + 1)], c = H[Math.max(0, j - 1) * N1 + i] - H[Math.min(n, j + 1) * N1 + i], l = 1 / Math.hypot(a, 2 * step, c);
      nrm[k * 3] = a * l; nrm[k * 3 + 1] = 2 * step * l; nrm[k * 3 + 2] = c * l;
    }
    const loaded = (x, z) => chunks.has(ckey(Math.floor(x / CS), Math.floor(z / CS)));
    const idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x0 = cx0 - R + i * step, z0 = cz0 - R + j * step;
      if (loaded(x0, z0) && loaded(x0 + step, z0) && loaded(x0, z0 + step) && loaded(x0 + step, z0 + step)) continue; // buraco: chunk detalhado já desenha
      const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex(idx);
    farTerr.geometry.dispose(); farTerr.geometry = g;
    // florestas distantes: uma tentativa por célula de 11 m, mesma regra de densidade dos chunks (vnoise / 55), fora dos chunks carregados
    const cnt = [0, 0], cap = F.trees, G = 11;
    if (cap > 0) for (let gz = Math.floor((cz0 - R) / G); gz <= Math.floor((cz0 + R) / G) && cnt[0] + cnt[1] < cap; gz++) for (let gx = Math.floor((cx0 - R) / G); gx <= Math.floor((cx0 + R) / G); gx++) {
      if (cnt[0] + cnt[1] >= cap) break;
      const x = (gx + hash2(gx, gz, SEED + 311)) * G, z = (gz + hash2(gx, gz, SEED + 313)) * G;
      if (Math.abs(x - cx0) > R - 4 || Math.abs(z - cz0) > R - 4 || loaded(x, z)) continue;
      const f = vnoise(x / 55, z / 55, SEED + 5); if (hash2(gx, gz, SEED + 317) > f * 1.1) continue;
      const h = groundY(x, z); if (h < WATER + 0.7 || h > 11 || pathD(x, z) < 3.4 || Math.hypot(x, z) < 10) continue;
      const bm = biomeAt(x, z), k = bm < 0.35 || hash2(gx, gz, SEED + 319) < 0.4 ? 0 : 1, sc = 0.8 + hash2(gx, gz, SEED + 321) * 0.7, t = farTree[k], m = cnt[k]++;
      _fo.position.set(x, h - 0.1, z); _fo.rotation.set(0, hash2(gx, gz, SEED + 323) * 6.28, 0); _fo.scale.setScalar(sc); _fo.updateMatrix(); t.setMatrixAt(m, _fo.matrix);
      const L = k === 0 ? LEAF.pine : bm < 0.35 ? LEAF.ash : bm > 0.65 ? LEAF.gold : LEAF.green; t.setColorAt(m, _fc.copy(L[(hash2(gx, gz, SEED + 325) * 4) | 0]));
    }
    for (let k = 0; k < 2; k++) { farTree[k].count = cnt[k]; farTree[k].instanceMatrix.needsUpdate = true; farTree[k].instanceColor.needsUpdate = true; }
    farWater.geometry.dispose(); farWater.geometry = new THREE.RingGeometry(150, R * 1.15, 64, 1).rotateX(-Math.PI / 2);
  }
  function updateFar() {
    const sig = qState.profile + '|' + lastCC[0] + ',' + lastCC[1] + '|' + chunks.size;
    if (sig !== farSig && backlog === 0) { farSig = sig; rebuildFar(); }
    const wsx = Math.round(chr.pos.x / 8) * 8, wsz = Math.round(chr.pos.y / 8) * 8; farWater.position.set(wsx, WATER_VIS - 0.03, wsz);
    farWater.material.color.copy(waterMat.uniforms.uDeep.value);
  }

  // =====================================================================================================
  // Mundo vivo (dados de data/): progressão e inventário do herói, drops, fauna, NPCs, estruturas, missões e painéis.
  // =====================================================================================================
  let prog = Prog.createProgression(), inv = Inv.createInventory(100, 30), wallet = { copper: 0 }, qlog = Q.createQuestLog(data), rep = Rep.createReputationState(data);
  const hbuff = { rate: 0, left: 0 }; // regeneração de comida/poção (itens com hp_regen_per_sec)
  const rk = (r) => String(r || 'comum').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const RCOL = { comum: '#d8d4c8', incomum: '#6ee06e', raro: '#4aa0ff', epico: '#c36bff', lendario: '#ffb43a' };
  const itemDef = (id) => Inv.lookup(data, id) || data.maps.currencies.get(id) || null;
  const itemName = (id) => { const d = itemDef(id); return d ? d.name : id; };
  const npcName = (id) => { const n = data.maps.npcs.get(id); if (n) return n.name; const f = [...data.maps.factions.values()].find((x) => x.leader && x.leader.id === id); return f ? f.leader.name : (data.maps.monsters.get(id) || {}).name || id; };
  const structName = (id) => (data.maps.structures.get(id) || {}).name || id;
  const regionName = (id) => (tb.regions[id] || {}).name || id;
  const factionName = (id) => (id && data.maps.factions.get(id) ? data.maps.factions.get(id).name : 'Sem facção');
  const money = (c) => Econ.formatCurrency(c);

  function recalcHero(fill) {
    const s = heroStats(prog.level, prog.attributes), rh = hero.stats.hp > 0 ? hero.hp / hero.stats.hp : 1, rm = hero.stats.mana > 0 ? hero.mana / hero.stats.mana : 1;
    Object.assign(hero.stats, s); hero.level = prog.level;
    if (fill) { hero.hp = s.hp; hero.mana = s.mana; } else { hero.hp = Math.min(s.hp, Math.max(1, s.hp * rh)); hero.mana = Math.min(s.mana, s.mana * rm); }
    { const m = staminaMax(prog.attributes); if (m !== stam.max) { stam.cur = Math.min(m, stam.cur * (m / stam.max)); stam.max = m; } }
  }
  let bannerT = 0;
  function banner(t1, t2) { const b = $('banner'); b.innerHTML = esc(t1) + (t2 ? '<small>' + esc(t2) + '</small>' : ''); b.classList.add('on'); bannerT = 3.4; }
  function grantXp(amount, src) {
    amount = Math.max(1, Math.round(amount));
    const r = Prog.addXp(prog, amount);
    if (r.ok && r.levelsGained > 0) {
      recalcHero(true);
      const gy = groundY(chr.pos.x, chr.pos.y);
      banner('Nível ' + prog.level + '!', `+${r.levelsGained * Prog.POINTS_PER_LEVEL} pontos de atributo (tecla I)`);
      floatText('Nível ' + prog.level, chr.pos.x, gy + 2.7, chr.pos.y, 'big', '#ffd45a');
      fxRing(chr.pos.x, gy, chr.pos.y, '#ffd45a', 1.6, 26); fxBurst(chr.pos.x, gy, chr.pos.y, '#ffd45a', 'up', 30, 1);
      toast(`Nível ${prog.level}! +${r.levelsGained * Prog.POINTS_PER_LEVEL} pontos de atributo`); applyUnlocks(true);
    }
  }

  // ---------- drops no chão (rodada 16): modelo por forma do item (presa, pele, carne, olho, escama...) + anel na cor da raridade ----------
  // Forma e cor vêm de src/inventoryUi.js (dropKind/dropLook); um InstancedMesh por forma (só desenha as formas presentes) e um para os anéis.
  const DROP_MAX = 48, drops = [];
  let dropsDirty = false;
  const W1 = '#ffffff', SH = '#bdbdbd', DK2 = '#1a1a1a';
  const DROP_SHAPES = {
    fang: [[U.cone6, W1, [0, 0.12, 0], [0.32, 0.85, 0.32], [0, 0, 0.35]], [U.cyl6, SH, [0.14, -0.3, 0], [0.36, 0.16, 0.36], [0, 0, 0.35]]],
    horn: [[U.cone6, W1, [0, 0.05, 0], [0.38, 0.55, 0.38], [0, 0, 0.25]], [U.cone6, W1, [0.2, 0.45, 0], [0.24, 0.5, 0.24], [0, 0, 0.8]], [U.cyl6, SH, [-0.06, -0.26, 0], [0.42, 0.12, 0.42], [0, 0, 0.25]]],
    heart: [[U.ico, W1, [-0.15, 0.12, 0], [0.44, 0.44, 0.38]], [U.ico, W1, [0.15, 0.12, 0], [0.44, 0.44, 0.38]], [U.cone6, W1, [0, -0.2, 0], [0.62, 0.52, 0.4], [Math.PI, 0, 0]]],
    eye: [[U.ico, W1, [0, 0, 0], [0.62, 0.62, 0.62]], [U.cyl8, SH, [0, 0, 0.26], [0.32, 0.06, 0.32], [Math.PI / 2, 0, 0]], [U.cyl8, DK2, [0, 0, 0.3], [0.15, 0.05, 0.15], [Math.PI / 2, 0, 0]]],
    hide: [[U.box, W1, [0, 0, 0], [0.9, 0.08, 0.65]], [U.box, SH, [0.12, 0.08, 0.04], [0.55, 0.07, 0.5], [0, 0.4, 0.15]], [U.box, W1, [-0.36, 0.02, 0.3], [0.22, 0.06, 0.2], [0, 0.6, 0]]],
    meat: [[U.ico0, W1, [-0.08, 0, 0], [0.7, 0.5, 0.55]], [U.cyl6, '#e9e0cc', [0.38, 0, 0], [0.12, 0.42, 0.12], [0, 0, Math.PI / 2]], [U.ico0, '#e9e0cc', [0.62, 0, 0], [0.2, 0.2, 0.2]]],
    scale: [[U.cyl6, W1, [0, 0, 0], [0.75, 0.07, 0.85], [0.4, 0, 0]], [U.cyl6, SH, [0, 0.05, 0.03], [0.45, 0.06, 0.5], [0.4, 0, 0]]],
    feather: [[U.box, SH, [0, 0, 0], [0.05, 1.0, 0.05], [0, 0, 0.3]], [U.box, W1, [0.06, 0.1, 0], [0.32, 0.72, 0.03], [0, 0, 0.3]]],
    tail: [[U.ico0, W1, [-0.25, -0.2, 0], [0.42, 0.42, 0.42]], [U.ico0, W1, [0, -0.05, 0], [0.34, 0.34, 0.34]], [U.ico0, W1, [0.18, 0.15, 0], [0.26, 0.26, 0.26]], [U.ico0, SH, [0.28, 0.36, 0], [0.18, 0.18, 0.18]]],
    essence: [[U.ico, W1, [0, 0, 0], [0.5, 0.64, 0.5]], [U.tetra, W1, [0.32, 0.3, 0], [0.12, 0.12, 0.12]], [U.tetra, W1, [-0.3, -0.25, 0.1], [0.1, 0.1, 0.1]]],
    horseshoe: [[U.box, W1, [-0.25, -0.05, 0], [0.11, 0.55, 0.11]], [U.box, W1, [0.25, -0.05, 0], [0.11, 0.55, 0.11]], [U.box, W1, [0, 0.24, 0], [0.61, 0.11, 0.11]]],
    rune: [[U.box, SH, [0, 0, 0], [0.55, 0.72, 0.14]], [U.box, W1, [0, 0, 0.08], [0.08, 0.48, 0.02]], [U.box, W1, [0, 0.05, 0.08], [0.32, 0.06, 0.02], [0, 0, 0.6]]],
    pearl: [[U.ico, W1, [0, 0, 0], [0.5, 0.5, 0.5]]],
    crystal: [[U.octa, W1, [0, 0.1, 0], [0.34, 0.9, 0.34]], [U.octa, SH, [0.2, -0.08, 0.05], [0.22, 0.55, 0.22], [0, 0, -0.4]], [U.octa, SH, [-0.18, -0.1, -0.05], [0.2, 0.45, 0.2], [0, 0, 0.45]]],
    mushroom: [[U.cyl8, '#efe6d0', [0, -0.15, 0], [0.18, 0.4, 0.18]], [U.ico, W1, [0, 0.1, 0], [0.62, 0.28, 0.62]]],
    wood: [[U.cyl8, W1, [0, 0, 0], [0.3, 0.9, 0.3], [0, 0, 1.3]], [U.box, SH, [0.1, 0.12, 0], [0.06, 0.3, 0.06], [0, 0, -0.4]]],
    herb: [[U.box, W1, [-0.08, 0.05, 0], [0.13, 0.6, 0.04], [0, 0, 0.35]], [U.box, W1, [0.08, 0.05, 0], [0.13, 0.6, 0.04], [0, 0, -0.35]], [U.box, SH, [0, 0.08, 0.05], [0.13, 0.62, 0.04], [0.35, 0, 0]], [U.cyl6, '#4a3a2a', [0, -0.3, 0], [0.06, 0.2, 0.06]]],
    ore: [[U.dodeca, SH, [0, 0, 0], [0.72, 0.56, 0.62]], [U.octa, W1, [0.2, 0.2, 0.12], [0.2, 0.26, 0.2]], [U.octa, W1, [-0.18, 0.12, -0.1], [0.16, 0.2, 0.16]]],
    flask: [[U.ico, W1, [0, -0.08, 0], [0.48, 0.48, 0.48]], [U.cyl6, W1, [0, 0.24, 0], [0.16, 0.24, 0.16]], [U.cyl6, '#7a5a3c', [0, 0.4, 0], [0.19, 0.09, 0.19]]],
    gem: [[U.octa, W1, [0, 0, 0], [1, 1.35, 1]]],
    coin: [[U.cyl8, W1, [0, 0, 0], [0.62, 0.09, 0.62], [Math.PI / 2, 0, 0]], [U.cyl8, SH, [0, 0, 0.05], [0.42, 0.02, 0.42], [Math.PI / 2, 0, 0]]],
    // armas e equipamentos (cores próprias; o anel mostra a raridade)
    sword: [[U.box, '#3a2a1e', [0, -0.45, 0], [0.07, 0.22, 0.07]], [U.box, '#9aa0a8', [0, -0.32, 0], [0.32, 0.05, 0.08]], [U.box, '#c9ccd0', [0, 0.15, 0], [0.1, 0.9, 0.03]], [U.cone4, '#c9ccd0', [0, 0.66, 0], [0.1, 0.14, 0.03]], [U.octa, '#9aa0a8', [0, -0.58, 0], [0.09, 0.09, 0.09]]],
    dagger: [[U.box, '#3a2a1e', [0, -0.25, 0], [0.07, 0.2, 0.07]], [U.box, '#9aa0a8', [0, -0.14, 0], [0.2, 0.04, 0.07]], [U.cone4, '#b9bcc0', [0, 0.1, 0], [0.09, 0.46, 0.03]]],
    staff: [[U.cyl6, '#5a4030', [0, -0.05, 0], [0.06, 1.35, 0.06]], [U.cyl6, '#9aa0a8', [0, 0.64, 0], [0.1, 0.06, 0.1]], [U.octa, '#ff7a2a', [0, 0.8, 0], [0.17, 0.27, 0.17]], [U.cone, '#9aa0a8', [0.08, 0.78, 0], [0.05, 0.22, 0.05], [0, 0, -0.3]], [U.cone, '#9aa0a8', [-0.08, 0.78, 0], [0.05, 0.22, 0.05], [0, 0, 0.3]]],
    bow: [[U.box, '#5a3d26', [0, 0, 0], [0.07, 0.3, 0.07]], [U.box, '#6a4a30', [0, 0.38, 0.1], [0.06, 0.55, 0.06], [-0.35, 0, 0]], [U.box, '#6a4a30', [0, -0.38, 0.1], [0.06, 0.55, 0.06], [0.35, 0, 0]], [U.box, '#e8e0cc', [0, 0, 0.21], [0.015, 1.2, 0.015]]],
    hammer: [[U.cyl6, '#4a3626', [0, -0.1, 0], [0.06, 0.95, 0.06]], [U.box, '#6f7178', [0, 0.42, 0], [0.42, 0.24, 0.24]], [U.box, '#9aa0a8', [0, 0.42, 0], [0.46, 0.06, 0.26]]],
    spear: [[U.cyl6, '#4a3626', [0, -0.05, 0], [0.05, 1.45, 0.05]], [U.cone4, '#c9ccd0', [0, 0.82, 0], [0.11, 0.3, 0.04]], [U.box, '#8a2a20', [0, 0.62, 0], [0.08, 0.1, 0.08]]],
    book: [[U.box, '#5a2a2a', [0, 0, 0], [0.42, 0.52, 0.12]], [U.box, '#e8e0cc', [0.03, 0, 0], [0.38, 0.48, 0.13]], [U.octa, '#e0b84a', [0, 0.05, 0.07], [0.1, 0.13, 0.04]]],
    helm: [[U.ico, '#9aa0a8', [0, 0.05, 0], [0.55, 0.46, 0.55]], [U.cyl8, '#7d838b', [0, -0.13, 0], [0.62, 0.07, 0.62]], [U.box, '#7d838b', [0, -0.05, 0.27], [0.06, 0.26, 0.04]]],
    armor: [[U.box, '#8a8f96', [0, 0, 0], [0.6, 0.62, 0.3]], [U.ico, '#9aa0a8', [-0.36, 0.22, 0], [0.26, 0.2, 0.32]], [U.ico, '#9aa0a8', [0.36, 0.22, 0], [0.26, 0.2, 0.32]], [U.box, '#5a3a24', [0, -0.24, 0], [0.62, 0.08, 0.32]]],
    boots: [[U.box, '#5a3a24', [-0.15, 0.02, 0], [0.18, 0.42, 0.2]], [U.box, '#4a2f1d', [-0.15, -0.16, 0.1], [0.18, 0.1, 0.36]], [U.box, '#5a3a24', [0.15, 0.02, 0], [0.18, 0.42, 0.2]], [U.box, '#4a2f1d', [0.15, -0.16, 0.1], [0.18, 0.1, 0.36]]],
    cloak: [[U.cone6, '#3a3945', [0, -0.05, 0], [0.72, 0.9, 0.42]], [U.box, '#9aa0a8', [0, 0.36, 0.18], [0.1, 0.06, 0.04]]],
    shield: [[U.cyl8, '#7a5a3c', [0, 0, 0], [0.72, 0.08, 0.72], [Math.PI / 2, 0, 0]], [U.cyl8, '#9aa0a8', [0, 0, -0.01], [0.78, 0.05, 0.78], [Math.PI / 2, 0, 0]], [U.ico, '#9aa0a8', [0, 0, 0.06], [0.18, 0.18, 0.1]]],
    ring: [[new THREE.TorusGeometry(0.25, 0.06, 6, 14), '#e0b84a', [0, 0, 0]], [U.octa, '#8fd0ff', [0, 0.3, 0], [0.14, 0.18, 0.14]]],
  };
  const DROP_GEAR = new Set(['sword', 'dagger', 'bow', 'staff', 'hammer', 'spear', 'book', 'helm', 'armor', 'boots', 'cloak', 'shield', 'ring']); // maiores no chão
  const DROP_GLOW = { essence: 1, crystal: 1, gem: 1 }; // formas que brilham (sem luz): essências, cristais e a gema genérica
  const dropMeshes = {};
  for (const k of Ui.DROP_KIND_LIST) {
    const mat = DROP_GLOW[k] ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }) : lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    const im = new THREE.InstancedMesh(bake(DROP_SHAPES[k] || DROP_SHAPES.gem), mat, DROP_MAX);
    im.instanceMatrix.setUsage(35048); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DROP_MAX * 3), 3);
    im.count = 0; im.visible = false; im.frustumCulled = false; scene.add(im); dropMeshes[k] = im;
  }
  const dropRing = new THREE.InstancedMesh(new THREE.RingGeometry(0.34, 0.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false, fog: true }), DROP_MAX);
  dropRing.instanceMatrix.setUsage(35048); dropRing.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DROP_MAX * 3), 3); dropRing.count = 0; dropRing.frustumCulled = false; dropRing.renderOrder = 3; scene.add(dropRing);
  const _dO = new THREE.Object3D();
  function addDrop(itemId, qty, x, z) {
    for (const d of drops) if (d.id === itemId && Math.hypot(d.x - x, d.z - z) < 1.4) { d.qty += qty; d.t0 = now; return d; }
    if (drops.length >= DROP_MAX) drops.shift();
    const def = itemDef(itemId) || {}, coin = data.maps.currencies.has(itemId), look = coin ? { kind: 'coin', color: '#ffd45a' } : Ui.dropLook(def);
    const d = { id: itemId, qty, x, z, y: groundY(x, z), t0: now, ph: Math.random() * 6.28, rar: rk(def.rarity), coin, kind: look.kind, col: look.color };
    drops.push(d); dropsDirty = true; return d;
  }
  function rollDrops(list, x, z) {
    const got = [];
    for (const dr of list || []) {
      if (Math.random() >= dr.chance) continue;
      const q = dr.min + Math.floor(Math.random() * (dr.max - dr.min + 1)), a = Math.random() * 6.28, r = 0.5 + Math.random() * 1.3;
      addDrop(dr.item_id, q, x + Math.cos(a) * r, z + Math.sin(a) * r); got.push(`${itemName(dr.item_id)} x${q}`);
    }
    return got;
  }
  function updateDrops() {
    for (let i = drops.length - 1; i >= 0; i--) if (now - drops[i].t0 > 240) { drops.splice(i, 1); dropsDirty = true; }
    const cnt = {};
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i], im = dropMeshes[d.kind] || dropMeshes.gem, k = cnt[d.kind] = (cnt[d.kind] || 0) + 1, j = k - 1;
      const sc = d.coin ? 0.5 : d.kind === 'gem' ? 0.45 : DROP_GEAR.has(d.kind) ? 1.0 : 0.72, y = d.y + 0.34 + Math.sin(now * 2.2 + d.ph) * 0.06;
      _dO.position.set(d.x, y, d.z); _dO.rotation.set(0, now * 1.6 + d.ph, d.kind === 'hide' || d.kind === 'scale' ? 0.3 : 0); _dO.scale.setScalar(sc); _dO.updateMatrix();
      im.setMatrixAt(j, _dO.matrix);
      const rc = RCOL[d.rar] || RCOL.comum;
      im.setColorAt(j, _col.set(d.col || (d.coin ? '#ffd45a' : rc)));
      _dO.position.set(d.x, d.y + 0.04, d.z); _dO.rotation.set(0, 0, 0); _dO.scale.setScalar(0.9 + Math.sin(now * 3 + d.ph) * 0.06); _dO.updateMatrix();
      dropRing.setMatrixAt(i, _dO.matrix); dropRing.setColorAt(i, _col.set(d.coin ? '#ffd45a' : rc));
    }
    for (const k in dropMeshes) { const im = dropMeshes[k], n = cnt[k] || 0; im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
    dropRing.count = drops.length; if (drops.length) { dropRing.instanceMatrix.needsUpdate = true; dropRing.instanceColor.needsUpdate = true; }
    dropsDirty = false;
  }
  function pickDrop(d) {
    let ok = true;
    if (d.coin) { wallet.copper += d.qty * coinCopper(d.id); toastItem(d.id, d.qty); }
    else {
      const r = Inv.addItem(inv, d.id, d.qty, data);
      if (!r.ok) { ok = false; toastBad({ peso_excedido: 'Você não aguenta mais peso.', sem_espaco: 'Inventário cheio.', item_unico: 'Você já possui este item único.' }[r.reason] || 'Não foi possível coletar (' + r.reason + ').'); }
      else { toastItem(d.id, d.qty); for (const fid of ITEM_FAUNA.get(d.id) || []) WM.markCollected(WS, fid); WM.markCollected(WS, d.id); journalEvent({ type: 'item', id: d.id, qty: d.qty }); }
    }
    if (!ok) return;
    const i = drops.indexOf(d); if (i >= 0) drops.splice(i, 1); dropsDirty = true;
    floatText('+' + d.qty + ' ' + itemName(d.id), d.x, d.y + 1.2, d.z, '', RCOL[d.rar] || '#fff');
    fxBurst(d.x, d.y + 0.4, d.z, RCOL[d.rar] || '#fff', 'up', 10, 0.6);
  }

  // ---------- fauna (data/fauna.json): modelos low-poly por espécie, comportamento e drops ----------
  // Espécies com forma própria; as demais usam um quadrúpede genérico com cor derivada do id. k: q = quadrúpede, b = ave.
  const SPECIES = {
    FAUNA_OVELHA_DOURADA: { k: 'q', c1: '#eadba0', c2: '#4a3a2c', s: 0.95, L: 0.95, H: 0.34, W: 0.55, wool: 1, ears: 1, tail: 's' },
    FAUNA_COELHO_DE_CAMPO: { k: 'q', c1: '#b9a58a', c2: '#f0e8da', s: 0.8, L: 0.5, H: 0.16, W: 0.3, ears: 3, tail: 's' },
    FAUNA_CORUJA_DO_BOSQUE: { k: 'b', c1: '#8a7a5a', c2: '#e8dcc0', s: 0.95, owl: 1 },
    FAUNA_CABRA_DE_CINZA: { k: 'q', c1: '#9a948c', c2: '#4a4642', s: 0.95, L: 0.9, H: 0.46, W: 0.38, horns: 1, ears: 1, tail: 's' },
    FAUNA_LAGARTIXA_DE_BRASA: { k: 'q', c1: '#c0501c', c2: '#ffb347', s: 0.9, L: 0.6, H: 0.07, W: 0.2, tail: 'l' },
    FAUNA_CORVO_DE_CINZA: { k: 'b', c1: '#2a2830', c2: '#4a4852', s: 0.9 },
    FAUNA_CARNEIRO_DA_MONTANHA: { k: 'q', c1: '#cfc7b6', c2: '#5c574e', s: 1.0, L: 1.1, H: 0.5, W: 0.5, horns: 2, ears: 1, tail: 's' },
    FAUNA_JACARE_DO_BREJO: { k: 'q', c1: '#4d6b3a', c2: '#2c3d22', s: 1.1, L: 1.5, H: 0.14, W: 0.42, tail: 'l' },
    FAUNA_BUFALO_DE_YSMARA: { k: 'q', c1: '#5a4636', c2: '#2e2218', s: 1.15, L: 1.35, H: 0.55, W: 0.75, horns: 2, ears: 1, tail: 's' },
    FAUNA_GAZELA_DA_SAVANA: { k: 'q', c1: '#c4965a', c2: '#f0e6d0', s: 1.0, L: 0.95, H: 0.6, W: 0.34, horns: 1, ears: 1, tail: 's' },
    FAUNA_CERVO_DE_LUZ: { k: 'q', c1: '#cfe4ff', c2: '#ffe9a8', s: 1.1, L: 1.0, H: 0.62, W: 0.4, horns: 2, ears: 1, tail: 's' },
    FAUNA_RAPOSA_DO_DESERTO: { k: 'q', c1: '#c9803f', c2: '#efe4d0', s: 0.9, L: 0.62, H: 0.24, W: 0.3, ears: 1, tail: 'l' },
    FAUNA_ARARA_PRISMATICA: { k: 'b', c1: '#e8503a', c2: '#3a8ae8', s: 0.9 },
  };
  const FAUNA_BY_BIOME = {};
  for (const f of data.maps.fauna.values()) (FAUNA_BY_BIOME[f.biome] = FAUNA_BY_BIOME[f.biome] || []).push(f);
  // Espécies que têm esqueleto na lib (cervo, raposa, javali/búfalo) também aparecem nos bosques e campos do protótipo (nos dados elas moram em biomas que ainda não existem aqui).
  for (const [b, id] of [['BIOME_BOSQUE', 'FAUNA_CERVO_DE_LUZ'], ['BIOME_BOSQUE', 'FAUNA_BUFALO_DE_YSMARA'], ['BIOME_CAMPO', 'FAUNA_RAPOSA_DO_DESERTO']]) { const d = data.maps.fauna.get(id); if (d && !(FAUNA_BY_BIOME[b] || []).includes(d)) (FAUNA_BY_BIOME[b] = FAUNA_BY_BIOME[b] || []).push(d); }
  const FPROF = { verylow: { min: 0, max: 1, vis: 26 }, low: { min: 1, max: 2, vis: 38 }, medium: { min: 1, max: 3, vis: 56 }, high: { min: 1, max: 3, vis: 72 } };
  function faunaSpec(def) {
    if (SPECIES[def.id]) return SPECIES[def.id];
    const h = strHash(def.id), c = new THREE.Color().setHSL((h % 360) / 360, 0.35, 0.5);
    return (SPECIES[def.id] = { k: 'q', c1: '#' + c.getHexString(), c2: '#3a3128', s: 0.8, L: 0.8, H: 0.3, W: 0.4, ears: 1, tail: 's' });
  }
  const faunaGeo = {};
  const faunaMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  function faunaGeoFor(def) {
    if (faunaGeo[def.id]) return faunaGeo[def.id];
    const sp = faunaSpec(def), P = [], out = {};
    if (sp.k === 'b') {
      P.push([U.ico, sp.c1, [0, 0.32, 0], [0.3, 0.28, 0.45]], [U.ico, sp.c2, [0, 0.28, 0.06], [0.22, 0.2, 0.3]], [U.ico, sp.c1, [0, 0.54, 0.2], [0.22, 0.22, 0.22]], [U.cone, '#e8b84a', [0, 0.5, 0.36], [0.07, 0.15, 0.07], [1.57, 0, 0]],
        [U.box, '#15110f', [-0.07, 0.58, 0.3], [0.04, 0.05, 0.03]], [U.box, '#15110f', [0.07, 0.58, 0.3], [0.04, 0.05, 0.03]], [U.box, sp.c1, [0, 0.3, -0.32], [0.14, 0.04, 0.28], [0.3, 0, 0]],
        [U.box, '#c9a24a', [-0.05, 0.1, 0.02], [0.03, 0.2, 0.03]], [U.box, '#c9a24a', [0.05, 0.1, 0.02], [0.03, 0.2, 0.03]]);
      if (sp.owl) P.push([U.cone, sp.c1, [-0.08, 0.7, 0.2], [0.05, 0.12, 0.05]], [U.cone, sp.c1, [0.08, 0.7, 0.2], [0.05, 0.12, 0.05]], [U.ico0, '#ffd45a', [-0.07, 0.57, 0.3], [0.08, 0.08, 0.04]], [U.ico0, '#ffd45a', [0.07, 0.57, 0.3], [0.08, 0.08, 0.04]]);
      out.body = bake(P).translate(0, -0.3, 0); out.hip = 0.3; out.height = 0.75;
      out.pA = bake([[U.box, sp.c2, [-0.2, 0, 0], [0.4, 0.04, 0.3]]]); out.pB = bake([[U.box, sp.c2, [0.2, 0, 0], [0.4, 0.04, 0.3]]]); out.wingX = 0.14; out.wingY = 0.38;
    } else {
      const { L, H, W } = sp, bh = W * 0.95, by = H + bh * 0.5, hy = by + bh * 0.3, hz = L * 0.5 + W * 0.12;
      P.push([U.ico, sp.c1, [0, by, 0], [W, bh, L]]);
      if (sp.wool) P.push([U.ico, sp.c1, [0, by + bh * 0.2, -L * 0.05], [W * 1.25, bh * 1.1, L * 0.9]], [U.ico0, sp.c1, [W * 0.3, by + bh * 0.5, L * 0.2], [W * 0.6, W * 0.5, W * 0.6]], [U.ico0, sp.c1, [-W * 0.3, by + bh * 0.5, -L * 0.2], [W * 0.6, W * 0.5, W * 0.6]]);
      P.push([U.ico, sp.wool ? sp.c2 : sp.c1, [0, hy, hz], [W * 0.55, W * 0.55, W * 0.7]], [U.box, sp.c2, [0, hy - W * 0.08, hz + W * 0.35], [W * 0.28, W * 0.24, W * 0.3]],
        [U.box, '#15110f', [-W * 0.2, hy + W * 0.1, hz + W * 0.22], [W * 0.07, W * 0.07, W * 0.05]], [U.box, '#15110f', [W * 0.2, hy + W * 0.1, hz + W * 0.22], [W * 0.07, W * 0.07, W * 0.05]]);
      if (sp.ears) for (const sx of [-1, 1]) P.push([U.cone, sp.c2, [sx * W * 0.22, hy + W * 0.38, hz - W * 0.05], [W * 0.14, W * 0.22 * (sp.ears === 3 ? 2.4 : 1), W * 0.1], [0, 0, -sx * (sp.ears === 3 ? 0.1 : 0.5)]]);
      if (sp.horns) for (const sx of [-1, 1]) P.push([U.cone, '#e8dfc8', [sx * W * 0.2, hy + W * 0.45, hz - 0.04], [W * 0.1, W * 0.4 * (sp.horns === 2 ? 1.4 : 1), W * 0.1], [-0.4, 0, -sx * 0.35]]);
      if (sp.tail === 'l') P.push([U.cone, sp.c1, [0, by - bh * 0.1, -L * 0.5 - L * 0.28], [W * 0.22, L * 0.7, W * 0.22], [-1.45, 0, 0]]); else P.push([U.ico0, sp.c2, [0, by + bh * 0.2, -L * 0.52], [W * 0.26, W * 0.26, W * 0.26]]);
      out.body = bake(P).translate(0, -H, 0); out.hip = H; out.height = hy + W * 0.5;
      out.pA = bake([[U.box, sp.c2, [-W * 0.3, -H / 2, 0], [W * 0.2, H, W * 0.2]], [U.box, sp.c2, [W * 0.3, -H / 2, 0], [W * 0.2, H, W * 0.2]]]); out.pB = out.pA; out.legZ = L * 0.32;
    }
    return (faunaGeo[def.id] = out);
  }
  const faunaList = [];
  let faunaUid = 1;
  function spawnFauna(d0, x, z, key, ch) {
    const sp = faunaSpec(d0), g = faunaGeoFor(d0), bird = sp.k === 'b';
    const root = new THREE.Group(); root.rotation.order = 'YXZ';
    const inner = new THREE.Group(); inner.scale.setScalar(sp.s); root.add(inner);
    const body = new THREE.Mesh(g.body, faunaMat); body.position.y = g.hip; inner.add(body);
    const pA = new THREE.Mesh(g.pA, faunaMat), pB = new THREE.Mesh(g.pB, faunaMat);
    if (bird) { pA.position.set(-g.wingX, g.wingY, 0); pB.position.set(g.wingX, g.wingY, 0); } else { pA.position.set(0, g.hip, g.legZ); pB.position.set(0, g.hip, -g.legZ); }
    inner.add(pA, pB);
    const def = { id: d0.id, name: d0.name, level: 1 + Math.floor(d0.hp / 40), rarity: 'comum', hp: d0.hp, auras: {}, state: {}, tags: ['fauna'], drops: d0.drops || [],
      stats: { hp: d0.hp, attack: Math.round(4 + d0.hp * 0.12), defense: 0, magic: 0, speed: d0.speed }, elements: { primary: [], weak_to: [], resistant_to: [], immune_to: [] } };
    const a0 = hash2(Math.floor(x), Math.floor(z), 9) * 6.28;
    const f = { fa: true, def, id: d0.id, d0, sp, bird, key, ch, M: { root, height: g.height * sp.s, sp: { s: sp.s }, fly: 0 }, inner, body, pA, pB, pos: { x, y: z }, home: { x, y: z }, facing: { x: Math.sin(a0), y: Math.cos(a0) },
      beh: d0.behavior, nocturnal: d0.habit === 'noturno', st: 'idle', t: rnd(0.5, 3), wander: null, phase: Math.random() * 6, speed: 0, fleeT: 0, angry: 0, biteCd: 0, alt: 0, lastHp: def.hp, dying: false, deathT: 0, flash: 0, impactAt: 0, tickAcc: 0, sleeping: false, uid: faunaUid++ };
    root.position.set(x, groundY(x, z), z); root.visible = false; scene.add(root); faunaList.push(f);
    return f;
  }
  function removeFauna(f) {
    crRelease(f);
    scene.remove(f.M.root);
    const i = faunaList.indexOf(f); if (i >= 0) faunaList.splice(i, 1);
    if (f.ch) { const c = f.ch.fauna.indexOf(f); if (c >= 0) f.ch.fauna.splice(c, 1); }
    if (focus === f) focus = null;
  }
  function faunaBiomeAt(x, z, h) {
    if (h > 7.2) return 'BIOME_MONTANHA';
    if (biomeAt(x, z) < 0.42) return 'BIOME_ENCOSTA_VULCANICA';
    return vnoise(x / 55, z / 55, SEED + 5) > 0.55 ? 'BIOME_BOSQUE' : 'BIOME_CAMPO';
  }
  function spawnChunkFauna(ch) {
    const P = FPROF[qState.profile], r = Env.mulberry32(Math.floor(hash2(ch.cx, ch.cz, SEED + 501) * 4294967295) >>> 0), n = P.min + Math.floor(r() * (P.max - P.min + 1));
    for (let i = 0; i < n; i++) {
      const x = ch.cx * CS + 3 + r() * (CS - 6), z = ch.cz * CS + 3 + r() * (CS - 6), h = groundY(x, z), pick = r(), list = FAUNA_BY_BIOME[faunaBiomeAt(x, z, h)];
      if (!list || h < WATER + 0.8 || nearLandmark(x, z, 1.5)) continue;
      const key = ckey(ch.cx, ch.cz) + ',f' + i, t = killed.get(key);
      if (t !== undefined && now - t < 240) continue;
      ch.fauna.push(spawnFauna(list[Math.floor(pick * list.length)], x, z, key, ch));
    }
  }
  function killFauna(f) {
    f.dying = true; f.deathT = 0; if (f.key) killed.set(f.key, now);
    WM.markSeen(WS, f.id); rollDrops(f.def.drops, f.pos.x, f.pos.y);
    grantXp(Prog.monsterXp(f.def.level, 'comum', prog.level) * XP_RATE, f.def.name);
    journalEvent({ type: 'kill', id: f.id });
    fxBurst(f.pos.x, groundY(f.pos.x, f.pos.y) + 0.4, f.pos.y, '#cfae6a', 'up', 10, 0.6);
    shatter(f.pos.x, groundY(f.pos.x, f.pos.y) + (f.M.fly || 0), f.pos.y, Math.max(0.35, (f.sp.s || 0.8) * 0.8), [f.sp.c1 || '#8a7a60', f.sp.c2 || '#3a3128', f.sp.c1 || '#8a7a60']); // fratura 3D
    f.M.root.visible = false;
  }
  let dayNow = true;
  function updateFauna(f, dt) {
    const d = f.def, root = f.M.root;
    if (f.dying) { f.deathT += dt; root.visible = false; if (f.deathT > 2.0) removeFauna(f); return; } // fratura 3D: corpo virou blocos
    if (d.hp <= 0 && now >= f.impactAt - 0.001) { killFauna(f); return; }
    const dx = chr.pos.x - f.pos.x, dy = chr.pos.y - f.pos.y, dist = Math.hypot(dx, dy), vis = FPROF[qState.profile].vis;
    if (dist > vis) { root.visible = false; return; }
    root.visible = true;
    f.tickAcc += dt; if (f.tickAcc >= 1) { St.tick(d, now, 1); f.tickAcc = 0; }
    if (d.hp < f.lastHp) { f.flash = 1; if (f.beh === 'territorial') f.angry = 10; else f.fleeT = 4.5; }
    f.lastHp = d.hp;
    const frozen = St.isImmobilized(d, now), mult = St.moveSpeedMultiplier(d, now), sp = d.stats.speed;
    const active = f.nocturnal ? !dayNow : dayNow;
    f.fleeT = Math.max(0, f.fleeT - dt); f.angry = Math.max(0, f.angry - dt); f.biteCd -= dt;
    let wx = 0, wy = 0, spd = 0, graze = false;
    const hd = Math.hypot(f.home.x - f.pos.x, f.home.y - f.pos.y);
    if (frozen) f.st = 'idle';
    else if (f.fleeT > 0 || (f.beh === 'fuga' && active && !dead && dist < 8)) {
      f.st = 'flee'; if (dist < 0.01) { wx = 1; } else { wx = -dx / dist; wy = -dy / dist; } spd = Math.min(sp, 7.5) * mult; f.sleeping = false;
    } else if (f.beh === 'territorial' && !dead && active && (dist < 5.5 || f.angry > 0) && dist < 16 && hd < 26) {
      f.st = 'chase'; f.sleeping = false; wx = dx / (dist || 1); wy = dy / (dist || 1);
      if (dist > 1.5) spd = sp * 0.65 * mult; else if (f.biteCd <= 0) { f.biteCd = 1.7; const r = Combat.computeDamage(data, { base: d.stats.attack, defense: heroDef() }); hurtHero(r.damage, f); }
    } else if (!active && dist > 3.5) { f.st = 'sleep'; f.sleeping = true; }
    else {
      f.sleeping = false; f.t -= dt;
      if (f.t <= 0) { // novo plano: pastar parado ou andar até um ponto perto de casa
        if (Math.random() < 0.45) { f.wander = null; f.t = rnd(2, 5); f.st = 'graze'; } else { const a = Math.random() * 6.28, rr = rnd(1, 6); f.wander = { x: f.home.x + Math.cos(a) * rr, y: f.home.y + Math.sin(a) * rr }; f.t = rnd(3, 6); f.st = 'walk'; }
      }
      if (f.st === 'walk' && f.wander) { const ex = f.wander.x - f.pos.x, ey = f.wander.y - f.pos.y, ed = Math.hypot(ex, ey); if (ed > 0.5) { wx = ex / ed; wy = ey / ed; spd = Math.min(sp * 0.35, 2.4) * mult; } else f.t = 0; }
      else if (f.st === 'graze') graze = true;
    }
    if (spd > 0) {
      let nx = f.pos.x + wx * spd * dt, nz = f.pos.y + wy * spd * dt, okm = groundY(nx, nz) > WATER + 0.45;
      if (!okm && f.st === 'flee') { // bloqueado pela água: tenta desviar (+-60 e +-120 graus) em vez de travar
        for (let k = 0; k < 4 && !okm; k++) {
          const ang = (k < 2 ? 1.05 : 2.1) * (k % 2 ? -1 : 1), c = Math.cos(ang), sn = Math.sin(ang), rx = wx * c - wy * sn, ry = wx * sn + wy * c;
          const tx = f.pos.x + rx * spd * dt, tz = f.pos.y + ry * spd * dt;
          if (groundY(tx, tz) > WATER + 0.45) { okm = true; nx = tx; nz = tz; wx = rx; wy = ry; }
        }
      }
      if (okm) { f.pos.x = nx; f.pos.y = nz; } else { spd = 0; if (f.st === 'flee') { f.fleeT = 0; f.st = 'idle'; } else f.t = 0; }
      const kf = 1 - Math.exp(-9 * dt); f.facing.x = lerp(f.facing.x, wx, kf); f.facing.y = lerp(f.facing.y, wy, kf);
    }
    f.speed = spd; f.phase += dt * (spd > 0 ? 4 + spd * 2.2 : 0);
    const gy = groundY(f.pos.x, f.pos.y);
    f.alt = lerp(f.alt, f.bird && f.st === 'flee' ? 2.2 : 0, 1 - Math.exp(-3 * dt));
    root.position.set(f.pos.x, gy + f.alt, f.pos.y);
    root.rotation.y = Math.atan2(f.facing.x, f.facing.y); root.rotation.z = 0;
    const ph = f.phase, sw = Math.sin(ph) * (f.bird ? 0 : 0.75) * (spd > 0 ? 1 : 0), hop = spd > 0 ? Math.abs(Math.sin(ph)) * (f.sp.H < 0.2 ? 0.16 : 0.04) : 0;
    f.inner.position.y = hop - (f.sleeping ? f.sp.s * 0.1 : 0);
    f.inner.scale.set(f.sp.s, f.sp.s * (f.sleeping ? 0.7 : 1) * (1 + f.flash * 0.1), f.sp.s);
    f.body.rotation.x = ease(f.body.rotation.x, graze ? 0.5 + Math.sin(now * 3 + f.phase) * 0.06 : f.sleeping ? 0.2 : 0, 1 - Math.exp(-6 * dt));
    if (f.bird) { const flap = f.alt > 0.4 || spd > 3 ? Math.sin(now * 28) * 0.9 : Math.sin(now * 2 + f.phase) * 0.03; f.pA.rotation.z = flap; f.pB.rotation.z = -flap; if (spd > 0 && f.alt < 0.4) f.inner.position.y += Math.abs(Math.sin(ph)) * 0.04; }
    else { f.pA.rotation.x = sw; f.pB.rotation.x = -sw; }
    f.flash = Math.max(0, f.flash - dt * 3.5);
  }

  // ---------- criaturas com esqueleto (web3d/lib/creature-*.js): usadas perto do herói; as demais e as distantes seguem como malhas low-poly ----------
  // Espécies da lib x dados do jogo: [espécie, escala, tinta opcional]. As IA de fauna/monstros do jogo continuam mandando (posição, rumo, estado); a lib só desenha e anima (external).
  const CR_FAUNA = { FAUNA_RAPOSA_DO_DESERTO: ['raposa', 1], FAUNA_CERVO_DE_LUZ: ['cervo', 1], FAUNA_COELHO_DE_CAMPO: ['coelho', 1], FAUNA_CORVO_DE_CINZA: ['ave', 1], FAUNA_BUFALO_DE_YSMARA: ['javali', 1.5] };
  const CR_MON = { MOB_001: ['lobo', 1.3], MOB_008: ['lobo', 1.1, '#e0b26a'] };
  AL.creatureSpecies.applyData({ fauna: [...data.maps.fauna.values()], monsters: [...data.maps.monsters.values()] });
  const CR_CFG = { verylow: { max: 0, near: 0 }, low: { max: 3, near: 15 }, medium: { max: 6, near: 28 }, high: { max: 10, near: 46 } };
  const crPool = new Map(), crMats = new Set(); let crT = 0, crSeed = 100;
  const crInfo = (e) => (e.fa ? CR_FAUNA[e.id] : CR_MON[e.id]);
  function crAcquire(info, rarity) {
    const sc = Math.round(info[1] * (rarity || 1) * 20) / 20, key = info[0] + '|' + sc + '|' + (info[2] || ''), list = crPool.get(key) || (crPool.set(key, []), crPool.get(key));
    let c = list.pop();
    if (!c) {
      c = AL.creature.createCreature(info[0], (crSeed += 13), { scale: sc }); c.crKey = key; c.tint = info[2] || '#ffffff';
      c.mesh.material.color.set(c.tint); c.mesh.frustumCulled = true; crMats.add(c.mesh.material);
    }
    return c;
  }
  function crRelease(e) {
    const c = e.cr; if (!c) return;
    if (c.object3d.parent) c.object3d.parent.remove(c.object3d);
    c.mesh.material.emissive && c.mesh.material.emissive.setRGB(0, 0, 0); c.mesh.material.color.set(c.tint);
    crPool.get(c.crKey).push(c); e.cr = null; (e.fa ? e.inner : e.M.inner).visible = true;
  }
  const crCand = [];
  function crAssign() { // reavalia quem usa esqueleto: os mais próximos dentro do alcance, até o limite do perfil (histerese de 25%)
    // WebGL1 (celulares antigos): o three não compila SkinnedMesh sem WebGL2 (textureSize no shader) e a cena ficaria vazia; então sem criaturas esqueletadas.
    const webgl2 = !!(renderer && renderer.capabilities && renderer.capabilities.isWebGL2);
    const cfg = webgl2 ? CR_CFG[qState.profile] : CR_CFG.verylow, list = crCand; list.length = 0;
    for (const m of mons) if (CR_MON[m.id]) list.push(m);
    for (const f of faunaList) if (CR_FAUNA[f.id]) list.push(f);
    for (const e of list) e._cd = e.dying ? 1e9 : Math.hypot(e.pos.x - chr.pos.x, e.pos.y - chr.pos.y) - (e.cr ? 2 : 0);
    list.sort((a, b) => a._cd - b._cd);
    let n = 0;
    for (const e of list) {
      const ok = n < cfg.max && e._cd < cfg.near * (e.cr ? 1.25 : 1) && !e.dying && (!e.fa || e.M.root.visible);
      if (ok) { n++; if (!e.cr) { e.cr = crAcquire(crInfo(e), e.fa ? 1 : (RARITY_S[e.def.rarity] || 1)); scene.add(e.cr.object3d); e.cr.object3d.position.set(e.pos.x, groundY(e.pos.x, e.pos.y), e.pos.y); e.crDt = 0; (e.fa ? e.inner : e.M.inner).visible = false; } }
      else if (e.cr && !e.dying) crRelease(e);
    }
  }
  const _lk = { x: 0, y: 0, z: 0 };
  function crState(e) { // estado da IA do jogo -> estado da lib
    if (e.fa) {
      if (e.sleeping) return 'sleep';
      switch (e.st) { case 'flee': return e.bird ? 'fly' : 'run'; case 'chase': return e.speed > 3 ? 'run' : 'walk'; case 'walk': return 'walk'; case 'graze': return 'look'; default: return 'idle'; }
    }
    if (e.speed > 3.2) return 'run'; if (e.speed > 0.2) return 'walk'; return e.atkT > 0 ? 'look' : 'idle';
  }
  function crUpdate(dt) {
    if (paused) return;
    crT -= dt; if (crT <= 0) { crT = 0.2; crAssign(); }
    const cfg = CR_CFG[qState.profile];
    for (const e of crCand) {
      const c = e.cr; if (!c) continue;
      const o = c.object3d, frozen = !e.fa && St.isImmobilized(e.def, now);
      const root = e.M.root, mat = c.mesh.material;
      o.visible = root.visible;
      if (e.dying) { // tomba como a malha antiga
        o.rotation.set(0, Math.atan2(e.facing.x, e.facing.y), Math.min(1, e.deathT / (e.fa ? 0.4 : 0.5)) * (Math.PI / 2)); o.position.y = root.position.y; continue;
      }
      const far = e._cd > cfg.near * 0.5;
      e.crDt += dt;
      if (far && e.crDt < 0.034) continue; // longe: anima a ~30 Hz
      const lunge = !e.fa && e.atkT > 0 ? Math.sin((1 - e.atkT / 0.5) * Math.PI) * 0.5 : 0;
      o.position.x = e.pos.x + e.facing.x * lunge; o.position.z = e.pos.y + e.facing.y * lunge; o.rotation.y = Math.atan2(e.facing.x, e.facing.y);
      let look = null;
      if (!e.fa && e.st === 'chase' && e.speed === 0) { _lk.x = chr.pos.x; _lk.y = groundY(chr.pos.x, chr.pos.y) + 1.2; _lk.z = chr.pos.y; look = _lk; }
      c.update(e.crDt, { external: true, state: frozen ? 'idle' : crState(e), groundHeightFn: groundY, lookAt: look }); e.crDt = 0;
      const fl = e.flash || 0;
      if (mat.emissive) mat.emissive.setRGB(fl * 0.55, fl * 0.08, fl * 0.05);
      if (!e.fa) mat.color.set(frozen ? '#9fd3ff' : c.tint);
    }
  }

  // ---------- NPCs (data/npcs.json): modelo humanoide, rotina por hora do jogo, balão e diálogo ----------
  const FCOL = { FACTION_MERCHANTS: '#b8862e', FACTION_FORGE: '#a8442c', FACTION_ASSASSINS: '#3b3550', FACTION_GOLDEN_VEIL: '#d9b84a', FACTION_LIBRARY: '#4a6aa8', FACTION_ASH_ORDER: '#6b6762', FACTION_DAWN_CULT: '#e8d9b0', FACTION_VHAELOR_CLAN: '#7a1f2a' };
  const HAT = new Set(['comerciante', 'estalajadeiro', 'pescador', 'cacador', 'caravaneiro', 'mineiro', 'barqueiro', 'domador']), HOOD = new Set(['curandeiro', 'alquimista', 'estudioso', 'informante', 'contrabandista', 'sacerdote', 'eremita', 'mergulhador']);
  const npcGeo = {}, npcMat = lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  function npcGeoFor(n) {
    const key = (n.faction_id || '-') + '|' + n.role; if (npcGeo[key]) return npcGeo[key];
    const tun = FCOL[n.faction_id] || '#7a6a52', hs = strHash(n.id), hair = ['#2b2018', '#5a3a22', '#c9a35a', '#8a8a8a'][hs % 4], skin = ['#e0b48c', '#c68c5c', '#a86f48', '#f0cfaa'][(hs >> 3) % 4];
    const P = [[U.box, '#3a3028', [-0.11, 0.4, 0], [0.18, 0.8, 0.2]], [U.box, '#3a3028', [0.11, 0.4, 0], [0.18, 0.8, 0.2]], [U.box, tun, [0, 1.12, 0], [0.5, 0.66, 0.3]], [U.box, '#5a4636', [0, 0.82, 0], [0.52, 0.08, 0.32]],
      [U.box, tun, [-0.33, 1.1, 0], [0.14, 0.58, 0.16]], [U.box, tun, [0.33, 1.1, 0], [0.14, 0.58, 0.16]], [U.ico0, skin, [-0.33, 0.78, 0], [0.13, 0.13, 0.13]], [U.ico0, skin, [0.33, 0.78, 0], [0.13, 0.13, 0.13]],
      [U.ico, skin, [0, 1.62, 0], [0.34, 0.36, 0.34]], [U.ico, hair, [0, 1.7, -0.04], [0.37, 0.3, 0.36]], [U.box, '#15110f', [-0.07, 1.64, 0.16], [0.05, 0.05, 0.03]], [U.box, '#15110f', [0.07, 1.64, 0.16], [0.05, 0.05, 0.03]]];
    if (n.role === 'guarda') P.push([U.ico, '#8e8f97', [0, 1.74, 0], [0.4, 0.3, 0.4]], [U.cyl, '#4a3626', [0.5, 1.0, 0.1], [0.05, 2.1, 0.05]], [U.cone4, '#c9c9d0', [0.5, 2.15, 0.1], [0.1, 0.25, 0.1]]);
    else if (HAT.has(n.role)) P.push([U.cyl8, '#6b5039', [0, 1.84, 0], [0.62, 0.06, 0.62]], [U.cyl8, '#7a5d42', [0, 1.92, 0], [0.34, 0.2, 0.34]]);
    else if (HOOD.has(n.role)) P.push([U.cone, tun, [0, 1.92, -0.04], [0.5, 0.5, 0.5]], [U.ico, tun, [0, 1.6, -0.14], [0.46, 0.42, 0.28]]);
    else P.push([U.cyl, '#4a3626', [0.5, 0.95, 0.1], [0.05, 1.9, 0.05]]); // pastor, ferreiro: cajado/ferramenta
    if (n.role === 'ferreiro') P.push([U.box, '#2a2220', [0, 0.95, 0.17], [0.4, 0.5, 0.04]]);
    return (npcGeo[key] = bake(P));
  }
  const npcs = []; // entidades ativas (só as perto do herói)
  const npcDefs = [...data.maps.npcs.values()];
  function npcSpot(n, st, out) {
    const a = hash2(strHash(n.id), 1, SEED) * 6.283, b = hash2(strHash(n.id), 2, SEED), k = st.def.kind;
    if (k === 'vilarejo') { const r = 3 + b * 3.5; out.x = st.x + Math.cos(a) * r; out.z = st.z + Math.sin(a) * r; }
    else if (k === 'acampamento' || k === 'fogueira') { const r = k === 'fogueira' ? 1.9 : 2.7; out.x = st.x + Math.cos(a) * r; out.z = st.z + Math.sin(a) * r; }
    else if (k === 'ponte') { out.x = st.x + (b - 0.5) * st.vx * 0.6; out.z = st.z; }
    else { const fr = k === 'tumba' ? st.vd / 2 + 1.8 : Math.min(st.R * 0.45 + 2, 7); out.x = st.x + (hash2(strHash(n.id), 3, SEED) - 0.5) * Math.min(st.vx * 0.5, 6); out.z = st.z + fr + b * 1.2; }
    return out;
  }
  const _spot = { x: 0, z: 0 };
  let curSlot = 'manha';
  function npcTarget(n) { const r = n.routine[curSlot] || n.routine.manha || {}; const st = STRUCT_BY_ID.get(r.structure_id) || STRUCT_BY_ID.get(n.home_structure_id); return st ? { st, spot: npcSpot(n, st, { x: 0, z: 0 }), activity: r.activity || '' } : null; }
  let npcCheckT = 0;
  function refreshNpcs() { // a cada 0,5 s: cria NPCs perto do herói e remove os distantes
    curSlot = routineSlot(env.hour, env.weather);
    for (const n of npcDefs) {
      const tg = npcTarget(n); let e = null;
      for (const x of npcs) if (x.def === n) { e = x; break; }
      if (!tg) { if (e) removeNpc(e); continue; }
      const dh = Math.hypot(tg.spot.x - chr.pos.x, tg.spot.z - chr.pos.y);
      if (!e) {
        if (dh > 72) continue;
        const root = new THREE.Group(), m = new THREE.Mesh(npcGeoFor(n), npcMat); root.add(m); root.scale.setScalar(0.92 + hash2(strHash(n.id), 5, SEED) * 0.16);
        e = { def: n, root, mesh: m, pos: { x: tg.spot.x, y: tg.spot.z }, spot: { x: tg.spot.x, z: tg.spot.z }, activity: tg.activity, yaw: 0, ph: Math.random() * 6, moving: false, uid: 0 };
        root.position.set(tg.spot.x, groundY(tg.spot.x, tg.spot.z), tg.spot.z); scene.add(root); npcs.push(e);
      } else {
        const dc = Math.hypot(e.pos.x - chr.pos.x, e.pos.y - chr.pos.y);
        if (dh > 100 && dc > 100) { removeNpc(e); continue; }
        if (Math.abs(e.spot.x - tg.spot.x) + Math.abs(e.spot.z - tg.spot.z) > 0.05 && dc > 45 && dh > 45) { e.pos.x = tg.spot.x; e.pos.y = tg.spot.z; } // longe da vista: muda de lugar na hora
        e.spot.x = tg.spot.x; e.spot.z = tg.spot.z; e.activity = tg.activity;
      }
    }
  }
  function removeNpc(e) { scene.remove(e.root); const i = npcs.indexOf(e); if (i >= 0) npcs.splice(i, 1); if (panel === 'npc' && npcCur === e) closePanel(); }
  function updateNpcs(dt) {
    npcCheckT -= dt; if (npcCheckT <= 0) { npcCheckT = 0.5; refreshNpcs(); }
    for (let i = 0; i < npcs.length; i++) {
      const e = npcs[i], ex = e.spot.x - e.pos.x, ez = e.spot.z - e.pos.y, ed = Math.hypot(ex, ez), dx = chr.pos.x - e.pos.x, dz = chr.pos.y - e.pos.y, dh = Math.hypot(dx, dz);
      let tyaw = e.yaw;
      if (ed > 0.35) { const sp = 2.1; e.pos.x += ex / ed * sp * dt; e.pos.y += ez / ed * sp * dt; e.ph += dt * 9; e.moving = true; tyaw = Math.atan2(ex, ez); }
      else { e.moving = false; if (dh < 7) tyaw = Math.atan2(dx, dz); }
      let dd = tyaw - e.yaw; while (dd > Math.PI) dd -= 6.2832; while (dd < -Math.PI) dd += 6.2832; e.yaw += dd * (1 - Math.exp(-7 * dt));
      e.root.position.set(e.pos.x, groundY(e.pos.x, e.pos.y) + (e.moving ? Math.abs(Math.sin(e.ph)) * 0.06 : Math.sin(now * 1.8 + e.ph) * 0.01), e.pos.y);
      e.root.rotation.y = e.yaw; e.root.rotation.z = e.moving ? Math.sin(e.ph) * 0.05 : 0; e.root.visible = dh < 90;
    }
  }

  // ---------- interação (E / botão): NPC mais perto, senão drop mais perto ----------
  let itx = null, promptTxt = '';
  const _it = { kind: '', npc: null, drop: null };
  function updateInteract() {
    let best = null, bd = 1e9, kind = '';
    for (let i = 0; i < npcs.length; i++) { const e = npcs[i], d = Math.hypot(e.pos.x - chr.pos.x, e.pos.y - chr.pos.y); if (d < 3.4 && d < bd) { bd = d; best = e; kind = 'npc'; } }
    if (!best) for (let i = 0; i < drops.length; i++) { const e = drops[i], d = Math.hypot(e.x - chr.pos.x, e.z - chr.pos.y); if (d < 2.4 && d < bd) { bd = d; best = e; kind = 'drop'; } }
    itx = best ? (_it.kind = kind, _it.npc = kind === 'npc' ? best : null, _it.drop = kind === 'drop' ? best : null, _it) : null;
    const txt = !itx || paused ? '' : itx.kind === 'npc' ? `Falar com ${itx.npc.def.name}` : `Coletar ${itemName(itx.drop.id)}${itx.drop.qty > 1 ? ' x' + itx.drop.qty : ''}`;
    if (txt !== promptTxt) { promptTxt = txt; const pb = $('prompt'); pb.hidden = !txt; if (txt) pb.innerHTML = '<kbd>E</kbd>' + esc(txt); }
    const tag = $('npcTag'), nn = itx && itx.kind === 'npc' && !paused ? itx.npc : null;
    if (nn) {
      _pv.set(nn.pos.x, groundY(nn.pos.x, nn.pos.y) + 2.25, nn.pos.y).project(camera);
      if (_pv.z < 1) { if (tag.hidden) { tag.hidden = false; tag.innerHTML = `<b>${esc(nn.def.name)}</b> &middot; E: falar`; tag.dataset.n = nn.def.id; } else if (tag.dataset.n !== nn.def.id) { tag.innerHTML = `<b>${esc(nn.def.name)}</b> &middot; E: falar`; tag.dataset.n = nn.def.id; } tag.style.transform = `translate3d(${((_pv.x * 0.5 + 0.5) * W.innerWidth).toFixed(0)}px,${((-_pv.y * 0.5 + 0.5) * W.innerHeight).toFixed(0)}px,0) translate(-50%,-100%)`; } else tag.hidden = true;
    } else tag.hidden = true;
  }
  function doInteract() {
    if (dead || paused) return;
    if (!itx) { toastBad('Nada para interagir aqui.'); return; }
    if (itx.kind === 'npc') openNpc(itx.npc); else pickDrop(itx.drop);
  }

  // ---------- painéis (inventário, personagem, missões, NPC, mapa): pausam o jogo e voltam o foco ao fechar ----------
  // Painéis abertos pelo menu de pausa (Mapa, Inventário, Personagem, Grimório, Missões) voltam para o menu ao fechar (Esc ou Fechar).
  let panel = null, panelFromMenu = false, invCat = 'armas', npcCur = null, npcMode = 'talk', npcLine = '';
  const PANELS = { inv: 'invPanel', char: 'charPanel', quest: 'questPanel', npc: 'npcPanel', map: 'mapPanel', spell: 'spellPanel' };
  const titleOpen = () => !$('title').hidden, confirmOpen = () => !$('confirm').hidden;
  const syncPaused = () => { paused = menuOpen() || panel !== null || titleOpen(); };
  function openPanel(name, fromMenu) {
    if (dead || menuOpen() || titleOpen()) return;
    if (panel) closePanel(true);
    panel = name; panelFromMenu = !!fromMenu; $(PANELS[name]).hidden = false; syncPaused(); renderPanel(); hideTip();
    if (name === 'spell') { grimSel = grimSel && data.maps.spells.has(grimSel) ? grimSel : (loadout.find(Boolean) || unlocked[0] || null); }
    const first = name === 'inv' ? $('invTabs').querySelector('[aria-selected=true]') : $(PANELS[name]).querySelector('[data-close]'); if (first) first.focus();
  }
  function closePanel(keep) {
    if (!panel) return;
    hideTip(); $(PANELS[panel]).hidden = true; panel = null; npcCur = null; cfmDiscard = false;
    if (keep) return;
    if (panelFromMenu) { panelFromMenu = false; setMenu(true); } else { syncPaused(); canvas.focus({ preventScroll: true }); }
  }
  const togglePanel = (name) => (panel === name ? closePanel() : openPanel(name));
  function renderPanel() { if (panel === 'inv') { newItems.clear(); renderInv(); } else if (panel === 'char') renderChar(); else if (panel === 'quest') renderQuests(); else if (panel === 'npc') renderNpc(); else if (panel === 'map') openMapView(); else if (panel === 'spell') renderGrim(); }
  function setTabs(root, cur) { for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === cur)); }
  const ATTR = { strength: ['Força', '+1 ataque'], vitality: ['Vitalidade', '+10 vida'], resistance: ['Resistência', '+0,5 defesa'], agility: ['Agilidade', '+0,1 velocidade'], dexterity: ['Destreza', 'sem efeito ainda'], intelligence: ['Inteligência', '+1 magia'], wisdom: ['Sabedoria', '+5 mana'], perception: ['Percepção', 'sem efeito ainda'], spirit: ['Espírito', 'sem efeito ainda'], luck: ['Sorte', 'sem efeito ainda'] };

  // Ícones (traço, 24x24): um por categoria e por subtipo de arma/armadura.
  const ICONS = {
    sword: '<path d="M20 4l-9.5 9.5M20 4h-5.5M20 4v5.5M7 14.5l2.5 2.5M5.5 18.5L4 20M10.5 13.5l-3 3"/>', dagger: '<path d="M19 4l1.2 1.2-8.7 9.3-2-2zM9.5 12.5l-2.3 2.3 2.3 2.3 2.3-2.3M7.5 17L4 20.5"/>',
    bow: '<path d="M5 4Q20 4 20 19M5 4l15 15M4 20L16 8M16 8h-4M16 8v4"/>', staff: '<circle cx="17.5" cy="6.5" r="3"/><path d="M15.3 8.7L4 20M17.5 3v7M14 6.5h7"/>',
    hammer: '<path d="M4 4h11v7H4zM9.5 11v10M15 6.5h4l1.5 2-1.5 2h-4"/>', spear: '<path d="M20 4l-5 1.5 3.5 3.5zM17 8L4 21M12 9l3 3"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M10 8h5"/>', armor: '<path d="M8 3L4 6v5l3 1v9h10v-9l3-1V6l-4-3-2 2h-4zM9 14h6"/>',
    helm: '<path d="M5 13a7 7 0 0 1 14 0v6h-4v-4H9v4H5zM12 6v6"/>', boots: '<path d="M8 3h6v8l5 3v5H6v-5l2-2zM6 17h13"/>', cloak: '<path d="M8 4h8l3 14-7 3-7-3zM12 4v17M8 4c0 3 8 3 8 0"/>',
    shield: '<path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6zM12 7v10"/>', ring: '<circle cx="12" cy="15.5" r="5.5"/><path d="M9 8l1.5-3h3L15 8l-3 2z"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8"/>', meat: '<path d="M14 4a6 6 0 0 1 6 6c0 4-4 6-6 6l-3 3-3-3 3-3c0-2 2-9 3-9zM8 17l-4 4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    leaf: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l9-9"/>', gem: '<path d="M6 4h12l4 6-10 11L2 10zM2 10h20M9 4l3 6 3-6M12 10v11"/>',
    fang: '<path d="M6 4c0 8 3 14 6 17 3-3 6-9 6-17-4 2-8 2-12 0z"/>', scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2zM6 4a2 2 0 0 0 0 4h2M10 10h6M10 14h6"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
    // rodada 16: forma de cada parte de criatura, erva e minério (src/inventoryUi.js dropKind)
    horn: '<path d="M6 20c0-8 4-14 13-16-3 3-5 7-5 12M6 20h8"/>', heart: '<path d="M12 20S4 14.5 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5.5-8 11-8 11z"/>',
    eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', hide: '<path d="M6 4l3 2h6l3-2 1 5-2 3 2 4-3 4H8l-3-4 2-4-2-3z"/>',
    scale: '<path d="M12 3c5 2 7 7 7 11a7 7 0 0 1-14 0c0-4 2-9 7-11zM12 8v10M8 13h8"/>', feather: '<path d="M20 4C10 5 5 11 5 19L4 20M20 4c-2 7-7 12-15 15M9 15h5M11 11h5"/>',
    tail: '<path d="M4 18c4 0 6-3 6-6s2-6 6-6c2 0 4 1 4 3-2 0-4 1-4 3 0 5-6 8-12 6z"/>', essence: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/><circle cx="12" cy="14" r="2"/>',
    horseshoe: '<path d="M7 20v-9a5 5 0 0 1 10 0v9M4 20h6M14 20h6"/>', rune: '<path d="M6 3h12v18H6zM12 7v10M9 9l6 6M15 9l-6 6"/>',
    pearl: '<circle cx="12" cy="13" r="7"/><circle cx="9.5" cy="10.5" r="1.5"/>', mushroom: '<path d="M3 12a9 7 0 0 1 18 0zM10 12v7a2 2 0 0 0 4 0v-7"/>',
    wood: '<path d="M4 15L15 4l5 5L9 20zM15 4a3.5 3.5 0 0 0 5 5"/>', ore: '<path d="M4 15l3-8 7-3 6 5-1 9-9 2zM7 7l5 5 7-3M12 12l-2 8"/>', cube: '<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10"/>',
  };
  const svgIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.cube}</svg>`;
  const S = () => ({ inv, equipment });
  const charOf = () => ({ level: prog.level, attributes: prog.attributes, stats: hero.stats, equipment });
  const num1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const fmtDelta = (r) => { const sgn = r.delta > 0 ? '+' : '\u2212', a = Math.abs(r.delta); return sgn + (r.pct ? Math.round(a * 100) + '%' : num1(a)); };
  const sheetMode = () => !!(W.matchMedia && W.matchMedia('(max-width:760px),(max-height:560px) and (pointer:coarse)').matches);
  let sel = null, invQty = 1, cfmDiscard = false;

  // Inventário: 11 abas por categoria (regra em src/inventoryUi.js), grade, tooltip, detalhes e ações.
  function buildInvTabs() {
    $('invTabs').innerHTML = Ui.CATEGORIES.map((c) => `<button class="itab" type="button" role="tab" data-cat="${c.id}" aria-selected="false" tabindex="-1" id="itab-${c.id}">${svgIcon(c.icon)}<span class="tl">${esc(c.name)}</span><span class="ts">${esc(c.short || c.name)}</span><span class="n" aria-hidden="true">0</span></button>`).join('');
  }
  const cellKey = (e) => (e.kind === 'eq' ? 'eq:' + e.slot : 'bag:' + e.index);
  function selEntry() {
    if (!sel) return null;
    return Ui.entriesFor(S(), data, invCat).find((e) => (sel.kind === 'eq' ? e.kind === 'eq' && e.slot === sel.slot : e.kind === 'bag' && e.index === sel.index && e.itemId === sel.itemId)) || null;
  }
  function selectItem(id, prefer) { // seleciona a pilha/equipado de `id` na aba atual (depois de uma ação)
    const list = Ui.entriesFor(S(), data, invCat).filter((e) => e.itemId === id), e = (prefer && list.find((x) => x.kind === prefer)) || list[0];
    sel = e ? (e.kind === 'eq' ? { kind: 'eq', slot: e.slot, itemId: id } : { kind: 'bag', index: e.index, itemId: id }) : null;
  }
  function renderInv() {
    const cats = Ui.categoryCounts(S(), data), isM = invCat === 'magias';
    for (const b of $('invTabs').children) { const c = b.dataset.cat, on = c === invCat; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.querySelector('.n').textContent = c === 'magias' ? unlocked.length : cats[c]; }
    $('invTitle').textContent = isM ? 'Grimório' : 'Inventário';
    $('invStat').innerHTML = `<span>Moedas <b>${esc(money(wallet.copper))}</b></span><span>Peso <b>${num1(Inv.getTotalWeight(inv, data))} / ${inv.maxWeight}</b></span><span>Espaços <b>${inv.slots.length} / ${inv.maxSlots}</b></span>`;
    $('invMain').classList.toggle('nodet', isM); $('invTool').hidden = isM; $('invGrid').hidden = isM; $('invSpells').hidden = !isM;
    if (isM) { renderSpells(); return; }
    if (!selEntry()) { sel = null; const l = Ui.entriesFor(S(), data, invCat); if (l.length && !sheetMode()) { const e = l[0]; sel = e.kind === 'eq' ? { kind: 'eq', slot: e.slot, itemId: e.itemId } : { kind: 'bag', index: e.index, itemId: e.itemId }; } }
    renderGrid(); renderDet();
  }
  function renderGrid() {
    const list = Ui.entriesFor(S(), data, invCat), cur = selEntry(), cn = (Ui.CATEGORIES.find((c) => c.id === invCat) || {}).name || '';
    $('invGrid').innerHTML = list.length ? list.map((e) => {
      const d = e.def || {}, nm = itemName(e.itemId), w = Ui.weightOfDef(d), on = cur && cellKey(cur) === cellKey(e);
      return `<button type="button" class="cell rc-${rk(d.rarity)}${on ? ' sel' : ''}" role="option" aria-selected="${on ? 'true' : 'false'}" data-cell="${cellKey(e)}" aria-label="${esc(nm)}, quantidade ${e.qty}, ${esc(d.rarity || 'comum')}${e.kind === 'eq' ? ', equipado' : ''}">${e.kind === 'eq' ? '<span class="seal" title="Equipado">E</span>' : ''}<span class="ico">${svgIcon(Ui.iconOf(d))}</span><span class="nm">${esc(nm)}</span><span class="mt"><span class="q">x${e.qty}</span><span class="w" title="Peso total da pilha">peso ${num1(w.value * e.qty)}</span></span></button>`;
    }).join('') : `<div class="empty">Nenhum item em &ldquo;${esc(cn)}&rdquo;.<br><span class="sm">Derrote criaturas e colete o que deixam no chão (tecla E).</span></div>`;
  }
  function renderDet() {
    const det = $('invDet'), e = selEntry();
    det.classList.toggle('open', !!e && sheetMode());
    if (!e) { det.innerHTML = '<div class="none">Selecione um item para ver os detalhes.</div>'; return; }
    const d = e.def || {}, id = e.itemId, eq = e.kind === 'eq', wt = Ui.weightOfDef(d), c = charOf(), reqs = Ui.requirementsOf(data, c, d), canEq = Ui.isEquippable(d), usable = Ui.usableFx(d.effect);
    const cat = Ui.categoryOf(d), stackable = Ui.maxStackOfDef(d) > 1, stacks = inv.slots.filter((s) => s.itemId === id).length;
    if (invQty > e.qty) invQty = e.qty; if (invQty < 1) invQty = 1;
    let h = '<button class="btn shclose" type="button" data-sheet-close aria-label="Fechar detalhes"><svg viewBox="0 0 24 24" style="width:22px;height:22px;margin:0" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
    h += `<div class="dhead rc-${rk(d.rarity)}"><div class="big">${svgIcon(Ui.iconOf(d))}</div><div><h3>${esc(itemName(id))}</h3><div class="chips"><span class="pill">${esc(d.rarity || 'comum')}</span><span class="pill" style="--rc:var(--osso-2)">${esc((Ui.CATEGORIES.find((x) => x.id === cat) || {}).name || '')}</span>${eq ? '<span class="pill eqp">Equipado</span>' : ''}</div></div></div>`;
    h += `<dl class="dgrid"><dt>Quantidade</dt><dd>${e.qty}</dd><dt>Peso</dt><dd>${num1(wt.value)}${e.qty > 1 ? ' (total ' + num1(wt.value * e.qty) + ')' : ''}${wt.provisional ? ' <span class="sm">(padrão provisório)</span>' : ''}</dd><dt>Estado</dt><dd>${eq ? 'Equipado em ' + esc(Ui.slotName(e.slot)) : 'Na bolsa'}${d.quality ? ' &middot; qualidade ' + esc(d.quality) : ''}${d.durability ? ' &middot; durabilidade ' + esc(d.durability) : ''}</dd>${canEq ? `<dt>Espaço</dt><dd>${esc(Ui.slotName(d.slot))}</dd>` : ''}${d.value_copper ? `<dt>Valor</dt><dd>${esc(money(d.value_copper))}</dd>` : ''}</dl>`;
    if (d.description) h += `<p class="ddesc">${esc(d.description)}</p>`;
    const lines = Ui.statLines(d, ename); if (lines.length) h += '<div class="dsec">Efeitos e atributos</div><ul class="dlist">' + lines.map((l) => `<li>${esc(l)}</li>`).join('') + '</ul>';
    if (reqs.length) h += '<div class="dsec">Requisitos</div><ul class="dlist">' + reqs.map((r) => `<li class="${r.ok ? 'ok' : 'no'}">${r.ok ? '\u2713' : '\u2717'} ${esc(r.text)}</li>`).join('') + '</ul>';
    if (canEq && !eq) {
      const cmp = Ui.compareEquip(data, c, id, ename);
      if (cmp) {
        h += `<div class="dsec">Comparar com ${cmp.current ? esc(itemName(cmp.current)) : 'espaço vazio'}</div>`;
        h += cmp.rows.length ? '<table class="cmp"><tbody>' + cmp.rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="eq0">${r.pct ? Math.round(r.cur * 100) + '%' : num1(r.cur)} &rarr; ${r.pct ? Math.round(r.next * 100) + '%' : num1(r.next)}</td><td class="${r.delta > 0 ? 'up' : 'down'}">${fmtDelta(r)}</td></tr>`).join('') + '</tbody></table>' : '<p class="sm">Sem diferença nos atributos.</p>';
      }
    }
    if (!eq && e.qty > 1) h += `<div class="qty"><span>Quantidade:</span><button class="btn" type="button" data-qty="-1" aria-label="Menos">&minus;</button><output aria-live="polite">${invQty}</output><button class="btn" type="button" data-qty="1" aria-label="Mais">+</button><button class="btn sm" type="button" data-qty="max">Máx</button></div>`;
    if (cfmDiscard && !eq) {
      h += `<div class="cfm" role="alertdialog">Descartar <b>${invQty}x ${esc(itemName(id))}</b>? Os itens somem e não podem ser recuperados.<div class="row"><button class="btn danger" type="button" data-act="discard-ok">Confirmar descarte</button><button class="btn" type="button" data-act="discard-no">Cancelar</button></div></div>`;
    } else {
      h += '<div class="dact">';
      if (canEq && !eq) h += '<button class="btn main" type="button" data-act="equip">Equipar</button>';
      if (eq) h += '<button class="btn main" type="button" data-act="unequip">Desequipar</button>';
      if (usable && !eq) h += '<button class="btn main" type="button" data-act="use">Usar</button>';
      if (!eq && stackable && e.qty > 1) h += '<button class="btn" type="button" data-act="split">Separar</button>';
      if (!eq && stackable && stacks > 1) h += '<button class="btn" type="button" data-act="merge">Combinar</button>';
      if (!eq) h += `<button class="btn danger" type="button" data-act="discard"${cat === 'missao' ? ' disabled title="Itens de missão não podem ser descartados"' : ''}>Descartar</button>`;
      h += '</div>';
    }
    det.innerHTML = h;
  }
  function renderSpells() { // aba "Magias" do inventário: só aponta para o Grimório (tela própria, tecla G); não duplica a lógica
    let h = `<div class="spl-ptr"><p>As magias, os atalhos 1-9 e os requisitos de desbloqueio ficam no <b>Grimório</b>. Magias destravadas: <b>${unlocked.length}</b> de ${spellList.length}.</p><button class="btn main" type="button" data-open-grimorio>Abrir o Grimório <kbd>G</kbd></button></div>`;
    h += '<details><summary>Construções mágicas</summary><p class="sm">Conjurar estruturas com magia (data/structures.json) ainda não é executado pelo motor.</p><div class="list">' + [...data.maps.magic.values()].map((m) => `<div class="it locked"><div class="tx"><b>${esc(m.name)}</b><span>${esc(m.type)} &middot; ${esc(ename(m.school))} grau ${m.min_grade} &middot; ${m.mana_cost} mana &middot; ${esc(m.note || '')}</span></div><span class="soon">Em breve</span></div>`).join('') + '</div></details>';
    $('invSpells').innerHTML = h;
  }
  function setCat(c) { invCat = c; sel = null; cfmDiscard = false; invQty = 1; hideTip(); renderInv(); }
  function stepTab(d) { const ids = Ui.CATEGORIES.map((c) => c.id), i = (ids.indexOf(invCat) + d + ids.length) % ids.length; setCat(ids[i]); const b = $('itab-' + ids[i]); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  function moveSel(dx, dy) {
    const cells = [...$('invGrid').querySelectorAll('.cell')]; if (!cells.length) return;
    const cur = cells.findIndex((b) => b.classList.contains('sel')), cols = Math.max(1, cells.filter((b) => b.offsetTop === cells[0].offsetTop).length);
    const i = Math.max(0, Math.min(cells.length - 1, (cur < 0 ? 0 : cur) + dx + dy * cols)); selectCell(cells[i].dataset.cell, true);
  }
  function selectCell(k, focus) {
    const [kind, v] = k.split(':'), e = Ui.entriesFor(S(), data, invCat).find((x) => cellKey(x) === k); if (!e) return;
    sel = kind === 'eq' ? { kind, slot: v, itemId: e.itemId } : { kind, index: Number(v), itemId: e.itemId }; cfmDiscard = false; invQty = 1; renderGrid(); renderDet();
    if (focus) { const b = $('invGrid').querySelector('.sel'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); } }
  }
  function unmetText(id) { const u = Ui.requirementsOf(data, charOf(), itemDef(id)).filter((r) => !r.ok).map((r) => r.text); return u.length ? ' Requer: ' + u.join(', ') + '.' : ''; }
  function invAct(a) {
    const e = selEntry(); if (!e) return;
    const id = e.itemId, nm = itemName(id);
    if (a === 'equip') {
      const r = Ui.equipItem(S(), data, charOf(), id);
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}${/insuficiente|reputacao/.test(r.reason) ? unmetText(id) : ''}`); return; }
      toast(`Equipado: ${nm}` + (r.replaced ? ` (trocou ${itemName(r.replaced)})` : '')); selectItem(id, 'eq');
    } else if (a === 'unequip') {
      const r = Ui.unequipSlot(S(), data, e.slot);
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}`); return; }
      toast(`Desequipado: ${nm}`); selectItem(id, 'bag');
    } else if (a === 'use') {
      const v = { hp: hero.hp, maxHp: hero.stats.hp, mana: hero.mana, maxMana: hero.stats.mana, stamina: stam.cur, maxStamina: stam.max };
      const r = Ui.useItem(S(), data, id, v, e.index);
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}`); return; }
      hero.hp = v.hp; hero.mana = v.mana; stam.cur = v.stamina; if (r.regen) { hbuff.rate = r.regen.rate; hbuff.left = r.regen.left; }
      const parts = []; if (r.applied.hp) parts.push(`+${Math.round(r.applied.hp)} vida`); if (r.applied.mana) parts.push(`+${Math.round(r.applied.mana)} mana`); if (r.applied.stamina) parts.push(`+${Math.round(r.applied.stamina)} estamina`); if (r.regen) parts.push(`regeneração ${r.regen.rate}/s`);
      toast(`${nm}: ${parts.join(', ')}`); selectItem(id, 'bag');
    } else if (a === 'split') {
      const r = Ui.splitStack(S(), data, e.index, Math.min(invQty, e.qty - 1));
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}`); return; }
      toast(`Pilha separada: ${nm}`); invQty = 1; sel = { kind: 'bag', index: r.index, itemId: id };
    } else if (a === 'merge') {
      const r = Ui.mergeStacks(S(), data, id);
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}`); return; }
      toast(`Pilhas combinadas: ${nm}`); selectItem(id, 'bag');
    } else if (a === 'discard') { cfmDiscard = true; renderDet(); const b = $('invDet').querySelector('[data-act="discard-no"]'); if (b) b.focus(); return; }
    else if (a === 'discard-no') { cfmDiscard = false; renderDet(); return; }
    else if (a === 'discard-ok') {
      const q = Math.min(invQty, e.qty), r = Ui.discardSlot(S(), data, e.index, q); cfmDiscard = false;
      if (!r.ok) { toastBad(`${nm}: ${Ui.reasonText(r.reason, data)}`); renderDet(); return; }
      toast(`Descartado: ${q}x ${nm}`); invQty = 1; selectItem(id, 'bag');
    }
    cfmDiscard = false; renderInv();
    if (sel === null) { const b = $('invTabs').querySelector('[aria-selected=true]'); if (b) b.focus(); } else { const b = $('invGrid').querySelector('.sel'); if (b) b.focus({ preventScroll: true }); }
  }
  // tooltip ao passar o mouse (só com ponteiro fino)
  const tipEl = $('itip');
  function hideTip() { tipEl.hidden = true; }
  function showTip(cell, ev) {
    const k = cell.dataset.cell, e = Ui.entriesFor(S(), data, invCat).find((x) => cellKey(x) === k); if (!e) return;
    const d = e.def || {}, lines = Ui.statLines(d, ename).slice(0, 4);
    tipEl.style.setProperty('--rc', RCOL[rk(d.rarity)] || RCOL.comum);
    tipEl.innerHTML = `<b>${esc(itemName(e.itemId))}</b><i>${esc(d.rarity || 'comum')} &middot; ${esc((Ui.CATEGORIES.find((x) => x.id === Ui.categoryOf(d)) || {}).name || '')}${e.kind === 'eq' ? ' &middot; equipado' : ''}</i>${lines.map((l) => esc(l)).join('<br>')}${lines.length ? '<br>' : ''}${esc((d.description || '').slice(0, 110))}`;
    tipEl.hidden = false; const r = tipEl.getBoundingClientRect(); tipEl.style.left = Math.max(6, Math.min(W.innerWidth - r.width - 6, ev.clientX + 16)) + 'px'; tipEl.style.top = Math.max(6, Math.min(W.innerHeight - r.height - 6, ev.clientY + 16)) + 'px';
  }
  const hoverOk = () => !!(W.matchMedia && W.matchMedia('(hover:hover) and (pointer:fine)').matches);
  $('invGrid').addEventListener('mousemove', (ev) => { const c = ev.target.closest('.cell'); if (!c || !hoverOk()) { hideTip(); return; } showTip(c, ev); });
  $('invGrid').addEventListener('mouseleave', hideTip); $('invGrid').addEventListener('scroll', hideTip);
  $('invGrid').addEventListener('focusin', (ev) => { if (ev.target.closest('.cell') && hoverOk()) { const r = ev.target.getBoundingClientRect(); showTip(ev.target, { clientX: r.right - 20, clientY: r.top + 10 }); } });
  $('invGrid').addEventListener('focusout', hideTip);
  $('invPanel').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.cat) setCat(t.dataset.cat);
    else if (t.dataset.cell) { if (sheetMode() && sel && cellKey(selEntry() || { kind: '', slot: '', index: '' }) === t.dataset.cell && $('invDet').classList.contains('open')) { sel = null; renderInv(); } else selectCell(t.dataset.cell); }
    else if (t.dataset.act) invAct(t.dataset.act);
    else if (t.dataset.goto) openPanel(t.dataset.goto, panelFromMenu);
    else if (t.hasAttribute('data-open-grimorio')) openPanel('spell', panelFromMenu);
    else if (t.dataset.sort) { Ui.sortInventory(S(), data, t.dataset.sort); if (sel) selectItem(sel.itemId, sel.kind); toast('Organizado por ' + ({ name: 'nome', rarity: 'raridade', qty: 'quantidade' }[t.dataset.sort])); renderInv(); }
    else if (t.hasAttribute('data-merge-all')) { const r = Ui.mergeAll(S(), data); if (r.ok) { toast('Pilhas combinadas'); if (sel) selectItem(sel.itemId, sel.kind); } else toastBad(Ui.reasonText(r.reason, data)); renderInv(); }
    else if (t.hasAttribute('data-sheet-close')) { sel = null; renderInv(); }
    else if (t.dataset.qty) { const e = selEntry(); if (e) { invQty = t.dataset.qty === 'max' ? e.qty : Math.max(1, Math.min(e.qty, invQty + Number(t.dataset.qty))); renderDet(); const b = $('invDet').querySelector(`[data-qty="${t.dataset.qty}"]`); if (b) b.focus(); } }
  });
  // teclado do inventário: setas/Tab trocam de aba (Q/E ficam para o jogo), cima/baixo escolhem o item
  $('invPanel').addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab') { e.preventDefault(); e.stopPropagation(); stepTab(k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey) ? -1 : 1); }
    else if ((k === 'ArrowUp' || k === 'ArrowDown') && invCat !== 'magias') { e.preventDefault(); e.stopPropagation(); moveSel(0, k === 'ArrowUp' ? -1 : 1); }
  });

  // Personagem: atributos, pontos, equipamento por slot e totais (modelo 3D: placeholder identificado no HTML).
  function renderChar() {
    const c = charOf(), tot = Ui.totalStats(data, c, equipment), st = hero.stats, tier = Prog.getLevelTier(prog.level), need = Prog.xpForNextLevel(prog.level);
    const sl = Ui.slotList(data);
    $('charSlots').innerHTML = sl.map((s) => {
      const id = equipment[s.id], d = id ? itemDef(id) : null;
      if (d) return `<button class="sl rc-${rk(d.rarity)}" type="button" data-slot="${s.id}" title="Ver na bolsa"><span class="ico">${svgIcon(Ui.iconOf(d))}</span><span class="t"><small>${esc(s.name)}</small><span>${esc(d.name)}</span></span></button>`;
      return `<div class="sl empty"><span class="ico">${svgIcon(s.id === 'main_hand' ? 'sword' : s.id === 'off_hand' ? 'book' : s.id === 'ring' || s.id === 'amulet' ? 'ring' : s.id === 'head' ? 'helm' : s.id === 'feet' ? 'boots' : s.id === 'back' ? 'cloak' : s.id === 'shield' ? 'shield' : 'armor')}</span><span class="t"><small>${esc(s.name)}</small><span>${s.supported ? 'Vazio' : 'Sem itens'}</span></span></div>`;
    }).join('');
    $('charSlotNote').textContent = 'Ombros, mãos, pernas e amuleto ainda não têm itens nos dados do jogo; os espaços já existem.';
    const row = (a, b) => `<div class="srow"><span>${a}</span><span>${b}</span></div>`, bonus = (t, b) => (t === b ? `${num1(t)}` : `${num1(t)} <span class="sm">(base ${num1(b)})</span>`);
    let h = `<div class="dsec" style="margin-top:0">Kael &middot; nível ${prog.level}${tier ? ' (' + esc(tier.name) + ')' : ''}</div><div class="sm">XP ${prog.xp}${need ? ' / ' + need : ' (máximo)'}</div><div class="dsec">Combate (com equipamento)</div>`;
    h += row('Vida', `${Math.round(hero.hp)} / ${st.hp}`) + row('Mana', `${Math.round(hero.mana)} / ${st.mana}`) + row('Ataque', bonus(tot.attack, st.attack)) + row('Defesa', bonus(tot.defense, st.defense)) + row('Magia', bonus(tot.magic, st.magic)) + row('Velocidade', bonus(tot.speed, st.speed));
    if (tot.manaCostReduction) h += row('Redução de custo de mana', Math.round(tot.manaCostReduction * 100) + '%');
    for (const [el, v] of Object.entries(tot.resistances)) h += row('Resistência ' + esc(ename(el)), Math.round(v * 100) + '%');
    h += `<div class="dsec">Atributos &middot; pontos disponíveis: <b>${prog.attributePoints}</b></div>` + Prog.ATTRIBUTES.map((a) => `<div class="attrrow"><b>${ATTR[a][0]}<br><span class="sm" style="font-weight:400">${ATTR[a][1] === 'sem efeito ainda' ? 'sem efeito ainda' : ATTR[a][1] + ' por ponto'}</span></b><span>${prog.attributes[a]}</span>${prog.attributePoints > 0 ? `<button class="btn" type="button" data-attr="${a}" aria-label="Aumentar ${ATTR[a][0]}">+1</button>` : ''}</div>`).join('');
    h += '<p class="sm">Fórmula provisória dos atributos do protótipo: ver comentário em web3d/main3d.js. A velocidade dos itens aparece aqui, mas ainda não altera o movimento.</p>';
    $('charStats').innerHTML = h;
  }
  if ($('kaelPick')) $('kaelPick').addEventListener('click', () => $('kaelFile').click());
  if ($('kaelFile')) $('kaelFile').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) loadKaelFile(f); });
  if ($('kaelReset')) $('kaelReset').addEventListener('click', () => { clearKaelGlb(); setKaelStatus(KM.kaelModelStatus({ source: 'procedural' }).text, false); });
  $('charPanel').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.goto) openPanel(t.dataset.goto, panelFromMenu);
    else if (t.dataset.attr) { const r = Prog.allocateAttributePoint(prog, t.dataset.attr, 1); if (r.ok) recalcHero(false); renderChar(); const nb = $('charStats').querySelector(`[data-attr="${t.dataset.attr}"]`) || $('charPanel').querySelector('[data-close]'); nb.focus(); }
    else if (t.dataset.slot) { const id = equipment[t.dataset.slot], fm = panelFromMenu; if (!id) return; closePanel(true); invCat = Ui.categoryOf(itemDef(id)); sel = { kind: 'eq', slot: t.dataset.slot, itemId: id }; openPanel('inv', fm); }
  });


  // ---------- Grimório: lista, detalhes e atalhos 1-9 (regras puras em src/spellbookUi.js; lançamento = castSlot, o mesmo da barra) ----------
  let grimEl = 'all', grimSel = null, grimDrag = null;
  const GR_SCHOOLS = SB.schools(spellList, Object.keys(tb.elements));
  const catName = (id) => ((data.raw.spells.categories || []).find((c) => c.id === id) || {}).name || '';
  const masteryInfo = (g) => data.raw.spells.mastery_grades.find((x) => x.grade === g) || { grade: g, name: 'Grau ' + g };
  const costTxt = (c) => (c.type === 'mana' ? c.amount + ' de mana' : Math.round(c.amount * 100) + '% da vida');
  const pct = (v) => Math.round(v * 100) + '%';
  function grimSpells() { return spellList.filter((sp) => grimEl === 'all' || sp.school === grimEl).sort((a, b) => (unlocked.includes(a.id) ? 0 : 1) - (unlocked.includes(b.id) ? 0 : 1) || a.grade - b.grade || (a.id < b.id ? -1 : 1)); }
  function renderGrim() {
    if (grimSel && !data.maps.spells.has(grimSel)) grimSel = null;
    $('grimStat').innerHTML = `<span>Nível <b>${prog.level}</b></span><span>Destravadas <b>${unlocked.length} / ${spellList.length}</b></span><span>Atalhos <b>${loadout.filter(Boolean).length} / ${SB.SLOTS}</b></span>`;
    const cnt = (el) => spellList.filter((sp) => (el === 'all' || sp.school === el) && unlocked.includes(sp.id)).length;
    $('grimTabs').innerHTML = ['all'].concat(GR_SCHOOLS).map((el) => `<button class="itab" type="button" role="tab" data-gel="${el}" aria-selected="${el === grimEl}" tabindex="${el === grimEl ? 0 : -1}" style="--ec:${el === 'all' ? 'var(--cinza-ouro)' : ecolor(el)}"><span class="gi">${el === 'all' ? svgIcon('book') : glyph(el)}</span><span class="tl">${el === 'all' ? 'Todas' : esc(ename(el))}</span><span class="ts">${el === 'all' ? 'Todas' : esc(ename(el))}</span><span class="n" aria-hidden="true">${cnt(el)}</span></button>`).join('');
    const list = grimSpells();
    $('grimList').innerHTML = list.length ? list.map((sp) => {
      const ok = unlocked.includes(sp.id), ix = loadout.indexOf(sp.id), cost = Combat.spellCost(data, sp, mastery[sp.school]);
      const st = ok ? (ix >= 0 ? `<span class="gbadge on" title="Equipada no slot ${ix + 1}">${ix + 1}</span>` : '<span class="gbadge">livre</span>') : `<span class="gbadge lock" title="Requer nível ${spellMinLevel(sp)}">Nv ${spellMinLevel(sp)}</span>`;
      return `<button type="button" class="gsp${ok ? '' : ' locked'}${sp.id === grimSel ? ' sel' : ''}" role="option" aria-selected="${sp.id === grimSel}" data-sp="${sp.id}" draggable="${ok}" style="--ec:${ecolor(sp.school)}" aria-label="${esc(sp.name)}, ${esc(ename(sp.school))}, grau ${sp.grade}, ${ok ? (ix >= 0 ? 'equipada no slot ' + (ix + 1) : 'destravada') : 'bloqueada, requer nível ' + spellMinLevel(sp)}"><span class="gi">${glyph(sp.school)}</span><span class="gt"><b>${esc(sp.name)}</b><small>${esc(ename(sp.school))} &middot; grau ${sp.grade} &middot; ${esc(costTxt(cost))} &middot; ${sp.cooldown_seconds}s</small></span>${st}</button>`;
    }).join('') : '<div class="empty">Nenhuma magia neste elemento.</div>';
    renderGrimDet(); renderGrimSlots();
  }
  function renderGrimDet() {
    const det = $('grimDet'), sp = grimSel && data.maps.spells.get(grimSel);
    det.classList.toggle('open', !!sp && sheetMode());
    if (!sp) { det.innerHTML = '<div class="none">Selecione uma magia para ver os detalhes e equipá-la num atalho.</div>'; return; }
    const ok = unlocked.includes(sp.id), ix = loadout.indexOf(sp.id), mg = mastery[sp.school], mi = masteryInfo(mg), cost = Combat.spellCost(data, sp, mg), cd = Combat.spellCooldown(data, sp, mg), minLv = spellMinLevel(sp), starter = STARTER_SPELLS.includes(sp.id), nx = SB.nextInSchool(spellList, sp);
    let h = '<button class="btn shclose" type="button" data-grim-sheet-close aria-label="Fechar detalhes"><svg viewBox="0 0 24 24" style="width:22px;height:22px;margin:0" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
    h += `<div class="dhead" style="--rc:${ecolor(sp.school)}"><div class="big">${glyph(sp.school)}</div><div><h3>${esc(sp.name)}</h3><div class="chips"><span class="pill">${esc(ename(sp.school))}</span><span class="pill" style="--rc:var(--osso-2)">Grau ${sp.grade}</span>${ok ? (ix >= 0 ? `<span class="pill eqp">Slot ${ix + 1}</span>` : '<span class="pill eqp">Destravada</span>') : '<span class="pill" style="--rc:#ff8a7a">Bloqueada</span>'}</div></div></div>`;
    h += `<p class="ddesc">${esc(sp.description || '')}</p>`;
    h += `<dl class="dgrid"><dt>Categoria</dt><dd>${esc(catName(sp.category) || '-')}</dd><dt>Custo</dt><dd>${esc(costTxt(cost))}${cost.amount !== sp.cost && sp.cost_type === 'mana' ? ` <span class="sm">(base ${sp.cost})</span>` : ''}</dd><dt>Recarga</dt><dd>${num1(cd)} s${cd !== sp.cooldown_seconds ? ` <span class="sm">(base ${sp.cooldown_seconds} s)</span>` : ''}</dd><dt>Poder base</dt><dd>${sp.base_power || 0}</dd><dt>Nível necessário</dt><dd class="${prog.level >= minLv ? 'up' : 'down'}">${minLv} <span class="sm">(3 x grau ${sp.grade}; regra provisória)</span></dd><dt>Domínio (${esc(ename(sp.school))})</dt><dd>Grau ${mg} &middot; ${esc(mi.name)}<br><span class="sm">dano x${mi.damage_multiplier}, recarga -${pct(mi.cooldown_reduction)}, mana -${pct(mi.mana_cost_reduction)}</span></dd></dl>`;
    h += '<div class="dsec">Requisitos de desbloqueio</div><ul class="dlist">';
    h += `<li class="${prog.level >= minLv ? 'ok' : 'no'}">${prog.level >= minLv ? '\u2713' : '\u2717'} Nível ${minLv} (o seu: ${prog.level})</li>`;
    h += starter ? '<li class="ok">\u2713 Magia inicial do herói</li>' : `<li class="${ok ? 'ok' : 'no'}">${ok ? '\u2713' : '\u2717'} Destravada automaticamente ao atingir o nível (sem pergaminho nesta versão)</li>`;
    h += '</ul>';
    h += `<div class="dsec">Evolução <span class="sm">(provisório)</span></div><p class="sm">${nx ? `Os dados não ligam magias entre si. Próxima do mesmo elemento: <b>${esc(nx.name)}</b> (grau ${nx.grade}, nível ${spellMinLevel(nx)}).` : 'Última magia deste elemento nos dados atuais.'}</p>`;
    h += '<div class="dsec eqrow-t">Equipar no atalho</div><div class="eqrow" role="group" aria-label="Equipar no slot">' + Array.from({ length: SB.SLOTS }, (_, i) => `<button type="button" class="btn sm eqs${ix === i ? ' on' : ''}${ok ? '' : ' off'}" data-eqslot="${i}" aria-label="Equipar ${esc(sp.name)} no slot ${i + 1}">${i + 1}</button>`).join('') + '</div>';
    h += `<div class="dact"><button class="btn main" type="button" data-grim-equip${ok ? '' : ' aria-disabled="true"'}>${ix >= 0 ? 'Mover para o próximo slot' : 'Equipar no primeiro slot livre'}</button>${ix >= 0 ? '<button class="btn" type="button" data-grim-clear>Remover do atalho</button>' : ''}</div>`;
    h += `<p class="sm grhelp">${touchUI ? 'Toque na magia e depois no slot.' : 'Arraste a magia até um slot, clique num slot ou aperte 1-9.'}</p>`;
    det.innerHTML = h;
  }
  function renderGrimSlots() {
    $('grimSlots').innerHTML = loadout.map((id, i) => {
      const sp = id && data.maps.spells.get(id);
      if (!sp) return `<button type="button" class="gslot empty" data-gslot="${i}" aria-label="Slot ${i + 1} vazio"><span class="k">${i + 1}</span><span class="nm">vazio</span></button>`;
      const cost = Combat.spellCost(data, sp, mastery[sp.school]);
      return `<button type="button" class="gslot${sp.id === grimSel ? ' sel' : ''}" data-gslot="${i}" draggable="true" style="--ec:${ecolor(sp.school)}" aria-label="Slot ${i + 1}: ${esc(sp.name)}, custo ${esc(costTxt(cost))}"><span class="k">${i + 1}</span><span class="gi">${glyph(sp.school)}</span><span class="nm">${esc(sp.name)}</span><span class="c">${cost.type === 'mana' ? cost.amount : '-'}</span></button>`;
    }).join('');
    $('spellPanel').style.setProperty('--grbar-h', $('grimSlots').parentElement.offsetHeight + 'px');
  }
  function grimEquip(id, slot) { // única porta de entrada para equipar (clique, arrasto, teclas 1-9, botões)
    const sp = data.maps.spells.get(id); if (!sp) return false;
    const r = SB.equip(loadout, unlocked, id, slot);
    if (!r.ok) { toastBad(r.reason === 'bloqueada' ? `${sp.name}: magia bloqueada (requer nível ${spellMinLevel(sp)}).` : 'Slot inválido.'); return false; }
    if (r.noop) { toast(`${sp.name} já está no slot ${slot + 1}.`); return true; }
    loadout = r.loadout; rebuildHotbar(); grimSel = id;
    toast(r.from !== null ? `${sp.name}: movida para o slot ${slot + 1}.` : `${sp.name}: equipada no slot ${slot + 1}.` + (r.displaced ? ` (${data.maps.spells.get(r.displaced).name} saiu da barra)` : ''));
    renderGrim(); return true;
  }
  function grimClear(slot) {
    const r = SB.clear(loadout, slot); if (!r.ok) { toastBad(`Slot ${slot + 1} já está vazio.`); return; }
    loadout = r.loadout; rebuildHotbar(); toast(`${data.maps.spells.get(r.removed).name}: removida do slot ${slot + 1}.`); renderGrim();
  }
  function grimSelect(id) { grimSel = id; $('grimDet').scrollTop = 0; renderGrim(); const b = $('grimList').querySelector('.gsp.sel'); if (b && !sheetMode()) b.focus({ preventScroll: true }); }
  $('spellPanel').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.gel) { grimEl = t.dataset.gel; renderGrim(); const b = $('grimTabs').querySelector('[aria-selected=true]'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
    else if (t.dataset.sp) { if (sheetMode() && grimSel === t.dataset.sp && $('grimDet').classList.contains('open')) { grimSel = null; renderGrim(); } else grimSelect(t.dataset.sp); }
    else if (t.dataset.eqslot !== undefined) { if (grimSel) grimEquip(grimSel, Number(t.dataset.eqslot)); }
    else if (t.dataset.gslot !== undefined) {
      const i = Number(t.dataset.gslot), cur = loadout[i];
      if (grimSel && cur !== grimSel) grimEquip(grimSel, i); // magia selecionada + toque no slot = equipar (mobile: toque na magia, depois no slot)
      else if (cur) { grimSel = cur; renderGrim(); }
      else toastBad(`Slot ${i + 1} vazio: selecione uma magia e toque aqui.`);
    }
    else if (t.hasAttribute('data-grim-equip')) {
      if (!grimSel) return; const sp = data.maps.spells.get(grimSel), ix = loadout.indexOf(grimSel);
      if (!unlocked.includes(grimSel)) { toastBad(`${sp.name}: magia bloqueada (requer nível ${spellMinLevel(sp)}).`); return; }
      let to = ix >= 0 ? (ix + 1) % SB.SLOTS : loadout.indexOf(null); if (to < 0) { toastBad('Todos os slots estão ocupados: escolha um slot para substituir.'); return; }
      grimEquip(grimSel, to);
    }
    else if (t.hasAttribute('data-grim-clear')) { const ix = loadout.indexOf(grimSel); if (ix >= 0) grimClear(ix); }
    else if (t.hasAttribute('data-grim-sheet-close')) { grimSel = null; renderGrim(); }
    else if (t.dataset.goto) openPanel(t.dataset.goto, panelFromMenu);
  });
  $('spellPanel').addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key;
    if (/^[1-9]$/.test(k)) { e.preventDefault(); e.stopPropagation(); if (grimSel) grimEquip(grimSel, Number(k) - 1); else toastBad('Selecione uma magia primeiro.'); }
    else if ((k === 'Delete' || k === 'Backspace') && grimSel && loadout.includes(grimSel)) { e.preventDefault(); e.stopPropagation(); grimClear(loadout.indexOf(grimSel)); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (e.target.closest('#grimTabs')) { e.preventDefault(); e.stopPropagation(); const ids = ['all'].concat(GR_SCHOOLS), i = (ids.indexOf(grimEl) + (k === 'ArrowLeft' ? -1 : 1) + ids.length) % ids.length; grimEl = ids[i]; renderGrim(); const b = $('grimTabs').querySelector('[aria-selected=true]'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } } }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { if (e.target.closest('#grimList')) { e.preventDefault(); e.stopPropagation(); const l = grimSpells(), i = l.findIndex((x) => x.id === grimSel), n = l[Math.max(0, Math.min(l.length - 1, (i < 0 ? 0 : i) + (k === 'ArrowUp' ? -1 : 1)))]; if (n) grimSelect(n.id); } }
  });
  // arrastar e soltar (mouse): magia -> slot equipa; slot -> slot move/troca; slot -> lista remove do atalho
  $('spellPanel').addEventListener('dragstart', (e) => {
    const sp = e.target.closest && e.target.closest('[data-sp]'), gs = e.target.closest && e.target.closest('[data-gslot]');
    if (sp && unlocked.includes(sp.dataset.sp)) grimDrag = { id: sp.dataset.sp }; else if (gs && loadout[Number(gs.dataset.gslot)]) grimDrag = { id: loadout[Number(gs.dataset.gslot)], from: Number(gs.dataset.gslot) }; else { e.preventDefault(); return; }
    try { e.dataTransfer.setData('text/plain', grimDrag.id); e.dataTransfer.effectAllowed = 'move'; } catch (_) { /* ok */ }
  });
  $('spellPanel').addEventListener('dragover', (e) => { if (grimDrag && e.target.closest && (e.target.closest('[data-gslot]') || (grimDrag.from !== undefined && e.target.closest('#grimList')))) e.preventDefault(); });
  $('spellPanel').addEventListener('drop', (e) => {
    if (!grimDrag) return; const d = grimDrag; grimDrag = null; const gs = e.target.closest('[data-gslot]');
    if (gs) { e.preventDefault(); grimEquip(d.id, Number(gs.dataset.gslot)); }
    else if (d.from !== undefined && e.target.closest('#grimList')) { e.preventDefault(); grimClear(d.from); }
  });
  $('spellPanel').addEventListener('dragend', () => { grimDrag = null; });

  // ---------- diário de missões (lógica em src/questJournal.js: abas, progresso por eventos, rastreio; regras documentadas no cabeçalho do módulo) ----------
  const jcat = QJ.createCatalog(data, asMap(tb.regions));
  QJ.restore(qlog, jcat);
  let qjTab = 'main', qjSel = null;
  const TAB_META = { main: ['scroll', 'Principais', 'Princ.'], side: ['book', 'Secundárias', 'Secund.'], explore: ['compass', 'Exploração', 'Explor.'], hunt: ['fang', 'Caçadas', 'Caças'], gather: ['leaf', 'Coleta', 'Coleta'], done: ['check', 'Concluídas', 'Feitas'] };
  const QST_COL = { active: '#e8663a', available: '#cfae6a', completed: '#8fd38a', locked: '#6a655b' }, QST_ORDER = { active: 0, available: 1, locked: 2, completed: 3 };
  const jResolver = {
    structPos: (id) => { const s = STRUCT_BY_ID.get(id); return s ? { x: s.x, z: s.z } : null; },
    npcPos: (id) => { const n = data.maps.npcs.get(id), t = n && npcTarget(n); return t ? { x: t.spot.x, z: t.spot.z } : null; },
  };
  let qMarkers = [];
  function refreshMarkers() { qMarkers = QJ.trackedList(qlog).map((id) => { const m = QJ.markerFor(qlog, jcat, id, jResolver); return m && { ...m, questId: id }; }).filter(Boolean); mapDirty = true; }
  function deliverRewards(list, qname) { // recompensas reais (src/questJournal.js garante uma única entrega por missão)
    for (const r of list) {
      if (r.kind === 'xp') grantXp(r.amount, qname);
      else if (r.kind === 'copper') { wallet.copper += r.amount; toast('+' + money(r.amount)); }
      else if (r.kind === 'item') { const a = Inv.addItem(inv, r.id, r.qty, data); if (a.ok) toastItem(r.id, r.qty); else { addDrop(r.id, r.qty, chr.pos.x + 0.8, chr.pos.y + 0.8); toastBad(`Bolsa cheia: ${itemName(r.id)} caiu no chão (tecla E).`); } }
    }
    toast(`Missão concluída: ${qname}`); banner('Missão concluída', qname);
  }
  function journalApply(res) {
    if (!res) return;
    for (const c of res.completed) deliverRewards(c.rewards, data.maps.quests.get(c.questId).name);
    if (res.completed.length || res.done.length || res.changed.length) { updateTracker(); if (panel === 'quest') renderQuests(); }
  }
  const journalEvent = (ev) => journalApply(QJ.applyEvent(qlog, jcat, data, rep, ev));
  const journalSync = () => journalApply(QJ.syncDiscoveries(qlog, jcat, data, rep, { structs: knownStructs, regions: visitedRegions }));
  function journalAccept(id) {
    const q = data.maps.quests.get(id), r = QJ.accept(qlog, jcat, data, rep, id, { level: prog.level }, { structs: knownStructs, regions: visitedRegions });
    if (!r.ok) { toastBad(`Não foi possível iniciar (${r.reason === 'nivel_insuficiente' ? 'requer nível ' + r.required : r.reason === 'bloqueada' ? 'missão bloqueada' : r.reason}).`); return r; }
    toast(`Missão aceita: ${q.name}`); updateTracker(); journalApply(r); return r;
  }
  function journalTrack(id, on) {
    const r = on ? QJ.track(qlog, id) : QJ.untrack(qlog, id);
    if (!r.ok && r.reason === 'limite') toastBad(`Limite de ${QJ.MAX_TRACKED} missões acompanhadas.`);
    updateTracker(); return r;
  }
  // rastreador na HUD (sob as barras do herói; no celular fica à direita, abaixo do minimapa)
  const qtEl = $('qtrack'), qtColl = () => (prefs.qtCollapsed === undefined ? !!(W.matchMedia && W.matchMedia('(max-width:700px)').matches) : !!prefs.qtCollapsed);
  const objLine = (id) => { const c = QJ.currentObjective(qlog, jcat, id); return c ? { text: c.text, prog: jcat.specs[id][c.index].kind === 'manual' ? '' : ` (${c.have}/${c.need})` } : { text: 'Concluir a missão', prog: '' }; };
  function layoutTracker() { const me = $('me'); qtEl.style.setProperty('--qt-top', (me.offsetTop + me.offsetHeight + 6) + 'px'); }
  function updateTracker() {
    refreshMarkers();
    const ids = QJ.trackedList(qlog); qtEl.hidden = ids.length === 0; if (!ids.length) { qtEl.textContent = ''; return; }
    const col = qtColl();
    let h = `<button type="button" class="qthd" id="qtToggle" aria-expanded="${!col}" aria-controls="qtList" aria-label="${col ? 'Expandir' : 'Recolher'} missões acompanhadas"><span>Missões <b>${ids.length}/${QJ.MAX_TRACKED}</b></span><span class="qtch" aria-hidden="true">${col ? '+' : '&minus;'}</span></button>`;
    if (!col) h += '<ul id="qtList">' + ids.map((id) => { const o = objLine(id); return `<li><b>${esc(data.maps.quests.get(id).name)}</b><span>${esc(o.text)}<em>${o.prog}</em></span></li>`; }).join('') + '</ul>';
    qtEl.innerHTML = h; layoutTracker();
  }
  qtEl.addEventListener('click', (e) => { if (e.target.closest('#qtToggle')) { prefs.qtCollapsed = !qtColl(); savePrefs(); updateTracker(); const b = $('qtToggle'); if (b) b.focus(); } });
  W.addEventListener('resize', () => { if (!qtEl.hidden) layoutTracker(); });

  const qjStateTxt = (id) => QJ.STATE_NAME[qlog.status[id]] || qlog.status[id];
  function qjList() { return QJ.questsInTab(qlog, jcat, qjTab).sort((a, b) => QST_ORDER[qlog.status[a.id]] - QST_ORDER[qlog.status[b.id]] || (a.id < b.id ? -1 : 1)); }
  function rewardTxt(r) {
    if (r.kind === 'xp') return `+${r.amount} XP`; if (r.kind === 'copper') return money(r.amount);
    if (r.kind === 'item') return `${itemName(r.id)} x${r.qty}`; if (r.kind === 'unlock') return `Desbloqueio: ${r.text} (ainda não aplicado)`;
    return 'Redução de custo de mana (ainda não aplicada)';
  }
  function renderQuests() {
    const counts = QJ.tabCounts(qlog, jcat), act = Object.values(qlog.status).filter((s) => s === 'active').length;
    $('questStat').innerHTML = `<span>Ativas <b>${act}</b></span><span>Concluídas <b>${counts.done} / ${jcat.quests.size}</b></span><span>Acompanhadas <b>${QJ.trackedList(qlog).length} / ${QJ.MAX_TRACKED}</b></span>`;
    $('qjTabs').innerHTML = QJ.TABS.map((t) => `<button class="itab" type="button" role="tab" data-qtab="${t.id}" aria-selected="${t.id === qjTab}" tabindex="${t.id === qjTab ? 0 : -1}">${svgIcon(TAB_META[t.id][0])}<span class="tl">${esc(t.name)}</span><span class="ts">${esc(TAB_META[t.id][2])}</span><span class="n" aria-hidden="true">${counts[t.id]}</span></button>`).join('');
    const list = qjList();
    if (qjSel && !list.some((q) => q.id === qjSel)) qjSel = null;
    if (!qjSel && list.length && !sheetMode()) qjSel = list[0].id;
    $('qjList').innerHTML = list.length ? list.map((q) => {
      const st = qlog.status[q.id], cur = st === 'active' ? QJ.currentObjective(qlog, jcat, q.id) : null, tr = QJ.trackedList(qlog).includes(q.id);
      const ob = qlog.objectives[q.id] || [], sub = [qjStateTxt(q.id), regionName((q.regions || [])[0]), cur ? `${ob.filter(Boolean).length}/${ob.length} objetivos` : ''].filter(Boolean).join(' \u00b7 ');
      return `<button type="button" class="gsp${st === 'locked' ? ' locked' : ''}${q.id === qjSel ? ' sel' : ''}" role="option" aria-selected="${q.id === qjSel}" data-qj="${q.id}" style="--ec:${QST_COL[st]}" aria-label="${esc(q.name)}, ${esc(qjStateTxt(q.id))}${tr ? ', acompanhada' : ''}"><span class="gi">${svgIcon(TAB_META[QJ.tabOf(qlog, jcat, q.id)][0])}</span><span class="gt"><b>${esc(q.name)}</b><small>${esc(sub)}</small></span>${tr ? '<span class="gbadge on" title="Acompanhada">&#9733;</span>' : ''}</button>`;
    }).join('') : '<div class="empty">Nenhuma missão nesta aba.</div>';
    renderQjDet();
  }
  function renderQjDet() {
    const det = $('qjDet'), q = qjSel && data.maps.quests.get(qjSel);
    det.classList.toggle('open', !!q && sheetMode());
    if (!q) { det.innerHTML = '<div class="none">Selecione uma missão para ver objetivos, recompensas e local.</div>'; return; }
    const id = q.id, st = qlog.status[id], specs = jcat.specs[id], objs = qlog.objectives[id] || [], lr = q.level_range || [1, 1], tr = QJ.trackedList(qlog).includes(id);
    let h = '<button class="btn shclose" type="button" data-qsheet-close aria-label="Fechar detalhes"><svg viewBox="0 0 24 24" style="width:22px;height:22px;margin:0" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
    h += `<div class="dhead" style="--rc:${QST_COL[st]}"><div class="big">${svgIcon(TAB_META[QJ.tabOf(qlog, jcat, id)][0])}</div><div><h3>${esc(q.name)}</h3><div class="chips"><span class="pill">${esc(qjStateTxt(id))}</span><span class="pill" style="--rc:var(--osso-2)">${q.type === 'main' ? 'Principal' : 'Secundária'}</span><span class="pill" style="--rc:var(--osso-2)">Ato ${q.act}</span>${tr ? '<span class="pill eqp">&#9733; Acompanhada</span>' : ''}</div></div></div>`;
    h += `<p class="ddesc">${esc(q.summary || '')}</p>`;
    h += `<dl class="dgrid"><dt>Região</dt><dd>${esc((q.regions || []).map(regionName).join(', ') || '-')}</dd><dt>Nível</dt><dd>${lr[0]}-${lr[1]} <span class="sm">(o seu: ${prog.level})</span></dd><dt>Quem pede</dt><dd>${esc(q.giver ? npcName(q.giver) : 'Ninguém: surge na exploração')}</dd></dl>`;
    h += '<div class="dsec">Objetivos</div><ul class="dlist qjobj">' + specs.map((s, i) => {
      const p = QJ.objectiveProgress(qlog, jcat, id, i), done = p.done, pct = Math.round(100 * p.have / p.need);
      let r = `<li class="${done ? 'ok' : ''}"><div>${done ? '\u2713' : '\u25cb'} ${esc(s.text)}${s.kind !== 'manual' ? ` <b class="qjn">${p.have}/${p.need}</b>` : ''}</div>`;
      if (s.kind !== 'manual' && st === 'active' && !done) r += `<div class="qjbar" role="progressbar" aria-label="Progresso do objetivo" aria-valuemin="0" aria-valuemax="${p.need}" aria-valuenow="${p.have}"><i style="width:${pct}%"></i></div>`;
      if (s.kind === 'manual' && st === 'active' && !done) r += `<div class="qjman"><button class="btn sm" type="button" data-qconfirm="${id}:${i}">Confirmar cumprido</button><span class="sm">O jogo ainda não detecta este objetivo (provisório).</span></div>`;
      else if (s.kind !== 'manual' && st === 'active' && !done) r += '<div class="sm">Automático: conta ao jogar.</div>';
      return r + '</li>';
    }).join('') + '</ul>';
    if (st === 'active' && (q.choices || []).length && objs.every(Boolean) && !(id in qlog.choices)) h += '<div class="dsec">Escolha</div>' + q.choices.map((c) => `<p><button class="btn" type="button" data-qchoice="${id}:${c.id}">${esc(c.id)}. ${esc(c.text)}</button></p>`).join('');
    else if (id in qlog.choices) h += `<p class="sm">Escolha feita: ${esc(qlog.choices[id])}.</p>`;
    const rw = QJ.rewardList(q), given = qlog.journal && qlog.journal.rewarded.includes(id);
    h += `<div class="dsec">Recompensas${given ? ' <span class="sm">(entregues)</span>' : ''}</div>` + (rw.length ? '<ul class="dlist">' + rw.map((r) => `<li>${esc(rewardTxt(r))}</li>`).join('') + '</ul>' : '<p class="sm">Nenhuma recompensa nos dados desta missão.</p>');
    const mk = QJ.markerFor(qlog, jcat, id, jResolver);
    h += '<div class="dsec">Local</div>' + (mk ? `<p class="sm">${esc(mk.label)} (${Math.round(mk.x)}, ${Math.round(mk.z)})${tr ? ' &mdash; marcado no minimapa e no mapa' : '. Acompanhe a missão para marcar no mapa.'}</p>` : '<p class="sm">Sem marcador: os dados não indicam um local com coordenadas.</p>');
    h += '<div class="dact">';
    if (st === 'available') h += '<button class="btn main" type="button" data-qaccept="' + id + '">Aceitar missão</button>';
    else if (st === 'active') h += `<button class="btn${tr ? '' : ' main'}" type="button" data-qtrack="${id}">${tr ? 'Deixar de acompanhar' : 'Acompanhar'}</button>`;
    else if (st === 'locked') h += '<p class="sm">Bloqueada: conclua as missões principais do ato anterior (e as anteriores do ato).</p>';
    det.innerHTML = h + '</div>';
  }
  function qjSelect(id) { qjSel = id; $('qjDet').scrollTop = 0; renderQuests(); const b = $('qjList').querySelector('.gsp.sel'); if (b && !sheetMode()) b.focus({ preventScroll: true }); }
  $('questPanel').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    let keep = null;
    if (t.dataset.qtab) { qjTab = t.dataset.qtab; qjSel = null; renderQuests(); const b = $('qjTabs').querySelector('[aria-selected=true]'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return; }
    if (t.dataset.qj) { if (sheetMode() && qjSel === t.dataset.qj && $('qjDet').classList.contains('open')) { qjSel = null; renderQuests(); } else qjSelect(t.dataset.qj); return; }
    if (t.hasAttribute('data-qsheet-close')) { qjSel = null; renderQuests(); return; }
    if (t.dataset.qaccept) { journalAccept(t.dataset.qaccept); keep = '[data-qtrack]'; }
    else if (t.dataset.qtrack) { journalTrack(t.dataset.qtrack, !QJ.trackedList(qlog).includes(t.dataset.qtrack)); keep = '[data-qtrack]'; }
    else if (t.dataset.qconfirm) { const [id, i] = t.dataset.qconfirm.split(':'); journalApply(QJ.confirmManual(qlog, jcat, data, rep, id, Number(i))); keep = '[data-qconfirm]'; }
    else if (t.dataset.qchoice) { const [id, c] = t.dataset.qchoice.split(':'); const r = QJ.chooseAndFinish(qlog, jcat, data, rep, id, c); journalApply(r.ok ? r : null); }
    else return;
    renderQuests(); const nb = keep && $('qjDet').querySelector(keep); (nb || $('questPanel').querySelector('[data-close]')).focus({ preventScroll: true });
  });
  $('questPanel').addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { if (e.target.closest('#qjTabs')) { e.preventDefault(); e.stopPropagation(); const ids = QJ.TABS.map((x) => x.id), i = (ids.indexOf(qjTab) + (k === 'ArrowLeft' ? -1 : 1) + ids.length) % ids.length; qjTab = ids[i]; qjSel = null; renderQuests(); const b = $('qjTabs').querySelector('[aria-selected=true]'); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } } }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { if (e.target.closest('#qjList')) { e.preventDefault(); e.stopPropagation(); const l = qjList(), i = l.findIndex((x) => x.id === qjSel), n = l[Math.max(0, Math.min(l.length - 1, (i < 0 ? 0 : i) + (k === 'ArrowUp' ? -1 : 1)))]; if (n) qjSelect(n.id); } }
  });

  // ---------- diálogo e loja do NPC ----------
  function openNpc(e) { npcCur = e; npcMode = 'talk'; npcLine = e.def.dialogue.saudacao; openPanel('npc'); journalEvent({ type: 'npc', id: e.def.id }); }
  function renderNpc() {
    const n = npcCur.def, body = $('npcBody'); $('npcTitle').textContent = n.name;
    let h = `<p class="sm">${esc(n.role)} &middot; ${esc(factionName(n.faction_id))} &middot; ${esc(regionName(n.region))}</p>`;
    if (npcMode === 'talk') {
      h += `<div class="say">&ldquo;${esc(npcLine)}&rdquo;</div>${npcCur.activity ? `<p class="sm">Agora: ${esc(npcCur.activity)}.</p>` : ''}<div class="row"><button class="btn" type="button" data-say="rumor">Pedir um rumor</button><button class="btn" type="button" data-say="saudacao">Conversar</button>`;
      if (n.shop) h += '<button class="btn main" type="button" data-mode="buy">Comprar</button><button class="btn" type="button" data-mode="sell">Vender</button>';
      h += '</div>';
      const qs = [...data.maps.quests.values()].filter((q) => q.giver === n.id && qlog.status[q.id] === 'available');
      for (const q of qs) h += `<div class="it"><div class="tx"><b>Missão: ${esc(q.name)}</b><span>${esc(q.summary || '')}</span></div><button class="btn main" type="button" data-qstart="${q.id}">Aceitar</button></div>`;
      const act = [...data.maps.quests.values()].filter((q) => q.giver === n.id && qlog.status[q.id] === 'active');
      for (const q of act) h += `<p class="sm">Missão em andamento: ${esc(q.name)} (tecla J).</p>`;
      if ((n.services || []).length) h += '<p class="sm">Serviços: ' + n.services.map((s) => `${esc((meta.services[s] || {}).name || s)} <span class="soon">Em breve</span>`).join(' &middot; ') + '</p>';
    } else if (npcMode === 'buy') {
      h += `<p class="sm">Suas moedas: <b>${esc(money(wallet.copper))}</b> &middot; <button class="btn" type="button" data-mode="talk">Voltar</button></p><div class="list">` + n.shop.sells.map((s) => { const d = itemDef(s.item_id) || {}, p = shopPrice(s); return `<div class="it rc-${rk(d.rarity)}"><div class="tx"><b>${esc(d.name || s.item_id)}</b><span>${esc(d.description || '')}</span></div><span class="q">${esc(money(p))}</span><button class="btn" type="button" data-buy="${esc(s.item_id)}" ${wallet.copper < p ? 'disabled' : ''}>Comprar</button></div>`; }).join('') + '</div>';
    } else {
      const pct = n.shop.buys_percent, rows = inv.slots.filter((s) => { const d = itemDef(s.itemId); return d && d.value_copper > 0; });
      h += `<p class="sm">Suas moedas: <b>${esc(money(wallet.copper))}</b> &middot; paga ${Math.round(pct * 100)}% do valor &middot; <button class="btn" type="button" data-mode="talk">Voltar</button></p>`;
      h += rows.length ? '<div class="list">' + rows.map((s) => { const d = itemDef(s.itemId), p = Math.max(1, Math.floor(d.value_copper * pct)); return `<div class="it rc-${rk(d.rarity)}"><div class="tx"><b>${esc(d.name)}</b><span>x${s.qty}</span></div><span class="q">${esc(money(p))}</span><button class="btn" type="button" data-sell="${esc(s.itemId)}">Vender 1</button></div>`; }).join('') + '</div>' : '<p>Você não tem nada que ele queira comprar.</p>';
    }
    body.innerHTML = h;
  }
  $('npcPanel').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t || !npcCur) return;
    const n = npcCur.def; let keep = null;
    if (t.hasAttribute('data-close')) { closePanel(); return; }
    if (t.dataset.say) npcLine = n.dialogue[t.dataset.say];
    else if (t.dataset.mode) npcMode = t.dataset.mode;
    else if (t.dataset.qstart) { const r = journalAccept(t.dataset.qstart); if (!r.ok) npcLine = r.reason === 'nivel_insuficiente' ? `Volte quando tiver mais experiência (nível ${r.required}).` : npcLine; }
    else if (t.dataset.buy) {
      const s = n.shop.sells.find((x) => x.item_id === t.dataset.buy), p = shopPrice(s);
      if (wallet.copper < p) toastBad('Moedas insuficientes.');
      else { const r = Inv.addItem(inv, s.item_id, 1, data); if (r.ok) { wallet.copper -= p; toastItem(s.item_id, 1, 'comprado'); } else toastBad({ peso_excedido: 'Peso excedido.', sem_espaco: 'Inventário cheio.', item_unico: 'Item único já possuído.' }[r.reason] || 'Compra impossível (' + r.reason + ').'); }
      keep = `[data-buy="${s.item_id}"]`;
    } else if (t.dataset.sell) {
      const d = itemDef(t.dataset.sell), p = Math.max(1, Math.floor(d.value_copper * n.shop.buys_percent));
      if (Inv.removeItem(inv, t.dataset.sell, 1).ok) wallet.copper += p;
      keep = `[data-sell="${t.dataset.sell}"]`;
    }
    renderNpc(); const nb = keep && $('npcBody').querySelector(keep); (nb || $('npcBody').querySelector('button') || $('npcPanel').querySelector('[data-close]')).focus();
  });
  for (const id of Object.values(PANELS)) $(id).addEventListener('click', (e) => { if (e.target.closest('[data-close]') && id !== 'npcPanel') closePanel(); else if (e.target === $(id) && id !== 'npcPanel') closePanel(); });
  $('invBtn').addEventListener('click', () => togglePanel('inv'));
  $('spellBtn').addEventListener('click', () => togglePanel('spell'));
  slotsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-open-grim]'); if (b) { grimSel = null; openPanel('spell'); } });
  $('questBtn').addEventListener('click', () => togglePanel('quest'));
  $('mapBtn').addEventListener('click', () => togglePanel('map'));
  function togglePov() { firstPerson = !firstPerson; prefs.fp = firstPerson; savePrefs(); $('povBtn').setAttribute('aria-pressed', String(firstPerson)); toast(firstPerson ? 'Câmera em primeira pessoa (V para voltar).' : 'Câmera em terceira pessoa.'); }
  $('povBtn').addEventListener('click', togglePov);
  $('minimap').addEventListener('click', () => togglePanel('map'));

  // ---------- mapa e minimapa (canvas 2D; a lógica pura está em src/worldMap.js: regiões, marcadores, névoa, descoberta, filtros) ----------
  // Névoa de guerra: células de 16 m reveladas num raio de 56 m ao redor de Kael (cor do terreno calculada só ao desenhar e guardada em cache). Estruturas viram "descobertas" a até 70 m; a até 150 m aparecem como "?".
  // Persistência: `discovered` do save (EXPL:/STRUCT_/REGION_ como antes + MSEEN:/MCOLL:/MDISC: e MAPF: dos filtros; ver src/worldMap.js). O minimapa redesenha a ~5 fps.
  // PROVISÓRIO: limites das regiões = anéis de distância (o terreno 3D ainda não tem regiões reais); portais e recursos de mapa não têm posição fixa nos dados (recursos = zonas aproximadas de fauna).
  const EXP_R = 56, MM_MIN = 45, MM_MAX = 240;
  const WS = WM.createState(), knownStructs = WS.found, visitedRegions = WS.regions, explored = WS.cells; // apelidos do estado do mapa (o diário de missões lê knownStructs/visitedRegions)
  const MARKERS = WM.buildMarkers({ data, structPos: (id) => { const s = STRUCT_BY_ID.get(id); return s ? { x: s.x, z: s.z } : null; }, camp: CAMP, ruin: RUIN });
  const MK_BY_ID = new Map(MARKERS.map((m) => [m.id, m]));
  const STRUCT_CATS = new Set(['cidade', 'vilarejo', 'abrigo', 'caverna', 'masmorra', 'portal', 'exploracao']);
  const STRUCT_TOTAL = MARKERS.filter((m) => STRUCT_CATS.has(m.categoria)).length;
  const TOAST_DISC = new Set(['cidade', 'vilarejo', 'abrigo', 'caverna', 'masmorra', 'portal']);
  const ITEM_FAUNA = new Map(); for (const f of data.maps.fauna.values()) for (const d of f.drops || []) (ITEM_FAUNA.get(d.item_id) || ITEM_FAUNA.set(d.item_id, []).get(d.item_id)).push(f.id);
  let mapFilters = WM.createFilters(), mapSel = null, lastVis = [];
  const mm = { r: 90 };
  let lastExKey = -1, lastKS = 0, lastVR = 0;
  const regionAt = WM.regionAt, exColor = new Map(), heroPt = { x: 0, z: 0 };
  const hero2 = () => { heroPt.x = chr.pos.x; heroPt.z = chr.pos.y; return heroPt; };
  function biomeName(x, z) {
    const h = groundY(x, z), b = biomeAt(x, z);
    if (h < WATER) return 'Águas rasas'; if (h > 13) return 'Picos nevados'; if (h > 7.2) return 'Montanha';
    if (b < 0.33) return 'Terras de cinzas'; if (b > 0.66) return 'Vale dourado';
    return vnoise(x / 55, z / 55, SEED + 5) > 0.55 ? 'Bosque' : 'Campos verdes';
  }
  function cellColor(ix, iz) {
    const k = ekey(ix, iz); let c = exColor.get(k); if (c !== undefined) return c;
    const x = (ix + 0.5) * EXP_CELL, z = (iz + 0.5) * EXP_CELL, h = groundY(x, z);
    if (h < WATER) c = '#2b6f93'; else { terrainColor(x, z, h, cTmp); c = pathD(x, z) < 6 ? '#a8935f' : '#' + cTmp.getHexString(); } // lagos/mar em azul; estrada (caminho de terra) em areia
    exColor.set(k, c); return c;
  }
  // percepção: monstros e fauna a <= 40 m passam a contar como "avistados" (liberam zonas prováveis e recursos no mapa)
  function senseNearby() {
    const px = chr.pos.x, pz = chr.pos.y, R2 = WM.PERCEPTION * WM.PERCEPTION;
    for (let i = 0; i < mons.length; i++) { const m = mons[i]; if (!m.dying && !WS.seen.has(m.id) && (m.pos.x - px) ** 2 + (m.pos.y - pz) ** 2 < R2) WM.markSeen(WS, m.id); }
    for (let i = 0; i < faunaList.length; i++) { const f = faunaList[i]; if (!f.dying && !WS.seen.has(f.id) && (f.pos.x - px) ** 2 + (f.pos.y - pz) ** 2 < R2) WM.markSeen(WS, f.id); }
  }
  function revealAround(force, quiet) {
    senseNearby();
    const ix0 = Math.floor(chr.pos.x / EXP_CELL), iz0 = Math.floor(chr.pos.y / EXP_CELL), k0 = ekey(ix0, iz0);
    if (!force && k0 === lastExKey) return; lastExKey = k0;
    const rg = regionAt(chr.pos.x, chr.pos.y), had = visitedRegions.has(rg);
    WM.markExplored(WS, chr.pos.x, chr.pos.y, EXP_R);
    const nu = WM.discoverNear(WS, MARKERS, hero2());
    if (!quiet) {
      if (!had) toast('Região descoberta: ' + regionName(rg));
      for (const id of nu) { const m = MK_BY_ID.get(id); if (m && TOAST_DISC.has(m.categoria)) toast('Descoberto: ' + m.nome); }
    }
    if (knownStructs.size !== lastKS || visitedRegions.size !== lastVR) { lastKS = knownStructs.size; lastVR = visitedRegions.size; mapDirty = true; journalSync(); }
  }
  // ---- ícones por categoria (mesmo desenho no mapa, no minimapa e na legenda). s = meia-largura em px ----
  const MCOL = { cidade: '#f0c75a', vilarejo: '#d9b46a', abrigo: '#f0955a', caverna: '#a9b4c6', masmorra: '#d9574b', monstro: '#e8665a', chefe: '#ff4438', recurso: '#6ee0a8', missao: '#ffd45a', portal: '#b98cff', exploracao: '#8fd3e8' };
  const poly = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); g.stroke(); };
  function drawIcon(g, cat, x, y, s) {
    g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = Math.max(1, s * 0.17); g.strokeStyle = '#0b0c0e'; g.fillStyle = MCOL[cat] || '#fff';
    const D = '#0b0c0e';
    if (cat === 'cidade') { // castelo: muralha com ameias e duas torres
      poly(g, [-s, s, -s, -s * 0.15, -s * 0.72, -s * 0.15, -s * 0.72, -s, -s * 0.36, -s, -s * 0.36, -s * 0.42, s * 0.36, -s * 0.42, s * 0.36, -s, s * 0.72, -s, s * 0.72, -s * 0.15, s, -s * 0.15, s, s]);
      g.fillStyle = D; g.beginPath(); g.moveTo(-s * 0.24, s); g.lineTo(-s * 0.24, s * 0.35); g.arc(0, s * 0.35, s * 0.24, Math.PI, 0); g.lineTo(s * 0.24, s); g.fill();
    } else if (cat === 'vilarejo') { // casas
      poly(g, [-s, s, -s, -s * 0.05, -s * 0.55, -s * 0.6, -s * 0.1, -s * 0.05, -s * 0.1, s]);
      poly(g, [0, s, 0, -s * 0.3, s * 0.5, -s, s, -s * 0.3, s, s]);
      g.fillStyle = D; g.fillRect(s * 0.3, s * 0.3, s * 0.4, s * 0.7);
    } else if (cat === 'abrigo') { // cabana/tenda
      poly(g, [-s, s, 0, -s, s, s]); g.fillStyle = D; g.beginPath(); g.moveTo(-s * 0.26, s); g.lineTo(0, -s * 0.2); g.lineTo(s * 0.26, s); g.fill();
    } else if (cat === 'caverna') { // montanha com abertura
      poly(g, [-s, s, -s * 0.2, -s, s * 0.35, -s * 0.35, s * 0.65, -s * 0.7, s, s]);
      g.fillStyle = D; g.beginPath(); g.moveTo(-s * 0.4, s); g.lineTo(-s * 0.4, s * 0.25); g.arc(0, s * 0.25, s * 0.4, Math.PI, 0); g.lineTo(s * 0.4, s); g.fill();
    } else if (cat === 'masmorra') { // perigo: octógono com "!"
      const a = s * 0.42; poly(g, [-a, -s, a, -s, s, -a, s, a, a, s, -a, s, -s, a, -s, -a]);
      g.fillStyle = D; g.fillRect(-s * 0.12, -s * 0.58, s * 0.24, s * 0.7); g.fillRect(-s * 0.12, s * 0.28, s * 0.24, s * 0.26);
    } else if (cat === 'monstro' || cat === 'chefe') { // criatura com chifres e presas; chefe: maior, coroa de espinhos e halo
      const b = cat === 'chefe';
      if (b) { g.strokeStyle = '#ffd45a'; g.lineWidth = Math.max(1, s * 0.14); g.beginPath(); g.arc(0, 0, s * 1.2, 0, 6.2832); g.stroke(); g.strokeStyle = D; g.lineWidth = Math.max(1, s * 0.17); }
      poly(g, b ? [-s * 0.8, -s * 0.2, -s * 0.85, -s * 1.05, -s * 0.4, -s * 0.5, -s * 0.2, -s * 1.1, 0, -s * 0.55, s * 0.2, -s * 1.1, s * 0.4, -s * 0.5, s * 0.85, -s * 1.05, s * 0.8, -s * 0.2] : [-s * 0.7, -s * 0.3, -s * 0.95, -s * 0.95, -s * 0.2, -s * 0.5, s * 0.2, -s * 0.5, s * 0.95, -s * 0.95, s * 0.7, -s * 0.3]);
      g.beginPath(); g.arc(0, s * 0.12, s * 0.8, 0, 6.2832); g.fill(); g.stroke();
      g.fillStyle = D; g.beginPath(); g.arc(-s * 0.3, 0, s * 0.15, 0, 6.2832); g.arc(s * 0.3, 0, s * 0.15, 0, 6.2832); g.fill();
      g.fillStyle = '#f4efe2'; poly(g, [-s * 0.4, s * 0.5, -s * 0.2, s * 0.5, -s * 0.3, s * 0.85]); poly(g, [s * 0.4, s * 0.5, s * 0.2, s * 0.5, s * 0.3, s * 0.85]);
    } else if (cat === 'recurso') { // cristal
      poly(g, [0, -s, s * 0.72, -s * 0.28, s * 0.46, s, -s * 0.46, s, -s * 0.72, -s * 0.28]);
      g.strokeStyle = 'rgba(11,12,14,.65)'; g.lineWidth = Math.max(1, s * 0.1); g.beginPath(); g.moveTo(-s * 0.72, -s * 0.28); g.lineTo(s * 0.72, -s * 0.28); g.moveTo(0, -s); g.lineTo(-s * 0.3, -s * 0.28); g.lineTo(0, s); g.lineTo(s * 0.3, -s * 0.28); g.lineTo(0, -s); g.stroke();
    } else if (cat === 'missao') { // estrela dourada
      g.fillStyle = '#ffd45a'; g.strokeStyle = '#3a2a08'; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -1.5708 + k * 0.62832, r = k % 2 ? s * 0.45 : s * 1.1; if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill(); g.stroke();
    } else if (cat === 'portal') { // círculo mágico
      g.strokeStyle = D; g.lineWidth = s * 0.5; g.beginPath(); g.arc(0, 0, s * 0.72, 0, 6.2832); g.stroke();
      g.strokeStyle = MCOL.portal; g.lineWidth = s * 0.28; g.beginPath(); g.arc(0, 0, s * 0.72, 0, 6.2832); g.stroke();
      g.lineWidth = s * 0.16; g.beginPath(); g.arc(0, 0, s * 0.3, 0.5, 4.4); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, s * 0.1, 0, 6.2832); g.fill();
    } else { // exploração: losango vazado com ponto
      g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.8, 0); g.lineTo(0, s); g.lineTo(-s * 0.8, 0); g.closePath(); g.fillStyle = 'rgba(11,12,14,.6)'; g.fill(); g.strokeStyle = D; g.lineWidth = s * 0.5; g.stroke();
      g.strokeStyle = MCOL.exploracao; g.lineWidth = s * 0.24; g.stroke(); g.fillStyle = MCOL.exploracao; g.beginPath(); g.arc(0, 0, s * 0.2, 0, 6.2832); g.fill();
    }
    g.restore();
  }
  // entradas visíveis agora: estruturas/missões/zonas pelas regras do módulo + monstros vivos detectados (<= 40 m), respeitando os filtros
  const liveBuf = [];
  function visibleNow() {
    const hp = hero2(), out = WM.visibleMarkers(WS, MARKERS, hp, mapFilters, { quests: qlog.status });
    if (qMarkers.length) for (let i = out.length - 1; i >= 0; i--) if (out[i].marker.categoria === 'missao') { const q = out[i].marker.quest; if (qMarkers.some((t) => t.questId === q)) out.splice(i, 1); } // a missão rastreada tem a sua estrela própria
    liveBuf.length = 0; for (const m of mons) if (!m.dying) liveBuf.push({ id: m.def.uid, especie: m.id, nome: m.def.name, x: m.pos.x, z: m.pos.y, level: m.def.level, rarity: m.def.rarity });
    for (const lm of WM.liveMarkers(WS, liveBuf, hp)) if (mapFilters.has(lm.categoria)) out.push({ marker: lm, dica: false, aproximado: false, nome: lm.nome, categoria: lm.categoria });
    return out;
  }
  const hits = [];
  // desenha uma vista centrada em (cx, cz) metros; ppm = pixels por metro. full: mapa grande (rótulos, limites das regiões, seleção); senão minimapa.
  function drawView(g, w, h, cx, cz, ppm, full, k) {
    g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h); // névoa: tudo que não foi explorado fica escuro
    const ox = w / 2 - cx * ppm, oz = h / 2 - cz * ppm, cp = EXP_CELL * ppm;
    const i0 = Math.floor((cx - w / 2 / ppm) / EXP_CELL), i1 = Math.floor((cx + w / 2 / ppm) / EXP_CELL), j0 = Math.floor((cz - h / 2 / ppm) / EXP_CELL), j1 = Math.floor((cz + h / 2 / ppm) / EXP_CELL);
    const cs = Math.ceil(cp) + 1;
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > WS.cells.size * 2) { // zoom afastado: percorre só as células exploradas
      for (const key of WS.cells) { const i = (key % 65536) - EXP_OFF, j = Math.floor(key / 65536) - EXP_OFF; if (i < i0 || i > i1 || j < j0 || j > j1) continue; g.fillStyle = cellColor(i, j); g.fillRect(Math.floor(i * cp + ox), Math.floor(j * cp + oz), cs, cs); }
    } else for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!WS.cells.has(ekey(i, j))) continue; g.fillStyle = cellColor(i, j); g.fillRect(Math.floor(i * cp + ox), Math.floor(j * cp + oz), cs, cs); }
    const RG = WM.REGIONS;
    if (full) { // limites (anéis PROVISÓRIOS) e nomes das regiões já visitadas; regiões desconhecidas ficam ocultas
      g.save(); g.strokeStyle = 'rgba(207,174,106,.4)'; g.lineWidth = 1.2; g.setLineDash([7, 6]);
      for (let i = 0; i < RG.length - 1; i++) if (visitedRegions.has(RG[i].id) || visitedRegions.has(RG[i + 1].id)) { g.beginPath(); g.arc(ox, oz, RG[i].r1 * ppm, 0, 6.2832); g.stroke(); }
      g.restore(); g.font = '700 ' + Math.round(11 * k) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(11,12,14,.85)'; g.fillStyle = 'rgba(232,214,160,.92)';
      for (let i = 0; i < RG.length; i++) if (visitedRegions.has(RG[i].id)) { const hi = Math.min(RG[i].r1, RG[i].r0 + 110), rm = RG[i].r0 === 0 ? hi * 0.62 : (RG[i].r0 + hi) / 2, ty = oz - rm * ppm, nm = regionName(RG[i].id).toUpperCase(); g.strokeText(nm, ox, ty); g.fillText(nm, ox, ty); }
    }
    const lim = full ? 110 : mm.r;
    for (let n = 0; n < npcs.length; n++) { const e = npcs[n]; if (Math.abs(e.pos.x - chr.pos.x) > lim || Math.abs(e.pos.y - chr.pos.y) > lim) continue; g.fillStyle = '#ffd45a'; g.fillRect(e.pos.x * ppm + ox - 2 * k, e.pos.y * ppm + oz - 2 * k, 4 * k, 4 * k); }
    // marcadores por categoria
    const items = visibleNow(); if (full) { lastVis = items; hits.length = 0; }
    const isz = (full ? 10 : 5.5) * k;
    for (let n = 0; n < items.length; n++) {
      const it = items[n], m = it.marker, sx = m.x * ppm + ox, sz = m.z * ppm + oz;
      if (sx < -24 || sz < -24 || sx > w + 24 || sz > h + 24) continue;
      const boss = it.categoria === 'chefe', sel = full && mapSel === m.id, s = isz * (boss ? 1.25 : 1);
      if (it.dica) { g.fillStyle = 'rgba(224,206,150,.8)'; g.strokeStyle = '#0b0c0e'; g.lineWidth = 3 * k; g.font = '800 ' + Math.round((full ? 15 : 11) * k) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.strokeText('?', sx, sz + 5 * k); g.fillText('?', sx, sz + 5 * k); }
      else {
        if (it.aproximado) { g.globalAlpha = 0.8; g.strokeStyle = 'rgba(224,218,203,.55)'; g.lineWidth = 1.2 * k; g.setLineDash([3 * k, 3 * k]); g.beginPath(); g.arc(sx, sz, s * 1.45, 0, 6.2832); g.stroke(); g.setLineDash([]); }
        drawIcon(g, it.categoria, sx, sz, s); g.globalAlpha = 1;
        if (full && (ppm >= 1.5 * k || sel || (ppm >= 0.4 * k && (it.categoria === 'cidade' || boss)))) { g.fillStyle = '#e0dacb'; g.strokeStyle = 'rgba(11,12,14,.85)'; g.lineWidth = 3; g.font = '600 ' + Math.round(11 * k) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.strokeText(it.nome, sx, sz + s + 13 * k); g.fillText(it.nome, sx, sz + s + 13 * k); }
      }
      if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(sx, sz, s * 1.7, 0, 6.2832); g.stroke(); }
      if (full) hits.push({ x: sx, y: sz, r: s * 1.5, id: m.id });
    }
    for (let n = 0; n < qMarkers.length; n++) { // missões acompanhadas: estrela dourada com nome (no minimapa, presa à borda quando fora do alcance)
      if (!mapFilters.has('missao')) break;
      const m = qMarkers[n]; let mx = m.x * ppm + ox, mz = m.z * ppm + oz, edge = false;
      if (!full) { const dx = mx - w / 2, dz = mz - h / 2, r = w / 2 - 9 * k, d = Math.hypot(dx, dz); if (d > r) { mx = w / 2 + dx / d * r; mz = h / 2 + dz / d * r; edge = true; } }
      else if (mx < -24 || mz < -24 || mx > w + 24 || mz > h + 24) continue;
      const R0 = (edge ? 5.5 : (full ? 11 : 7)) * k, selq = full && mapSel === 'QT:' + m.questId;
      drawIcon(g, 'missao', mx, mz, R0);
      if (selq) { g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(mx, mz, R0 * 1.6, 0, 6.2832); g.stroke(); }
      if (full) { hits.push({ x: mx, y: mz, r: R0 * 1.5, id: 'QT:' + m.questId, q: m }); if (ppm >= 0.4 * k || selq) { g.fillStyle = '#ffd45a'; g.strokeStyle = 'rgba(11,12,14,.85)'; g.lineWidth = 3; g.font = '700 ' + Math.round(11 * k) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.strokeText(m.label, mx, mz - R0 - 5 * k); g.fillText(m.label, mx, mz - R0 - 5 * k); } }
    }
    // Kael: seta apontando para onde ele olha
    const hx = chr.pos.x * ppm + ox, hz = chr.pos.y * ppm + oz, fx = chr.facing.x, fz = chr.facing.y, sz2 = (full ? 8 : 7) * k;
    g.fillStyle = '#e8663a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * k; g.beginPath();
    g.moveTo(hx + fx * sz2 * 1.3, hz + fz * sz2 * 1.3); g.lineTo(hx - fx * sz2 * 0.8 - fz * sz2 * 0.7, hz - fz * sz2 * 0.8 + fx * sz2 * 0.7); g.lineTo(hx - fx * sz2 * 0.8 + fz * sz2 * 0.7, hz - fz * sz2 * 0.8 - fx * sz2 * 0.7); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(224,218,203,.9)'; g.font = '700 ' + Math.round(11 * k) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('N', w / 2, 12 * k);
  }
  const mmCv = $('minimap'), mmG = mmCv.getContext('2d'), prefs = { minimap: true, fps: true };
  let mmT = 0, mmSized = 0;
  function drawMinimap(dt) {
    if (!prefs.minimap) return;
    mmT += dt; if (mmT < 0.2) return; mmT = 0;
    const kk = Math.min(2, W.devicePixelRatio || 1), px = Math.round(mmCv.clientWidth * kk);
    if (px > 8 && px !== mmSized) { mmSized = px; mmCv.width = px; mmCv.height = px; }
    drawView(mmG, mmCv.width, mmCv.height, chr.pos.x, chr.pos.y, mmCv.width / (2 * mm.r), false, kk);
  }
  const zoomMini = (f) => { mm.r = clamp(mm.r * f, MM_MIN, MM_MAX); prefs.mmr = Math.round(mm.r); savePrefs(); mmT = 1; $('mmIn').disabled = mm.r <= MM_MIN + 0.5; $('mmOut').disabled = mm.r >= MM_MAX - 0.5; };
  const mapCv = $('mapCanvas'), mapG = mapCv.getContext('2d'), mapView = { cx: 0, cz: 0, z: 0.8 }; // z = pixels CSS por metro
  let mapDirty = false;
  const dprK = () => Math.min(2, W.devicePixelRatio || 1);
  function drawMap() {
    mapDirty = false;
    const k = dprK(), w = Math.round(mapCv.clientWidth * k), h = Math.round(mapCv.clientHeight * k);
    if (w < 8 || h < 8) return;
    if (mapCv.width !== w || mapCv.height !== h) { mapCv.width = w; mapCv.height = h; }
    drawView(mapG, w, h, mapView.cx, mapView.cz, mapView.z * k, true, k);
  }
  function mapInfo() { const n = MARKERS.filter((m) => STRUCT_CATS.has(m.categoria) && WS.found.has(m.id)).length; $('mapInfo').innerHTML = `<span>${esc(regionName(regionAt(chr.pos.x, chr.pos.y)))} &middot; ${esc(biomeName(chr.pos.x, chr.pos.y))}</span><span>posição ${Math.round(chr.pos.x)}, ${Math.round(chr.pos.y)}</span><span><b>${n}</b> de ${STRUCT_TOTAL} locais</span>`; }
  // ---- painel lateral: detalhe do marcador, filtros/legenda e lista de marcadores visíveis ----
  function iconCanvas(cat, px) { return `<canvas class="mic" data-ic="${cat}" width="${px * 2}" height="${px * 2}" style="width:${px}px;height:${px}px" aria-hidden="true"></canvas>`; }
  function paintIcons(root) { for (const c of root.querySelectorAll('canvas[data-ic]')) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); drawIcon(g, c.dataset.ic, c.width / 2, c.height / 2, c.width * 0.34); } }
  function renderMapFilters() {
    const box = $('mapFilters');
    box.innerHTML = WM.CATEGORIES.map((c) => `<button type="button" class="mfil" data-mcat="${c}" aria-pressed="${mapFilters.has(c)}">${iconCanvas(c, 24)}<span>${WM.CATEGORY_LABEL[c]}</span><i class="mtg" aria-hidden="true"></i></button>`).join('');
    paintIcons(box);
  }
  function renderMapList() {
    const box = $('mapList'), hp = hero2(), arr = lastVis.filter((e) => !e.dica && !e.aproximado).sort((a, b) => Math.hypot(a.marker.x - hp.x, a.marker.z - hp.z) - Math.hypot(b.marker.x - hp.x, b.marker.z - hp.z)).slice(0, 40);
    box.innerHTML = arr.length ? arr.map((e) => `<button type="button" class="mli" data-msel="${esc(e.marker.id)}" aria-pressed="${mapSel === e.marker.id}">${iconCanvas(e.categoria, 20)}<span>${esc(e.nome)}<small>${WM.CATEGORY_LABEL[e.categoria]} &middot; ${Math.round(Math.hypot(e.marker.x - hp.x, e.marker.z - hp.z))} m</small></span></button>`).join('') : '<p class="sm">Nenhum marcador conhecido com estes filtros. Explore o mundo para descobrir locais.</p>';
    paintIcons(box);
  }
  function selMarker(id) { // entrada do marcador selecionado (visível agora) ou, para a missão rastreada, o marcador sintético
    if (!id) return null;
    const e = lastVis.find((x) => x.marker.id === id); if (e) return e;
    if (id.startsWith('QT:')) { const q = qMarkers.find((m) => 'QT:' + m.questId === id); if (q) return { marker: { id, categoria: 'missao', nome: q.label, x: q.x, z: q.z, regiao: regionAt(q.x, q.z), descricao: 'Missão acompanhada: o diário indica este local.', perigo: null, provisorio: false, tipo: 'rastreada', quest: q.questId, ref: id }, dica: false, aproximado: false, nome: q.label, categoria: 'missao' }; }
    return null;
  }
  function renderMapDet() {
    const box = $('mapDet'), e = selMarker(mapSel), close = '<button class="btn shclose" type="button" data-mapdetclose aria-label="Fechar detalhes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
    if (!e) { mapSel = null; box.classList.remove('open'); box.innerHTML = '<p class="sm mhint">Toque ou clique num marcador para ver nome, região, distância e estado de descoberta.</p>'; return; }
    const m = e.marker, hp = hero2();
    if (e.dica) { box.innerHTML = close + `<h3 class="mdn">Local desconhecido</h3><dl class="dgrid"><dt>Distância</dt><dd>${Math.round(Math.hypot(m.x - hp.x, m.z - hp.z))} m</dd><dt>Estado</dt><dd>Algo foi percebido ao longe</dd></dl><p class="sm">Aproxime-se (cerca de ${WM.DETECT_STRUCT} m) para descobrir o que há aqui.</p>`; box.classList.add('open'); return; }
    const d = WM.markerDetail(WS, m, hp, prog.level, MARKERS), reg = WM.regionInfo(d.regiao);
    const per = d.perigo != null ? `nível ${d.perigo}${d.perigoRotulo ? ' (' + d.perigoRotulo + ')' : ''}` : 'desconhecido';
    box.innerHTML = close + `<div class="mdh">${iconCanvas(d.categoria, 30)}<h3 class="mdn">${esc(d.nome)}</h3></div><dl class="dgrid"><dt>Categoria</dt><dd>${esc(d.categoriaNome)}</dd><dt>Região</dt><dd>${esc(regionName(d.regiao))}</dd>${reg ? `<dt>Terreno</dt><dd>${esc(d.terreno || '')}</dd>` : ''}<dt>Distância</dt><dd>${e.aproximado ? '~' : ''}${d.distancia} m</dd><dt>Estado</dt><dd>${esc(d.estado)}</dd><dt>Perigo</dt><dd>${esc(per)}</dd></dl>${d.descricao ? `<p class="mdd">${esc(d.descricao)}</p>` : ''}${d.provisorio ? '<p class="sm">Posição provisória: o jogo ainda não fixa este local no terreno.</p>' : ''}<div class="dact"><button class="btn" type="button" data-mapfocus>Centralizar neste local</button></div>`;
    paintIcons(box); box.classList.add('open');
  }
  const syncSheets = () => { const mn = document.querySelector('#mapPanel .mapmain'), d = $('mapDet').classList.contains('open'), f = $('mapFilt').classList.contains('open'); mn.classList.toggle('sheet', d || f); mn.classList.toggle('filt', f); };
  function selectMarker(id) { mapSel = id || null; mapDirty = true; drawMap(); renderMapDet(); renderMapList(); syncSheets(); }
  function openMapView() {
    revealAround(true); mapView.cx = chr.pos.x; mapView.cz = chr.pos.y; mapSel = null; $('mapDet').classList.remove('open'); $('mapFilt').classList.remove('open'); $('mapFiltBtn').setAttribute('aria-expanded', 'false'); syncSheets();
    mapInfo(); renderMapFilters(); mapDirty = true; drawMap(); renderMapDet(); renderMapList(); requestAnimationFrame(() => { mapDirty = true; });
  }
  const saveMapFilters = () => { prefs.mapf = WM.serializeFilters(mapFilters); savePrefs(); mapDirty = true; mmT = 1; };
  const zoomMap = (f) => { mapView.z = clamp(mapView.z * f, 0.12, 5); mapDirty = true; };
  $('mapIn').addEventListener('click', () => zoomMap(1.4)); $('mapOut').addEventListener('click', () => zoomMap(1 / 1.4));
  $('mapCenter').addEventListener('click', () => { mapView.cx = chr.pos.x; mapView.cz = chr.pos.y; mapDirty = true; });
  $('mmIn').addEventListener('click', (e) => { e.stopPropagation(); zoomMini(1 / 1.3); }); $('mmOut').addEventListener('click', (e) => { e.stopPropagation(); zoomMini(1.3); });
  $('mapFiltBtn').addEventListener('click', () => { const s = $('mapFilt'), on = !s.classList.contains('open'); s.classList.toggle('open', on); $('mapFiltBtn').setAttribute('aria-expanded', String(on)); if (on) { $('mapDet').classList.remove('open'); renderMapList(); } syncSheets(); });
  $('mapFilt').addEventListener('click', (e) => {
    const c = e.target.closest('[data-mcat]'), s = e.target.closest('[data-msel]'), a = e.target.closest('[data-mall]');
    if (c) { WM.toggleFilter(mapFilters, c.dataset.mcat); saveMapFilters(); renderMapFilters(); drawMap(); renderMapDet(); renderMapList(); syncSheets(); const nb = $('mapFilters').querySelector(`[data-mcat="${c.dataset.mcat}"]`); if (nb) nb.focus(); }
    else if (a) { mapFilters = a.dataset.mall === 'on' ? WM.createFilters() : new Set(); saveMapFilters(); renderMapFilters(); drawMap(); renderMapDet(); renderMapList(); syncSheets(); }
    else if (s) { const m = MK_BY_ID.get(s.dataset.msel) || (lastVis.find((x) => x.marker.id === s.dataset.msel) || {}).marker; if (m) { mapView.cx = m.x; mapView.cz = m.z; } selectMarker(s.dataset.msel); if (matchMedia('(max-width:760px),(max-height:560px) and (pointer:coarse)').matches) { $('mapFilt').classList.remove('open'); syncSheets(); } }
    else if (e.target.closest('[data-mapfiltclose]')) { $('mapFilt').classList.remove('open'); $('mapFiltBtn').setAttribute('aria-expanded', 'false'); syncSheets(); }
  });
  $('mapDet').addEventListener('click', (e) => {
    if (e.target.closest('[data-mapdetclose]')) { selectMarker(null); return; }
    if (e.target.closest('[data-mapfocus]')) { const en = selMarker(mapSel); if (en) { mapView.cx = en.marker.x; mapView.cz = en.marker.z; mapDirty = true; } }
  });
  mapCv.addEventListener('wheel', (e) => { e.preventDefault(); zoomMap(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  // arrastar (1 dedo/mouse), pinça (2 dedos) e toque curto para selecionar um marcador
  const ptrs = new Map(); let pinch0 = null, tap = null;
  mapCv.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { mapCv.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
    if (ptrs.size === 1) tap = { moved: 0 }; else { tap = null; const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: mapView.z }; }
  });
  mapCv.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { if (tap) tap.moved += Math.abs(dx) + Math.abs(dy); mapView.cx -= dx / mapView.z; mapView.cz -= dy / mapView.z; mapDirty = true; }
    else if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; mapView.z = clamp(pinch0.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d), 0.12, 5); mapDirty = true; }
  });
  function mapPick(clientX, clientY) {
    const r = mapCv.getBoundingClientRect(), k = mapCv.width / r.width, px = (clientX - r.left) * k, py = (clientY - r.top) * k, tol = (matchMedia('(pointer:coarse)').matches ? 20 : 12) * dprK();
    let best = null, bd = 1e9; for (const h of hits) { const d = Math.hypot(h.x - px, h.y - py); if (d <= Math.max(h.r, tol) && d <= bd) { bd = d; best = h; } }
    selectMarker(best ? best.id : null);
  }
  const mapUp = (e) => { if (!ptrs.has(e.pointerId)) return; if (e.type === 'pointerup' && ptrs.size === 1 && tap && tap.moved < 8) mapPick(e.clientX, e.clientY); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null; if (!ptrs.size) tap = null; };
  mapCv.addEventListener('pointerup', mapUp); mapCv.addEventListener('pointercancel', mapUp);
  mapCv.addEventListener('keydown', (e) => { const st = 60 / mapView.z; if (e.key === 'ArrowLeft') mapView.cx -= st; else if (e.key === 'ArrowRight') mapView.cx += st; else if (e.key === 'ArrowUp') mapView.cz -= st; else if (e.key === 'ArrowDown') mapView.cz += st; else if (e.key === '+' || e.key === '=') zoomMap(1.4); else if (e.key === '-') zoomMap(1 / 1.4); else if (e.key === 'c' || e.key === '0') { mapView.cx = chr.pos.x; mapView.cz = chr.pos.y; } else return; e.preventDefault(); mapDirty = true; });
  W.addEventListener('resize', () => { if (panel === 'map') mapDirty = true; });
  // preferências de interface (minimapa e FPS na tela), guardadas à parte do save
  const PREFS_KEY = 'aeth3d:prefs';
  function applyPrefs() { $('mmw').hidden = !prefs.minimap; $('fps').hidden = !prefs.fps; $('mMini').checked = prefs.minimap; $('mFps').checked = prefs.fps; $('mPixel').checked = pixelArt; if (prefs.minimap) { mmT = 1; } }
  try { Object.assign(prefs, JSON.parse(adapter.getItem(PREFS_KEY) || '{}')); } catch (_) { /* padrão */ }
  if (typeof prefs.pixel === 'boolean') pixelArt = prefs.pixel;
  if (prefs.fp === true) { firstPerson = true; $('povBtn').setAttribute('aria-pressed', 'true'); } // padrão: resolução cheia; o menu guarda a escolha
  const savePrefs = () => { try { adapter.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) { /* ok */ } };
  if (typeof prefs.mapf === 'string') mapFilters = WM.restoreFilters(prefs.mapf);
  if (Number.isFinite(prefs.mmr)) mm.r = clamp(prefs.mmr, MM_MIN, MM_MAX);
  zoomMini(1);
  $('mMini').addEventListener('change', (e) => { prefs.minimap = e.target.checked; applyPrefs(); savePrefs(); });
  $('mFps').addEventListener('change', (e) => { prefs.fps = e.target.checked; applyPrefs(); savePrefs(); });
  $('mPixel').addEventListener('change', (e) => { pixelArt = e.target.checked; prefs.pixel = pixelArt; savePrefs(); resize(); applyPrefs(); });

  // ---------- inicialização ----------
  function start() {
    try {
      resize(); W.addEventListener('resize', resize);
      applyQuality(false);
      streamChunks(true, 1e9);
      $('loading').hidden = true; $('lvl').textContent = 'Nv ' + hero.level;
      Ui.applyStackDefaults(data); // poção/comida/material empilham no jogo 3D (data/items.json só marca 4 itens; regra em src/inventoryUi.js)
      Inv.addItem(inv, 'ITEM_POCAO_DE_VIDA_SIMPLES', 3, data); Inv.addItem(inv, 'ITEM_RUSTY_KNIFE', 1, data); if (!equipment.main_hand) equipment.main_hand = STAFF_ID; wallet.copper = 30; // kit inicial (provisório do protótipo): 3 poções, Faca Enferrujada (sem requisito; equipe pelo inventário) e 30 de cobre
      buildInvTabs(); savedSig = stateSig();
      applyUnlocks(false); applyPrefs(); revealAround(true, true); updateTracker();
      updateHud(0.1); $('hud').hidden = false; // vida, mana, estamina e XP já preenchidas antes de mostrar a HUD
      paused = false; canvas.focus({ preventScroll: true });
      last = performance.now(); requestAnimationFrame(frame);
    } catch (err) {
      const msg = 'Erro ao iniciar o mundo 3D: ' + (err && err.message ? err.message : err);
      if (W.AETH_FATAL) W.AETH_FATAL(msg); else showNoGL(msg);
      if (W.console) console.error(err);
    }
  }
  // Diagnóstico visível (faixa no topo, toque livre): atualiza por setInterval, então mostra se o JS roda mesmo sem frames.
  const dbgEl = document.getElementById('dbg');
  const diagTick = () => {
    if (!dbgEl) return;
    let gl = 'ok';
    try { const c = renderer.getContext(); gl = c.isContextLost() ? 'CONTEXTO PERDIDO' : c.drawingBufferWidth + 'x' + c.drawingBufferHeight; } catch (e) { gl = 'erro: ' + (e && e.message); }
    // Só aparece quando ajuda: ?debug na URL, erro capturado ou nenhum frame entregue após 4 s (caso do Android com arquivo antigo/compositor parado).
    const want = /[?&]debug\b/.test(W.location.search || '') || !!W.AETH_LAST_ERR || (rafTicks === 0 && performance.now() > 4000);
    dbgEl.hidden = !want; if (!want) return;
    dbgEl.textContent = 'build ' + W.AETH_BUILD + ' | webgl' + (renderer.capabilities && renderer.capabilities.isWebGL2 ? '2' : '1') + ' ' + gl + ' | frames ' + rafTicks + ' | erro ' + (W.AETH_LAST_ERR || '-') + ' | ' + Math.round(performance.now() / 1000) + 's';
  };
  setInterval(diagTick, 500);
  renderer.getContext().canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); showNoGL('O contexto gráfico foi perdido. Recarregue a página.'); });

  // API de depuração/teste (também usada pelo Playwright).
  W.AETH3D = {
    ok: true, THREE, data, hero, chr, cam, env, anim, kael, mons, chunks, killed, particles, renderer, scene, camera, floaters, faunaList, npcs, drops, STRUCTS,
    get prog() { return prog; }, get inv() { return inv; }, equipment, Ui, heroDef, stateSig, isDirty, showTitle, requestExit, invAct, setCat, selectCell, get invCat() { return invCat; }, get wallet() { return wallet; }, get qlog() { return qlog; }, get panel() { return panel; }, get itx() { return itx; },
    get unlocked() { return unlocked; }, explored, knownStructs, visitedRegions, WM, WS, MARKERS, mm, get mapFilters() { return mapFilters; }, get mapSel() { return mapSel; }, visibleNow, selectMarker, mapPick, drawMap, renderMapDet, saveMapFilters, setMapFilters(f) { mapFilters = f; saveMapFilters(); }, mapHits: hits, newItems, toast, toastItem, applyUnlocks, revealAround, regionAt, biomeName, mapView, prefs, get hotIds() { return hotIds; }, get loadout() { return loadout; }, openGrimorio: () => openPanel('spell'), QJ, jcat, journalEvent, journalAccept, journalTrack, journalSync, updateTracker, get qMarkers() { return qMarkers; },
    openPanel, closePanel, doInteract, openNpc, spawnFauna, grantXp, addDrop, killMonster, structPos(id) { const s = STRUCT_BY_ID.get(id); return s ? { x: s.x, z: s.z } : null; },
    get now() { return now; }, get quality() { return qState; }, get dead() { return dead; }, get paused() { return paused; }, get focus() { return focus; },
    cast: castSlot, attack, save: saveNow, load: loadNow, setMenu, groundY, spawnNear(id, d) { const a = cam.yaw; const x = chr.pos.x + Math.cos(a) * d, z = chr.pos.y + Math.sin(a) * d; const m = spawnMonster(id, x, z, null, null); return m; },
    setHour(h) { timeLock = h; }, setWeather(w) { forcedWeather = w || null; }, teleport(x, z) { chr.pos = { x, y: z }; hero.pos = chr.pos; cam.focus = { x, y: z }; streamChunks(true, 1e9); }, setYaw(y) { camYaw = y; cam.yaw = y; },
    dashState: dash, stam, canvas, setStamina(v) { stam.cur = v; stam.idle = 0; }, fallStats, stats() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles, chunks: chunks.size, mons: mons.length, particles: particles.n, fps: fpsShown, pr: prCur, profile: qState.profile, geoms: i.memory.geometries, tex: i.memory.textures, sim: +perf.sim.toFixed(2), render: +perf.render.toFixed(2), chunkMs: +perf.chunkMax.toFixed(1), w: canvas.width, h: canvas.height }; },
    set camDebug(v) { camDebug = v; }, perf, dr, get pr() { return prCur; }, setPR(v) { prCur = v; resize(); }, resetPerf() { perf.chunkMax = 0; }, applyQuality,
  };
  start();
})();
