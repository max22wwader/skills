'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const htmlPath = path.join(root, 'web', 'aethelgard.html');
let build;
function ensureBuild() {
  if (!build) {
    build = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-web.js')], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(build.status, 0, 'build-web falhou: ' + build.stderr);
  }
  return fs.readFileSync(htmlPath, 'utf8');
}
function scripts(html) { return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]); }

test('web: build gera HTML único com banco embutido e sem URLs externas', () => {
  const html = ensureBuild();
  assert.ok(fs.existsSync(htmlPath));
  assert.ok(html.includes('AETH_BUNDLE'));
  // Só interessa a marcação (fora dos <script>): src=, href=, @import e url() não podem apontar para http(s).
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.match(/<script\b[^>]*>/i)[0]);
  assert.ok(!/\b(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(markup), 'src/href externo');
  assert.ok(!/@import\s+(?:url\()?["']?\s*(?:https?:)?\/\//i.test(markup), '@import externo');
  assert.ok(!/url\(\s*["']?\s*(?:https?:)?\/\//i.test(markup), 'url() externo');
  assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(markup), 'script externo');
});

test('web: JS embutido executa em ambiente simulado; castSpell igual ao motor de src/', () => {
  const html = ensureBuild();
  const code = scripts(html).join('\n');
  const fakeEl = () => new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? fakeEl() : k === 'value' ? '1' : fakeEl()),
    set: () => true, apply: () => fakeEl(),
  });
  const win = {};
  const ctx = vm.createContext({
    window: win, document: { getElementById: fakeEl, createElement: fakeEl, querySelectorAll: () => [], addEventListener() {} },
    performance: { now: () => 0 }, setInterval() { return 0; }, setTimeout() { return 0; }, console,
  });
  let uiError = null;
  try { vm.runInContext(code, ctx); } catch (e) { uiError = e; } // a UI pode reclamar do DOM falso; o importante são os módulos
  assert.ok(win.AETH_BUNDLE && typeof win.require === 'function', 'bundle/require não definidos' + (uiError ? ': ' + uiError.message : ''));
  const Cb = win.require('combat');
  assert.strictEqual(typeof Cb.castSpell, 'function');

  const { loadData } = require('../src/dataLoader');
  const C = require('../src/combat');
  const ref = loadData();
  const t = win.AETH_BUNDLE.tables, meta = win.AETH_BUNDLE.meta, asMap = (o) => new Map(Object.entries(o));
  const bd = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { mastery_grades: Object.keys(t.mastery_grades).sort().map((k) => t.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale },
    },
  };
  const mk = () => ({ stats: { magic: 100, hp: 1000 }, hp: 1000, mana: 500, mastery: {}, cooldowns: {}, rng: () => 0.99 });
  for (const [mid, sid] of [['MOB_001', 'SPELL_001'], ['BOSS_002', 'SPELL_002']]) {
    const a = C.castSpell(ref, mk(), ref.maps.spells.get(sid), C.spawnMonster(ref, mid), 0);
    const b = Cb.castSpell(bd, mk(), bd.maps.spells.get(sid), Cb.spawnMonster(bd, mid), 0);
    assert.ok(a.ok, 'cenário de referência deve ser válido');
    assert.strictEqual(b.damage, a.damage);
    assert.strictEqual(b.ok, a.ok);
  }
});

let pw = null;
try { pw = require('playwright'); } catch (e) { /* sem playwright */ }

async function withPage(fn) {
  ensureBuild();
  const browser = await pw.chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto('file://' + htmlPath);
    await page.waitForFunction(() => document.querySelectorAll('[data-spell]').length > 0);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
const mhp = (page) => page.evaluate(() => parseInt(document.querySelector('#mhp').textContent, 10));
async function attack(page) {
  if (await page.$('#attack')) await page.click('#attack'); // fallback abaixo se o id ainda não existir
  else { process.stderr.write('AVISO: #attack ausente, usando texto "Atacar"\n'); await page.getByRole('button', { name: /Atacar/ }).first().click(); }
}
async function pickSetup(page) {
  await page.selectOption('#monster', 'BOSS_002');
  await page.selectOption('#weapon', 'ITEM_IRON_SWORD');
}
const opts = pw ? {} : { skip: 'playwright não instalado' };

test('web/navegador: ataque, magias e log', opts, async () => {
  await withPage(async (page) => {
    await pickSetup(page);
    const before = await mhp(page);
    await attack(page);
    await page.waitForFunction((b) => parseInt(document.querySelector('#mhp').textContent, 10) < b, before);
    const afterAtk = await mhp(page);
    await page.click('[data-spell=SPELL_002]');
    await page.click('[data-spell=SPELL_003]');
    await page.waitForFunction(() => document.querySelector('#log').textContent.includes('Congelamento Profundo'));
    assert.ok(await mhp(page) < afterAtk, 'mhp deveria diminuir após magias');
    assert.ok(/\d+\/\d+/.test(await page.textContent('#hp')) && /\d+\/\d+/.test(await page.textContent('#mp')));
  });
});

test('web/navegador: domínio 1 desabilita magias de grau maior', opts, async () => {
  await withPage(async (page) => {
    await page.selectOption('#mastery', '1');
    const r = await page.evaluate(() => [...document.querySelectorAll('[data-spell]')].map((b) => b.disabled));
    assert.ok(r.some((d) => d), 'alguma magia deveria ficar desabilitada');
    assert.ok(r.some((d) => !d), 'magias de grau 1 deveriam seguir habilitadas');
    await page.selectOption('#mastery', '7');
    await page.waitForFunction(() => [...document.querySelectorAll('[data-spell]')].some((b) => !b.disabled));
  });
});

test('web/navegador: #respawn restaura herói e monstro', opts, async () => {
  await withPage(async (page) => {
    await pickSetup(page);
    const full = await page.evaluate(() => document.querySelector('#mhp').textContent.split('/')[1]);
    await attack(page);
    await page.waitForFunction((f) => parseInt(document.querySelector('#mhp').textContent, 10) < +f, full);
    await page.click('#respawn');
    await page.waitForFunction((f) => document.querySelector('#mhp').textContent === f + '/' + f, full);
  });
});

test('regressão web: ataque/magia contra monstro morto avisa "Sem alvo vivo"', opts, async () => {
  await withPage(async (page) => {
    await page.selectOption('#mastery', '7');
    await page.selectOption('#monster', 'MOB_001');
    await page.selectOption('#weapon', 'ITEM_IRON_SWORD');
    for (let i = 0; i < 200 && (await mhp(page)) > 0; i++) {
      await attack(page);
      await page.evaluate(() => { for (const b of document.querySelectorAll('[data-spell]')) if (!b.disabled) b.click(); });
    }
    assert.strictEqual(await mhp(page), 0, 'monstro deveria morrer');
    await attack(page);
    await page.waitForFunction(() => document.querySelector('#log').textContent.includes('Sem alvo vivo'));
  });
});

test('atributos oficiais no protótipo 2D e no 3D (resistance/perception, sem endurance/charisma)', () => {
  const fs = require('fs'), path = require('path');
  const { ATTRIBUTES } = require('../src/progression');
  for (const f of ['web/aethelgard.html', 'web/main.js', 'web3d/main3d.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/endurance|charisma/.test(src), f + ' ainda tem endurance/charisma');
    if (f.startsWith('web/')) assert.ok(src.includes("'resistance', 'perception'"), f + ' usa resistance/perception');
  }
  assert.ok(ATTRIBUTES.includes('resistance') && ATTRIBUTES.includes('perception'));
});
