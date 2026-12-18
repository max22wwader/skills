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
