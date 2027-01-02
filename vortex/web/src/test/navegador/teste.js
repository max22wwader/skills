// Joga a pagina pronta num Chromium de verdade. Uso: node teste.js pagina.html pasta-das-fotos [parte]
const { chromium, devices } = require('playwright');
const [page, shots, only] = process.argv.slice(2);
let failed = 0, passed = 0;
const ok = (n, c, d = '') => { c ? passed++ : failed++; console.log((c ? 'ok    ' : 'FALHA ') + n + (c ? '' : ' ' + JSON.stringify(d))); };
const info = p => p.evaluate(() => VORTEX.info()), wait = ms => new Promise(r => setTimeout(r, ms));
/** Guarda antes de abrir o jogo, por outra pagina: mexer no localStorage em addInitScript faz o Chromium trocar de armazem ao recarregar. */
async function keep(p, o) {
  await p.goto('file://' + __filename);
  await p.evaluate(o => { for (const k in o) if (!localStorage.getItem('vortex.' + k)) localStorage.setItem('vortex.' + k, o[k]); }, o);
}
async function open(b, cfg, opt = {}, query = '') {
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, ...opt }), p = await c.newPage();
  p.bad = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && !/ReadPixels|GPU stall|willReadFrequently/.test(m.text())) p.bad.push(m.text().slice(0, 300)); });
  p.on('pageerror', e => p.bad.push(e.message + (e.stack || '').slice(0, 200)));
  if (cfg) await keep(p, { cfg: JSON.stringify({ sens: 11, vol: 70, nit: 0, ...cfg }) });
  await p.goto('file://' + page + query);
  await p.waitForFunction(() => window.VORTEX, null, { timeout: 30000 });
  return p;
}
async function create(p, seed, mode) {
  await p.click('#abreNovo');
  await p.fill('#semente', seed);
  await p.selectOption('#modo', mode);
  await p.click('#novo');
  await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 40000 });
}
const until = (p, f, a, t = 10000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false);
/** Fala no ritmo que o servidor aceita: cada mensagem pesa 1 s e ele recusa acima de 5 s acumulados. */
async function say(p, ...l) {
  for (const t of l) {
    const now = Date.now();
    p.heat = Math.max(p.heat || 0, now);
    if (p.heat - now > 3000) await wait(p.heat - now - 3000);
    p.heat += 1300;
    await p.evaluate(t => VORTEX.say(t), t);
  }
}
const go = (p, x, y, z) => say(p, `/tp ${x} ${y} ${z}`);
const has = (p, k, n = 1, t) => until(p, ([k, n]) => VORTEX.info().bag.vagas.slice(0, 36).reduce((s, v) => s + (v && VORTEX.items[v[0]].k === k ? v[1] : 0), 0) >= n, [k, n], t);
const grab = p => p.mouse.click(480, 270).then(() => until(p, () => document.pointerLockElement));
/** Seleciona a vaga da barra que tem o item. */
const wield = (p, k) => p.evaluate(k => { const i = VORTEX.info().bar.findIndex(s => s && s.k === k); VORTEX.V.select(i); return i; }, k);
const cell = (p, k) => p.evaluate(k => VORTEX.info().bag.vagas.findIndex(v => v && VORTEX.items[v[0]].k === k), k);
/** Plataforma limpa no alto: nada em volta atrapalha a mira. */
async function platform(p) {
  await p.evaluate(() => VORTEX.look(0, 60));
  const q = (await info(p)).pos;
  await say(p, '/modo 1', '/dificuldade 0');
  await p.evaluate(() => VORTEX.V.fly(true));
  await go(p, Math.floor(q[0]) + .5, 150, Math.floor(q[2]) + .5);
  await until(p, () => VORTEX.info().pos[1] > 140);
}
/** Um em cada direcao: uma arvore ou barranco nao pode prender todos. */
async function summon(p, k) {
  for (const a of [0, 90, 180, 270]) { await p.evaluate(a => VORTEX.look(a, 0), a); await wait(200); await say(p, '/invocar ' + k); await wait(150); }
}
async function craft(p, k) {
  await p.fill('#busca', '');
  await p.evaluate(k => { const r = VORTEX.recipes.find(r => VORTEX.items[r.s[0]].k === k), b = document.querySelector(`#lado [data-r="${r.id}"]`); b.scrollIntoView({ block: 'center' }); b.click(); }, k);
  await p.locator('#receita button').first().click();
}

/** Anda ate a mascate mais perto e abre a conversa. */
async function chat(p) {
  await grab(p);
  for (let i = 0; i < 40 && (await info(p)).screen !== 9; i++) {
    const d = await p.evaluate(() => {
      const i = VORTEX.info(), e = i.beings.filter(e => e.k === 'npc_mascate').sort((a, b) => a.d - b.d)[0];
      if (!e) return 99;
      const dx = e.x - i.pos[0], dy = e.y + 1.2 - i.pos[1] - 1.6, dz = e.z - i.pos[2];
      VORTEX.look(Math.atan2(-dx, dz) * 180 / Math.PI, -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI);
      return e.d;
    });
    if (d > 2.6) { await p.keyboard.down('KeyW'); await p.keyboard.down('Space'); } else { await p.keyboard.up('KeyW'); await p.keyboard.up('Space'); }
    if (d < 3.6) await p.mouse.click(480, 270, { button: 'right', delay: 70 });
    await wait(150);
  }
  await p.keyboard.up('KeyW'); await p.keyboard.up('Space');
  await until(p, () => !document.pointerLockElement); await wait(300);
}

const parts = {
  async nitidez(b) {
    const p = await open(b, { q: 0, r: 4, nit: 1 });
    // decisoes, com quadros por segundo inventados
    const run = (l, st = {}) => p.evaluate(([l, st]) => { const c = VORTEX.crisp; Object.assign(c, { k: 1, was: 0, rest: 0, hold: 12 }, st); const o = []; for (const f of l) { VORTEX.crispStep(f, 1.5); o.push(+c.k.toFixed(3)); } return o; }, [l, st]);
    const same = (a, k) => a.every(x => x === k);
    ok('60 quadros nao mexe', same(await run([60, 60, 60]), 1));
    ok('144 quadros nao mexe', same(await run([144, 144]), 1));
    ok('50 quadros nao mexe', same(await run([50, 50, 50]), 1));
    let o = await run([30, 40, 50, 50]);
    ok('lento baixa aos poucos', o[0] < 1 && o[1] < o[0] && o[3] === o[2], o);
    ok('nunca abaixo da metade', (await run([5, 8, 12, 16, 20, 25, 30, 34])).every(x => x >= .5));
    o = await run([30, 30.5, 30, 30]);
    ok('se nao adianta, devolve a nitidez e espera', o[0] < 1 && same(o.slice(1), 1), o);
    o = await run([60, 60, 60], { k: .7 });
    ok('com folga sobe', o[0] > .7, o);
    o = await run([60, 40, 60, 60], { k: .7 });
    ok('se subir pesa, volta e espera mais', o[0] === .8 && same(o.slice(1), .7) && await p.evaluate(() => VORTEX.crisp.hold) === 24, o);
    await create(p, '7', 'criar');
    // o teste acima deixou a escala em .7: o tamanho cheio so vale depois do quadro que aplica a nova
    const [low, s0] = await p.evaluate(async () => {
      const a = VORTEX.size();
      for (let i = 0; i < 300 && VORTEX.size()[0] <= a[0]; i++) { Object.assign(VORTEX.crisp, { k: 1, was: 0, rest: 0, t: 0, n: 0 }); await new Promise(requestAnimationFrame); }
      return [a, VORTEX.size()];
    });
    ok('escala 1 desenha no tamanho cheio', Math.abs(low[0] / s0[0] - .7) < .01, [low, s0]);
    ok('na pagina lenta a cena encolhe', await until(p, a => VORTEX.size()[0] < a[0] * .95, s0, 20000), s0);
    const s1 = await p.evaluate(() => VORTEX.size());
    ok('e a tela mantem o tamanho', s1[2] === s0[2] && s1[3] === s0[3], s1);
    await p.screenshot({ path: shots + '/nitidez.png' });
    await p.evaluate(() => { const e = document.getElementById('nitidez'); e.checked = false; e.dispatchEvent(new Event('change')); });
    ok('desligar volta ao cheio', await until(p, a => VORTEX.size()[0] === a[0], s0));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async interface(b) {
    const p = await open(b, { q: 1, r: 4 });
    await wait(700);
    await p.screenshot({ path: shots + '/inicio.png' });
    const seen = i => p.isVisible(i);
    ok('tela inicial com os botoes', await seen('#joga') && await seen('#abreMundos') && await seen('#abreConfigMenu') && !await seen('#lista'));
    ok('sem mundo, Jogar leva a criar', (await p.textContent('#jogaOnde')).includes('Criar'));
    await p.click('#joga'); ok('abre a folha de criar', await seen('#semente'));
    await p.keyboard.press('Escape'); ok('Esc volta ao inicio', await seen('#joga'));
    await p.click('[data-vai=feitos]'); ok('conquistas listadas', await p.locator('#feitosLista .item').count() > 9);
    await p.locator('#feitos button').click();
    await p.click('[data-vai=ajuda]'); ok('ajuda mostra as teclas', (await p.textContent('#ajudaTexto')).includes('W'));
    await p.locator('#ajuda button').click();
    // configuracoes
    const tab = n => p.locator('#configAbas button', { hasText: n }).click();
    const set = (i, v) => p.evaluate(([i, v]) => { const e = document.getElementById(i); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }, [i, v]);
    await p.click('#abreConfigMenu');
    await p.click('[data-tecla=KeyE]'); await p.keyboard.press('KeyR');
    ok('tecla trocada', await p.textContent('[data-tecla=KeyE]') === 'R');
    await p.click('[data-tecla=KeyW]'); await p.keyboard.press('KeyS');
    ok('tecla em uso troca de lugar', await p.textContent('[data-tecla=KeyW]') === 'S' && await p.textContent('[data-tecla=KeyS]') === 'W');
    await p.click('[data-tecla=KeyK]'); await p.keyboard.press('Escape');
    ok('Esc desiste da troca', await p.textContent('[data-tecla=KeyK]') === 'K' && await seen('#config'));
    await p.screenshot({ path: shots + '/config.png' });
    await p.click('#fechaConfig');
    await create(p, '7', 'explorar');
    await say(p, '/dificuldade 0', '/hora 5000');
    await until(p, () => VORTEX.info().sections > 20, null, 15000); await wait(1500);
    await p.screenshot({ path: shots + '/hud.png' });
    const over = await p.evaluate(() => { const l = ['tarefas', 'bussola', 'mini', 'base', 'mira'].map(i => [i, document.getElementById(i).getBoundingClientRect()]).filter(q => q[1].width); const bad = []; for (const [a, p] of l) for (const [b, q] of l) if (a < b && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad.push(a + '/' + b); return bad; });
    ok('nada do painel se sobrepoe', !over.length, over);
    ok('vida em numero', /^\d+/.test(await p.textContent('#vida')), await p.textContent('#vida'));
    await grab(p);
    await p.keyboard.press('KeyE'); await wait(200); ok('tecla antiga solta', (await info(p)).screen === null);
    await p.keyboard.press('KeyR'); ok('tecla nova abre a mochila', await until(p, () => VORTEX.info().screen === 'bolsa'));
    // personagem 3D
    await say(p, '/dar chapeu_couro', '/dar machado_ferro');
    const ink = () => p.evaluate(() => { const c = document.getElementById('figura'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m > 90) n++; h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; } return [n, h]; });
    await wait(900); const f1 = await ink(); await wait(700); const f2 = await ink();
    ok('personagem aparece na mochila', f1[0] > 2500, f1);
    ok('e gira', f1[1] !== f2[1]);
    await p.screenshot({ path: shots + '/mochila.png' });
    await p.keyboard.press('Escape'); await grab(p);
    // camera
    await p.evaluate(() => VORTEX.look(0, 10));
    await wait(500); const eye = await p.evaluate(() => VORTEX.frame());
    await p.keyboard.press('KeyV'); await wait(700);
    const back = await p.evaluate(() => VORTEX.frame());
    ok('V poe a camera atras', Math.hypot(back[0] - eye[0], back[2] - eye[2]) > .8, [eye, back]);
    ok('a mira some fora dos olhos', !await seen('#mira'));
    await p.screenshot({ path: shots + '/terceira.png' });
    await p.keyboard.press('KeyV'); await wait(300); await p.keyboard.press('KeyV'); await wait(300);
    ok('V volta aos olhos', await seen('#mira'));
    // cada opcao age
    const pitch = async () => { const a = await p.evaluate(() => VORTEX.look()[1]); await p.evaluate(() => VORTEX.turn(0, 50)); await wait(120); return await p.evaluate(() => VORTEX.look()[1]) - a; };
    await p.evaluate(() => VORTEX.look(0, 0)); const d1 = await pitch(); await set('c_inv', true); await p.evaluate(() => VORTEX.look(0, 0)); const d2 = await pitch();
    ok('inverter olhar', d1 > 0 && d2 < 0, [d1, d2]); await set('c_inv', false);
    const f0 = await p.evaluate(() => VORTEX.frame()[12]); await set('c_fov', 100); await wait(900); const f3 = await p.evaluate(() => VORTEX.frame()[12]);
    ok('campo de visao muda a cena', f3 !== f0, [f0, f3]); await set('c_fov', 75);
    for (const [i, e] of [['c_bus', '#bussola canvas'], ['c_mis', '#missao'], ['c_med', '#vida'], ['c_mira', '#mira']]) { const a = await seen(e); await set(i, false); const c = await seen(e); await set(i, true); ok('esconde ' + e, a && !c && await seen(e), [a, c]); }
    await set('c_mapa', -1); await wait(500); ok('esconde o minimapa', !await seen('#mini')); await set('c_mapa', 1);
    await set('c_fps', true); await wait(900); ok('mostra os quadros', /\d+ quadros/.test(await p.textContent('#quadros')));
    const w0 = await p.evaluate(() => document.getElementById('barra').getBoundingClientRect().width); await set('c_hud', 130); const w1 = await p.evaluate(() => document.getElementById('barra').getBoundingClientRect().width);
    ok('tamanho do painel', w1 > w0 * 1.2, [w0, w1]); await set('c_hud', 100);
    const px0 = await p.evaluate(() => VORTEX.size()[2]); await set('c_px', 2); await wait(300); ok('limite de resolucao nao passa da tela', await p.evaluate(() => VORTEX.size()[2]) === px0); await set('c_px', 0);
    await set('c_forte', true); await set('c_texto', true); await wait(200); await p.screenshot({ path: shots + '/contraste.png' }); await set('c_forte', false); await set('c_texto', false);
    // coleta avisa
    await say(p, '/dar pedra 7'); ok('item apanhado aparece', await until(p, () => /\+7 /.test(document.getElementById('colhe').textContent)));
    ok('e some depois', await until(p, () => !document.getElementById('colhe').childElementCount, null, 9000));
    await p.evaluate(() => document.exitPointerLock()); await until(p, () => !document.getElementById('pausado').classList.contains('oculto'), null, 3000);
    await p.screenshot({ path: shots + '/pausa.png' });
    await p.click('#abreConfig'); await tab('Acessibilidade'); await p.click('#c_padrao'); await tab('Controles');
    ok('padrao desfaz as teclas', await p.textContent('[data-tecla=KeyE]') === 'E');
    await p.keyboard.press('Escape'); ok('Esc fecha so as configuracoes', !await seen('#config') && await seen('#pausado'));
    await wait(200); await p.click('#sai');
    ok('Jogar oferece continuar', await until(p, () => /Continuar/.test(document.getElementById('jogaOnde').textContent)));
    await p.click('#abreMundos'); ok('mundo com retrato', await p.locator('.mundo img').count() === 1); await p.screenshot({ path: shots + '/mundos.png' });
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  async grade(b) {
    const p = await open(b, { q: 0, r: 3 });
    await create(p, '7', 'explorar');
    await say(p, '/dificuldade 0', '/dar tronco_ipe 6', '/dar galho 12', '/dar fibra 9'); await has(p, 'fibra', 9);
    const grid = () => p.evaluate(() => VORTEX.info().bag.grade.map(s => s && [VORTEX.items[s[0]].k, s[1]]));
    const put = (from, to, o = {}) => p.locator(`#bolsa [data-a="${from[0]}"][data-s="${from[1]}"]`).click(o).then(() => p.locator(`#bolsa [data-a="${to[0]}"][data-s="${to[1]}"]`).click(o));
    await p.keyboard.press('KeyE'); await until(p, () => VORTEX.info().screen === 'bolsa');
    ok('grade 3 por 3', await p.locator('#grade .vaga').count() === 9);
    // arrasta de verdade: aperta numa casa, solta na outra
    const a = await p.locator(`#bolsa [data-a="0"][data-s="${await cell(p, 'tronco_ipe')}"]`).boundingBox(), c = await p.locator('#grade .vaga').nth(4).boundingBox();
    await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down(); await p.mouse.move(c.x + 9, c.y + 9, { steps: 6 }); await wait(150); await p.mouse.move(c.x + 20, c.y + 20); await p.mouse.up();
    ok('arrastar poe na grade', await until(p, () => VORTEX.info().bag.grade[4]?.[1] === 6), await grid());
    ok('reconhece a receita', await until(p, () => document.getElementById('mesa').classList.contains('pronta')) && /T.bua/.test(await p.textContent('#mesaTexto strong')), await p.textContent('#mesaTexto'));
    await p.screenshot({ path: shots + '/grade.png' });
    await p.locator('#sai1 .vaga').click({ modifiers: ['Shift'] });
    ok('Shift no resultado faz tudo', await has(p, 'tabua_ipe', 24) && (await grid()).every(s => !s), await grid());
    // desenho com botao direito
    const plank = await cell(p, 'tabua_ipe'); await p.locator(`#bolsa [data-a="0"][data-s="${plank}"]`).click();
    for (const i of [0, 1, 3]) await p.locator('#grade .vaga').nth(i).click({ button: 'right' });
    ok('desenho incompleto avisa', await until(p, () => /Nada combina/.test(document.querySelector('#mesaTexto strong').textContent)));
    const n = (await info(p)).bag.vagas.length; await p.locator('#sai1 .vaga').click(); ok('e a mesa recusa', await p.evaluate(() => document.getElementById('mesa').classList.contains('erra')));
    await p.locator('#grade .vaga').nth(4).click({ button: 'right' });
    ok('quadrado de tabuas vira bancada', await until(p, () => /Bancada/.test(document.querySelector('#mesaTexto strong').textContent)));
    await p.locator(`#bolsa [data-a="0"][data-s="30"]`).click(); await until(p, () => !VORTEX.info().bag.cursor);
    await p.locator('#sai1 .vaga').click(); ok('pega uma', await until(p, () => VORTEX.info().bag.cursor && VORTEX.items[VORTEX.info().bag.cursor[0]].k === 'bancada'));
    await p.locator(`#bolsa [data-a="0"][data-s="31"]`).click(); await until(p, () => !VORTEX.info().bag.cursor);
    // livro
    ok('ha receitas por descobrir', await p.locator('#lado .oculta1').count() > 20);
    const q = p.locator('#lado .oculta1').first(); await q.click(); ok('mostra a pista', /Leva: .*\?\?\?/.test(await p.textContent('#receita')), await p.textContent('#receita'));
    const rid = await p.evaluate(() => VORTEX.recipes.find(r => VORTEX.items[r.s[0]].k === 'machado_madeira').id);
    await p.locator(`#lado [data-r="${rid}"]`).click(); await wait(200);
    ok('sombra do desenho na grade', await p.locator('#grade .sombra').count() === 7, await p.locator('#grade .sombra').count());
    await p.screenshot({ path: shots + '/livro.png' });
    await p.click('#arruma'); ok('poe na grade sozinho', await until(p, () => VORTEX.info().bag.grade.filter(Boolean).length === 7 && VORTEX.info().bag.vezes === 1), await grid());
    await p.click('#limpa'); ok('devolve tudo', await until(p, () => VORTEX.info().bag.grade.every(s => !s)) && await has(p, 'galho', 12));
    await p.click('#arruma'); await until(p, () => VORTEX.info().bag.vezes === 1); await p.keyboard.press('Escape');
    ok('fechar devolve', await until(p, () => VORTEX.info().bag.grade.every(s => !s)) && await has(p, 'galho', 12));
    await say(p, '/dar barra_ferro 5'); ok('material novo anuncia receitas', await until(p, () => /receitas? novas?/i.test(document.getElementById('aviso').textContent)));
    ok('sem erros', !p.bad.length, p.bad);
  },
  async gradetoque(b) {
    for (const [w, h] of [[740, 360], [390, 780]]) {
      const p = await open(b, { q: 0, r: 2 }, { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      await create(p, '7', 'explorar');
      await say(p, '/dificuldade 0', '/dar tronco_ipe 3'); await has(p, 'tronco_ipe', 3);
      await p.evaluate(() => document.getElementById('bMochila')?.click()); if (!await until(p, () => VORTEX.info().screen === 'bolsa', null, 1500)) await p.keyboard.press('KeyE');
      await until(p, () => VORTEX.info().screen === 'bolsa');
      const at = await cell(p, 'tronco_ipe'), src = p.locator(`#bolsa [data-a="0"][data-s="${at}"]`), dst = p.locator('#grade .vaga').nth(4);
      await src.scrollIntoViewIfNeeded(); await src.tap(); await until(p, () => VORTEX.info().bag.cursor); await dst.scrollIntoViewIfNeeded(); await dst.tap();
      ok(`${w}x${h}: toque poe na grade`, await until(p, () => VORTEX.info().bag.grade[4]));
      await p.screenshot({ path: `${shots}/gradetoque${w}.png` });
      const over = await p.evaluate(() => { const m = document.getElementById('mesa').getBoundingClientRect(); return [...document.querySelectorAll('#mesa .vaga, #mesa button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < m.left - 1 || r.right > m.right + 1); }).length || m.right > innerWidth + 1; });
      ok(`${w}x${h}: mesa cabe na largura`, !over, over);
      await p.locator('#sai1 .vaga').scrollIntoViewIfNeeded(); await p.locator('#sai1 .vaga').tap();
      ok(`${w}x${h}: toque pega o resultado`, await until(p, () => VORTEX.info().bag.cursor && VORTEX.items[VORTEX.info().bag.cursor[0]].k === 'tabua_ipe'));
      ok(`${w}x${h}: sem erros`, !p.bad.length, p.bad);
      await p.context().close();
    }
  },
  /** Conversa, itens apanhados, missao, bussola e barra aparecem juntos sem um escrever por cima do outro. */
  async hud(b) {
    for (const touch of [false, true]) {
      const p = await open(b, { q: 0, r: 2 }, { viewport: { width: 960, height: 540 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), who = touch ? 'toque' : 'mouse';
      await create(p, '7', 'explorar'); await say(p, '/dificuldade 0');
      for (const [w, h] of touch ? [[863, 360], [740, 360], [640, 360], [568, 320], [390, 780], [360, 640]] : [[1280, 720], [960, 540], [800, 600], [740, 480], [640, 360], [600, 800]]) {
        await p.setViewportSize({ width: w, height: h }); await wait(400);
        await say(p, '/nada', '/nada', '/dar tijolo 2', '/dar pedra 3');
        const seen = await until(p, () => /Pedra/.test(document.getElementById('colhe').textContent) && document.querySelector('#conversa').children.length && document.querySelector('#missao').checkVisibility()); await wait(300);
        const hit = await p.evaluate(() => {
          const l = [...document.querySelectorAll('#missao,#mini,#bussola canvas,#onde>*,#conversa>*,#colhe>*,#toque button,#medidores,#barra,#mira')].filter(e => e.checkVisibility()).map(e => [e.id || e.parentNode.id, e.getBoundingClientRect(), e]), o = [];
          l.forEach(([n, a, e], i) => l.slice(0, i).forEach(([m, q, f]) => { if (!e.contains(f) && !f.contains(e) && Math.min(a.right, q.right) - Math.max(a.left, q.left) > 2 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 2) o.push(n + ' x ' + m + ' ' + [a, q].map(r => Math.round(r.top) + '-' + Math.round(r.bottom)) + ' ' + e.textContent.slice(0, 60)); }));
          return o;
        });
        ok(`${who} ${w}x${h}: nada por cima de nada`, seen && !hit.length, [seen, hit]);
        if (!touch) {
          const over = await p.evaluate(() => {
            const f = document.getElementById('fala'); f.classList.remove('oculto');
            const a = f.getBoundingClientRect(), o = [...document.querySelectorAll('#missao,#mini,#conversa>*,#medidores,#barra')].filter(e => { const q = e.getBoundingClientRect(); return e.checkVisibility() && Math.min(a.right, q.right) - Math.max(a.left, q.left) > 2 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 2; }).map(e => e.id || e.parentNode.id);
            f.classList.add('oculto'); return [a.width, o];
          });
          ok(`${who} ${w}x${h}: a linha de escrever nao cobre nada`, over[0] > 100 && !over[1].length, over);
        }
      }
      await p.screenshot({ path: `${shots}/hud-${who}.png` });
      if (touch) {
        // celular em pe: os desenhos cabem inteiros na vaga estreita e nenhum rotulo do equipamento escapa
        await p.evaluate(() => { document.getElementById('pausa').click(); document.getElementById('pausaBolsa').click(); }); await until(p, () => VORTEX.info().screen === 'bolsa'); await wait(300);
        const tight = await p.evaluate(() => [[...document.querySelectorAll('#mochilaBarra canvas')].filter(c => c.clientWidth !== c.clientHeight && getComputedStyle(c).objectFit !== 'contain').length, [...document.querySelectorAll('#equipo .vaga')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)]);
        ok('mochila em pe: nada espremido nem cortado', !tight[0] && !tight[1].length, tight); await p.evaluate(() => document.getElementById('fecha').click());
        // deitado: os pontos livres aparecem na aba, e os avisos seguidos nao tomam o painel
        await p.setViewportSize({ width: 640, height: 360 }); await say(p, '/xp 200'); await until(p, () => document.querySelectorAll('#recados>*').length > 1);
        const few = await p.evaluate(() => [...document.querySelectorAll('#recados>*')].filter(e => e.checkVisibility()).length); ok('deitado: no maximo dois avisos', few > 0 && few < 3, few);
        await p.evaluate(() => { document.getElementById('pausa').click(); }); await wait(300); await p.evaluate(() => document.getElementById('pausaDiario').click()); await wait(500);
        const tab = await p.evaluate(() => { const b = document.querySelector('#diario [data-aba="0"]'); return [b.dataset.pontos, getComputedStyle(b, '::after').content, document.getElementById('diarioTopo').checkVisibility()]; });
        ok('deitado: a aba diz os pontos livres', /\(\d+\)/.test(tab[0]) && tab[1] !== 'none' && !tab[2], tab);
      }
      ok(`${who}: sem erros`, !p.bad.length, p.bad);
      await p.context().close();
    }
  },
  /** Folhas do menu inteiras na tela, com o botao Voltar sempre a vista, e cada oficina com o seu texto. */
  async folhas(b) {
    const p = await open(b, { q: 0, r: 2 });
    for (const big of [false, true]) for (const [w, h] of [[568, 320], [640, 360], [740, 480], [360, 640], [390, 780], [960, 540]]) {
      await p.setViewportSize({ width: w, height: h }); await p.evaluate(b => document.documentElement.classList.toggle('textoGrande', b), big);
      for (const n of ['mundos', 'feitos', 'ajuda']) {
        await p.evaluate(n => document.querySelector(`#inicio [data-vai="${n}"]`).click(), n); await wait(250);
        const r = await p.evaluate(n => { const f = document.getElementById(n), a = f.getBoundingClientRect(), v = f.querySelector('[data-vai="inicio"]').getBoundingClientRect(); return [a.left, a.right, a.bottom, v.top, v.bottom, innerWidth, innerHeight].map(Math.round); }, n);
        ok(`${n} ${w}x${h}${big ? ' texto maior' : ''}: inteira e com Voltar`, r[0] >= 0 && r[1] <= r[5] && r[4] <= Math.min(r[2], r[6]) + 1 && r[3] > 0, r);
        await p.evaluate(n => document.querySelector(`#${n} [data-vai="inicio"]`).click(), n);
      }
      if (w === 568) { await p.evaluate(() => document.querySelector('#inicio [data-vai="feitos"]').click()); await wait(200); await p.screenshot({ path: `${shots}/folha-feitos${big ? '-maior' : ''}.png` }); await p.evaluate(() => document.querySelector('#feitos [data-vai="inicio"]').click()); }
    }
    ok('sem erros', !p.bad.length, p.bad);
  },
  /** A vida do chefe nunca fica por baixo da missao nem por cima de bussola, mapa e botoes. */
  async chefe(b) {
    for (const touch of [false, true]) {
      const p = await open(b, { q: 0, r: 2 }, { viewport: { width: 960, height: 540 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
      await create(p, '7', 'explorar');
      // no Criativo o chefe nao derruba ninguem; a missao, que ali some, volta so para ocupar o lugar dela
      await say(p, '/modo 1', '/hora 6000', '/invocar mae_breu');
      await p.addStyleTag({ content: '#missao.oculto{display:block!important}' });
      ok(`${touch ? 'toque' : 'mouse'}: barra do chefe aparece`, await until(p, () => document.querySelector('#chefes').children.length));
      for (const [w, h] of touch ? [[863, 360], [740, 360], [640, 360], [568, 320], [390, 780], [360, 640]] : [[1280, 720], [960, 540], [800, 600], [740, 480], [640, 360], [600, 800]]) {
        await p.setViewportSize({ width: w, height: h }); await wait(900);
        const r = await p.evaluate(() => {
          const box = e => e.getBoundingClientRect(), a = box(document.querySelector('#chefes'));
          return { wide: a.width, x: [a.left, a.right], mira: a.bottom < innerHeight / 2, over: [...document.querySelectorAll('#missao,#bussola,#mini,#toque button')].filter(e => e.checkVisibility()).filter(e => { const q = box(e); return q.width && a.left < q.right && q.left < a.right && a.top < q.bottom && q.top < a.bottom; }).map(e => e.id) };
        });
        ok(`${touch ? 'toque' : 'mouse'} ${w}x${h}: barra livre`, !r.over.length && r.wide >= 160 && r.mira && r.x[0] >= 0 && r.x[1] <= w, r);
      }
      ok(`${touch ? 'toque' : 'mouse'}: sem erros`, !p.bad.length, p.bad);
      await p.context().close();
    }
  },
  async cenas(b) {
    const p = await open(b, { q: 0, r: 2 });
    await create(p, '7', 'explorar');
    await say(p, '/dificuldade 0', '/dar rede', '/hora 5000'); await has(p, 'rede');
    await until(p, () => VORTEX.info().sections > 20, null, 15000);
    await grab(p); await wield(p, 'rede');
    for (let a = 0; a < 360; a += 45) {
      await p.evaluate(a => VORTEX.look(a, 50), a); await wait(250);
      await p.mouse.click(480, 270, { button: 'right', delay: 70 });
      if (await until(p, () => { const a = VORTEX.info().aim; return a && VORTEX.at(a[0], a[1], a[2]) === 'rede'; }, null, 1200)) break;
    }
    await say(p, '/hora 14500'); await until(p, () => VORTEX.info().state.hora > 14400); await wait(500);
    const lay = async () => { await p.mouse.click(480, 270, { button: 'right', delay: 70 }); return until(p, () => VORTEX.cine()[0] === 2, null, 4000); };
    ok('deita na rede', await lay(), await p.textContent('#conversa'));
    await wait(500); await p.screenshot({ path: shots + '/sono0.png' }); await wait(700); await p.screenshot({ path: shots + '/sono.png' });
    const x0 = (await info(p)).pos; await p.keyboard.down('KeyW'); await wait(300); await p.keyboard.up('KeyW');
    ok('nao anda dormindo', Math.hypot((await info(p)).pos[0] - x0[0], (await info(p)).pos[2] - x0[2]) < .05);
    ok('escurece e desperta', await until(p, () => VORTEX.cine()[0] === 3, null, 15000));
    ok('amanheceu', await until(p, () => VORTEX.info().state.hora % 24000 < 3000));
    await wait(300); await p.screenshot({ path: shots + '/desperta.png' });
    ok('devolve o controle', await until(p, () => VORTEX.cine()[0] === 0 && !document.body.classList.contains('cena'), null, 9000));
    await say(p, '/hora 14500'); await until(p, () => VORTEX.info().state.hora % 24000 > 14400); await wait(400);
    await lay(); await wait(400); await p.keyboard.press('Space');
    ok('Espaco levanta antes', await until(p, () => VORTEX.cine()[0] !== 2, null, 3000)); await wait(2500); ok('e a noite continua', (await info(p)).state.hora % 24000 > 14000);
    // cochilo: de dia a mesma rede leva ate o entardecer, e o ceu da cena chega na mesma hora
    await say(p, '/hora 6000'); await until(p, () => VORTEX.info().state.hora % 24000 < 7000); await wait(400);
    ok('cochila de dia', await lay(), await p.textContent('#conversa'));
    await wait(1300); await p.screenshot({ path: shots + '/cochilo0.png' }); await wait(700); await p.screenshot({ path: shots + '/cochilo.png' });
    ok('desperta do cochilo', await until(p, () => VORTEX.cine()[0] === 3, null, 15000));
    ok('no entardecer', await until(p, () => { const h = VORTEX.info().state.hora % 24000; return h >= 12900 && h < 13100; }, null, 3000), (await info(p)).state.hora);
    await wait(700); await p.screenshot({ path: shots + '/cochilo-fim.png' }); await until(p, () => VORTEX.cine()[0] === 0 && !document.body.classList.contains('cena'), null, 9000);
    // queda
    await say(p, '/hora 6000'); await wait(400);
    const q = (await info(p)).pos; await go(p, q[0], q[1] + 60, q[2]);
    ok('cena de queda comeca', await until(p, () => VORTEX.cine()[0] === 1, null, 15000));
    ok('sem a tela ainda', !await p.isVisible('#morte')); await wait(900); await p.screenshot({ path: shots + '/queda.png' });
    ok('tela aparece no fim', await until(p, () => !document.getElementById('morte').classList.contains('oculto'), null, 9000)); await wait(800); await p.screenshot({ path: shots + '/morte.png' });
    await wait(1500); ok('nao recomeca', (await p.evaluate(() => VORTEX.cine()[1])) === 1 && await p.isVisible('#morte'));
    await p.click('#renasce'); ok('renasce limpo', await until(p, () => VORTEX.info().life === 20 && VORTEX.cine()[0] === 0 && !document.body.classList.contains('cena')));
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** Amansa uma onca e, de mao vazia, pede para esperar e para seguir. */
  async manso(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '42', 'explorar');
    await grab(p); await platform(p);
    const q = (await info(p)).pos;
    await go(p, q[0], 90, q[2]);
    await p.evaluate(() => VORTEX.V.fly(false));
    await until(p, () => VORTEX.info().pos[5] === 1);
    await say(p, '/modo 0', '/dar carne_boi 8');
    await has(p, 'carne_boi');
    // a conversa some da tela: guarda tudo o que passar por ela
    await p.evaluate(() => { window.DITO = ''; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) DITO += n.textContent + '\n'; }).observe(document.getElementById('conversa'), { childList: true }); });
    const heard = t => p.evaluate(t => DITO.includes(t), t);
    const touch = async (times, t) => {
      for (let i = 0; i < times && !await heard(t); i++) {
        const d = await p.evaluate(() => {
          const i = VORTEX.info(), e = i.beings.filter(e => e.k === 'onca' && !e.dead).sort((a, b) => a.d - b.d)[0];
          if (!e) return 99;
          const dx = e.x - i.pos[0], dy = e.y + .6 - i.pos[1] - 1.6, dz = e.z - i.pos[2];
          VORTEX.look(Math.atan2(-dx, dz) * 180 / Math.PI, -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI);
          return e.d;
        });
        // ela pode ter parado um degrau acima: anda pulando
        if (d > 2.4) { await p.keyboard.down('KeyW'); await p.keyboard.down('Space'); } else { await p.keyboard.up('KeyW'); await p.keyboard.up('Space'); }
        // um segundo toque antes da resposta desfaria a ordem
        if (d < 3.6) { await p.keyboard.up('KeyW'); await p.keyboard.up('Space'); await p.mouse.click(480, 270, { button: 'right', delay: 70 }); await until(p, t => DITO.includes(t), t, 1500); }
        await wait(150);
      }
      await p.keyboard.up('KeyW'); await p.keyboard.up('Space');
      return heard(t);
    };
    await say(p, '/invocar onca');
    await wield(p, 'carne_boi');
    ok('comida amansa a onca', await touch(80, 'agora anda com você'));
    await p.evaluate(() => VORTEX.V.select(VORTEX.info().bar.findIndex(s => !s))); await wait(300);
    ok('de mao vazia ela espera', await touch(60, 'vai esperar aqui'));
    const spot = () => p.evaluate(() => { const e = VORTEX.info().beings.find(e => e.k === 'onca'); return [e.x, e.z]; }), a = await spot();
    await wait(4000);
    const c = await spot();
    ok('e nao sai do lugar', Math.hypot(a[0] - c[0], a[1] - c[1]) < 1, [a, c]);
    ok('outro toque e ela segue', await touch(60, 'volta a seguir você'), await p.evaluate(() => { const i = VORTEX.info(); return [i.pos, i.life, i.screen, !!document.pointerLockElement, i.state.alvo, i.beings.filter(e => e.d < 20), i.bar.map(s => s && s.k), DITO.slice(-300)]; }));
    await p.screenshot({ path: shots + '/manso.png' });
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },

  async queda(b) {
    // a placa some no meio do jogo e a aba morre no meio de uma gravacao: nada do que foi gravado se perde
    const p = await open(b, { q: 0, r: 3 });
    await create(p, '7', 'criar');
    await platform(p);
    await say(p, '/dar pedra 5'); await has(p, 'pedra', 5); await wait(1200);
    const at = (await info(p)).pos;
    await Promise.all([p.waitForNavigation({ timeout: 20000 }), p.evaluate(() => { VORTEX.gl.getExtension('WEBGL_lose_context').loseContext(); })]);
    ok('placa perdida: volta sozinho ao mundo', await until(p, () => window.VORTEX && VORTEX.info().open, null, 40000));
    await wait(800); const b2 = (await info(p)).pos;
    ok('no mesmo lugar', Math.hypot(at[0] - b2[0], at[2] - b2[2]) < 3, [at, b2]);
    ok('com os mesmos itens', await has(p, 'pedra', 5));
    await p.evaluate(() => VORTEX.gl.getExtension('WEBGL_lose_context').loseContext());
    ok('segunda queda seguida avisa em vez de girar', await until(p, () => /duas vezes/.test(document.body.innerText), null, 15000));
    const c = p.context(); await p.close();
    let bad = 0;
    for (const ms of [0, 15, 40, 90, 200, 400]) {
      const q = await c.newPage(); await q.goto('file://' + page); await q.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre'), null, { timeout: 30000 });
      await q.click('#abreMundos'); await q.click('.mundo .abre');
      if (!await until(q, () => VORTEX.info().open, null, 40000) || !await until(q, () => VORTEX.info().bag.vagas.some(v => v && VORTEX.items[v[0]].k === 'pedra'))) bad++;
      await q.evaluate(() => VORTEX.save()); await wait(ms); await q.close({ runBeforeUnload: false });
    }
    ok('seis abas fechadas durante a gravacao: o mundo sempre abre', !bad, bad);
  },
  async disco(b) {
    // o banco do navegador falha, fecha sozinho ou e disputado por duas abas: o mundo nunca pode encolher
    const c = await b.newContext({ viewport: { width: 960, height: 540 } }), bag = n => until(p, n => VORTEX.info().bag.vagas.reduce((s, v) => s + (v && VORTEX.items[v[0]].k === 'moeda' ? v[1] : 0), 0) === n, n, 8000);
    await c.addInitScript(() => {
      window.FALHA = {}; if (/semBanco/.test(location.search)) IDBFactory.prototype.open = () => { throw new DOMException('provocada', 'SecurityError'); };
      const N = window.Worker; window.PEDIDOS = new Set(); window.Worker = class extends N { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data.t === 'salva' && FALHA.gravar) for (const [k] of e.data.l) PEDIDOS.add(k); }); } };
      const T = IDBDatabase.prototype.transaction, O = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (...a) { FALHA.fechado = false; return O.apply(this, a); };
      IDBDatabase.prototype.transaction = function (s, m) {
        if (FALHA.fechado) throw new DOMException('provocada', 'InvalidStateError');
        if (s === 'chunks' && FALHA[m === 'readwrite' ? 'gravar' : 'ler']) throw new DOMException('provocada', 'QuotaExceededError');
        return T.call(this, s, m);
      };
    });
    const load = async (q = '') => { const p = await c.newPage(); await p.goto('file://' + page + q); await p.waitForFunction(() => window.VORTEX, null, { timeout: 40000 }); return p; };
    const fail = o => p.evaluate(o => Object.assign(FALHA, o), o), said = (p, r) => until(p, r => new RegExp(r, 'i').test(document.body.innerText), r, 8000);
    const enter = async p => { await p.click('#abreMundos').catch(() => { }); await p.click('.mundo .abre'); }, ready = (p, t = 40000) => until(p, () => VORTEX.info().open, null, t);
    const quit = async p => { if (await p.isHidden('#pausado')) await p.keyboard.press('Escape'); await p.waitForSelector('#pausado', { state: 'visible' }); await p.click('#sai'); await p.waitForSelector('#menu', { state: 'visible', timeout: 15000 }); };
    /** Quantos arquivos recusados continuam fora do banco, de quantos. */
    const missing = () => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('vortex', 1); r.onsuccess = () => { const q = r.result.transaction('chunks', 'readonly').objectStore('chunks').getAllKeys(); q.onsuccess = () => { r.result.close(); const l = new Set(q.result.map(k => k.slice(k.indexOf('/') + 1))); ok([[...PEDIDOS].filter(k => !l.has(k)).length, PEDIDOS.size]); }; }; }));
    let p = await load(); await create(p, '42', 'criar'); await say(p, '/dar moeda 7'); ok('mundo pronto', await bag(7)); await quit(p);

    await p.reload(); await p.waitForFunction(() => window.VORTEX, null, { timeout: 40000 }); await fail({ ler: true }); await enter(p);
    ok('leitura que falha nao abre um mundo vazio', !await ready(p, 7000) && await said(p, 'não foi possível ler'), (await info(p)).open);
    await fail({ ler: false }); if (await p.isHidden('#menu')) await quit(p); await enter(p); ok('e na segunda tentativa ele volta inteiro', await ready(p) && await bag(7), (await info(p)).bar);

    await fail({ gravar: true }); await go(p, 4000, 130, 0); await wait(5000); await p.evaluate(() => VORTEX.save()); ok('gravacao recusada avisa', await said(p, 'não foi possível gravar'));
    let gap = [0]; for (let i = 0; i < 20 && gap[0] < 6; i++) { await p.evaluate(() => VORTEX.save()); await wait(1000); gap = await missing(); } await fail({ gravar: false }); await p.evaluate(() => VORTEX.save()); await wait(2500);
    const left = await missing(); ok('e o que faltou e gravado quando da', gap[0] > 5 && !left[0], [gap, left]);

    await fail({ fechado: true }); await say(p, '/dar moeda 2'); await bag(9); await p.evaluate(() => VORTEX.save()); await wait(1500); await quit(p);
    await p.reload(); await p.waitForFunction(() => window.VORTEX, null, { timeout: 40000 }); await enter(p); ok('banco que se fecha sozinho e aberto de novo', await ready(p) && await bag(9), (await info(p)).bar);

    await fail({ gravar: true }); await say(p, '/dar moeda 1'); await bag(10); await quit(p); ok('sair sem ter gravado avisa no menu', await said(p, 'não foram gravadas'));
    await enter(p); ok('e a pagina aberta ainda tem tudo', await ready(p) && await bag(10), (await info(p)).bar); await fail({ gravar: false }); await p.evaluate(() => VORTEX.save()); await wait(1200);

    const o = await load(); await enter(o); ok('o mesmo mundo nao abre em duas abas', !await ready(o, 7000) && await said(o, 'outra aba'), (await info(o)).open);
    if (await o.isVisible('#menu')) { await o.click('.mundo .perigo'); await o.click('.mundo .perigo'); await wait(1500); } ok('nem e apagado enquanto alguem joga', await o.locator('.mundo').count() === 1);
    await p.close(); p = o; if (await o.isVisible('#menu')) await enter(o); ok('fechada a outra aba, abre', await ready(o) && await bag(10), (await info(o)).bar); await o.close();

    // opcoes guardadas estragadas ou de outra versao: a pagina abre, as boas ficam
    p = await load(); const kept = []; for (const t of ['{"q":9,"vol":33}', '{"keys":{"KeyW":7},"vol":33}', '{"q":null,"r":"x","hud":9999,"vol":33}', '{"px":1.5,"mapa":-1,"calmo":true,"vol":33}']) { await p.evaluate(t => localStorage.setItem('vortex.cfg', t), t); await p.reload(); kept.push(await until(p, () => window.VORTEX, null, 20000) && await p.evaluate(() => +document.getElementById('volume').value)); }
    ok('opcoes estragadas nao impedem de abrir', kept.every(v => v === 33), kept); ok('e as validas continuam', await p.evaluate(() => document.getElementById('c_px').value === '1.5' && document.getElementById('c_mapa').value === '-1')); await p.close();

    p = await load('?semBanco'); await p.click('#abreMundos'); ok('navegador que nao guarda avisa', await said(p, 'não está deixando guardar'));
    await p.click('#abreMundos').catch(() => { }); await c.close();
  },
  async musica(b) {
    const p = await open(b, { q: 1, r: 4 }), snd = () => p.evaluate(() => VORTEX.sound());
    ok('calado antes do primeiro toque', !(await snd()).state);
    await p.mouse.click(5, 5);
    const t0 = Date.now();
    ok('musica de abertura', await until(p, () => VORTEX.sound().mood === 'MENU', null, 40000), await snd());
    console.log('      abertura pronta em ' + (Date.now() - t0) + ' ms');
    ok('fundo do menu', await until(p, () => VORTEX.sound().beds.amb_dia > .05, null, 15000), await snd());
    await create(p, '7', 'explorar');
    ok('ao entrar a abertura se cala', await until(p, () => VORTEX.sound().mood !== 'MENU'));
    await say(p, '/dificuldade 0', '/modo 1', '/hora dia', '/clima 0');
    ok('musica do dia', await until(p, () => VORTEX.sound().mood === 'DIA', null, 40000), await snd());
    const q = (await info(p)).pos;
    await p.evaluate(() => VORTEX.V.fly(true));
    await go(p, q[0], 150, q[2]);
    ok('vento no alto', await until(p, () => VORTEX.sound().beds.amb_vento > .2, null, 15000), await snd());
    await p.evaluate(() => { const e = document.getElementById('musica'); e.value = 0; e.dispatchEvent(new Event('input')); });
    ok('sem musica quando o volume dela e zero', await until(p, () => !VORTEX.sound().on));
    await p.evaluate(() => { const e = document.getElementById('musica'); e.value = 55; e.dispatchEvent(new Event('input')); VORTEX.music.rest = 0; });
    await say(p, '/hora noite');
    ok('cama da noite', await until(p, () => VORTEX.sound().want[1] > .2, null, 15000), await snd());
    ok('musica da noite', await until(p, () => VORTEX.sound().mood === 'NOITE', null, 40000), await snd());
    await go(p, q[0], q[1] + .1, q[2]);
    await say(p, '/dar fogueira 1');
    await has(p, 'fogueira');
    await p.evaluate(() => { VORTEX.V.fly(false); VORTEX.look(0, 35); });
    await wield(p, 'fogueira'); await grab(p);
    await p.mouse.click(480, 270, { button: 'right', delay: 80 });
    ok('fogueira estala', await until(p, () => VORTEX.sound().want[4] > .1, null, 15000), await snd());
    await wait(1500);
    await p.screenshot({ path: shots + '/fogueira.png' });
    await say(p, '/invocar mae_breu');
    ok('musica de chefe', await until(p, () => VORTEX.sound().mood === 'CHEFE', null, 40000), await snd());
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async controle(b) {
    const p = await open(b, { q: 0, r: 4 });
    // controle simulado: o navegador so ve o que esta em window.__c
    await p.evaluate(() => { window.__c = { connected: true, mapping: 'standard', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] }; navigator.getGamepads = () => [window.__c]; });
    const down = (i, v = true) => p.evaluate(([i, v]) => { window.__c.buttons[i] = { pressed: v, value: v ? 1 : 0 }; }, [i, v]);
    const tap = async i => { await down(i); await wait(180); await down(i, false); await wait(180); };
    const axes = (...a) => p.evaluate(a => { window.__c.axes = a; }, a);
    const focus = () => p.evaluate(() => { const e = document.querySelector('.foco'); return e && (e.id || e.textContent || e.className); });
    const scr = () => p.evaluate(() => VORTEX.info().screen);
    await tap(13);
    ok('moldura aparece no menu', !!await focus(), await focus());
    // editor de personagem so com o controle
    for (let i = 0; i < 14 && await focus() !== 'abrePersonagem'; i++) await tap(13);
    await tap(0); ok('A abre o editor', await p.isVisible('#roupa'), await focus());
    const dress = () => p.evaluate(() => { const s = VORTEX.dress.state(); return { turn: s.turn, near: s.near, tab: s.tab, c: s.G.l[s.G.cur].c }; }), d0 = await dress();
    await axes(0, 0, 1, 0); await wait(500); await axes(0, 0, 0, 0); ok('analogico direito gira o boneco', Math.abs((await dress()).turn - d0.turn) > 15, [d0, await dress()]);
    await tap(5); ok('RB aproxima', (await dress()).near > d0.near); await tap(4); ok('LB afasta', Math.abs((await dress()).near - d0.near) < .02, await dress());
    const reach = async f => { for (const k of [12, 12, 12, 12, 12, 12, 12, 15, 15, 15, 15, 15, 15, 13, 14, 14, 14, 14, 14, 13, 15, 15, 15, 15, 15, 13, 14, 14, 14, 14, 13, 15, 15, 15]) { if (await p.evaluate(f, null)) return true; await tap(k); } return p.evaluate(f, null); };
    ok('chega na aba Roupa', await reach(() => document.querySelector('.foco')?.textContent === 'Roupa')); await tap(0); ok('A troca de aba', (await dress()).tab === 3, await dress());
    const piece = free => p.evaluate(free => { const e = document.querySelector('.foco'); return !!e?.dataset.parte && (!free || !e.classList.contains('ativo') && !e.classList.contains('trancado')); }, free);
    for (let i = 0; i < 6 && !await piece(false); i++) await tap(13);
    for (let i = 0; i < 6 && !await piece(true); i++) await tap(15);
    ok('chega numa peca', await piece(true), await focus()); await tap(0); ok('A veste', (await dress()).c !== d0.c, await dress());
    await p.screenshot({ path: shots + '/controle-roupa.png' }); await tap(1); ok('B fecha o editor', !await p.isVisible('#roupa'));
    await create(p, '7', 'criar');
    await tap(1); await wait(200);
    if (await p.isVisible('#pausado')) await tap(1);
    const a = await info(p);
    await axes(0, -1, 0, 0);
    ok('analogico anda', await until(p, q => Math.hypot(VORTEX.info().pos[0] - q[0], VORTEX.info().pos[2] - q[2]) > 1.5, a.pos), a.pos);
    await axes(0, 0, 0, 0);
    const y0 = await p.evaluate(() => VORTEX.look()[0]);
    await axes(0, 0, 1, 0); await wait(500); await axes(0, 0, 0, 0);
    ok('analogico direito olha', await p.evaluate(y => VORTEX.look()[0] > y + 10, y0));
    const sel = await p.evaluate(() => VORTEX.bag().sel);
    await tap(5);
    ok('RB troca o item', await until(p, s => VORTEX.bag().sel === (s + 1) % 9, sel));
    await tap(4);
    ok('LB volta', await until(p, s => VORTEX.bag().sel === s, sel));
    await tap(3);
    ok('Y abre a mochila', await until(p, () => VORTEX.info().screen === 'bolsa'), await scr());
    await wait(300);
    const f1 = await p.evaluate(() => document.querySelector('.foco')?.getBoundingClientRect().toJSON());
    ok('moldura comeca no item da mao e diz o nome', await p.evaluate(() => { const e = document.querySelector('.foco'), n = VORTEX.items[VORTEX.bag().vagas[VORTEX.bag().sel][0]].n; return e.dataset.s == VORTEX.bag().sel && document.getElementById('bolsaDica').textContent.includes(n); }));
    const mine = await p.evaluate(() => VORTEX.bag().vagas[VORTEX.bag().sel]);
    await tap(0); await tap(12); await tap(0);
    ok('A pega e poe em outro espaco', await until(p, m => { const v = VORTEX.bag(); return !v.cursor && !v.vagas[v.sel] && v.vagas.slice(9).some(s => s && s[0] === m[0]); }, mine), await p.evaluate(() => VORTEX.bag().vagas.slice(0, 40)));
    await tap(12); await tap(15);
    const f2 = await p.evaluate(() => document.querySelector('.foco')?.getBoundingClientRect().toJSON());
    ok('direcional move a moldura', f1 && f2 && (f1.x !== f2.x || f1.y !== f2.y), [f1, f2]);
    await p.screenshot({ path: shots + '/controle.png' });
    await tap(1);
    ok('B fecha', await until(p, () => VORTEX.info().screen === null), await scr());
    await tap(8);
    ok('Voltar abre o mapa', await until(p, () => VORTEX.info().screen === 'mapa'), await scr());
    const k = await p.evaluate(() => VORTEX.map().view.k);
    await tap(4);
    ok('LB afasta o mapa', await p.evaluate(() => VORTEX.map().view.k) === k + 1);
    await tap(8);
    ok('Voltar fecha o mapa', await until(p, () => VORTEX.info().screen === null), await scr());
    await tap(9);
    ok('Iniciar pausa', await until(p, () => !document.getElementById('pausado').classList.contains('oculto')));
    await tap(9);
    ok('Iniciar continua', await until(p, () => document.getElementById('pausado').classList.contains('oculto')));
    await axes(0, -1, 0, 0); await wait(200);
    await p.evaluate(() => { window.__c.connected = false; });
    ok('desligar o controle pausa', await until(p, () => !document.getElementById('pausado').classList.contains('oculto')));
    await p.click('#volta');
    const still = (await info(p)).pos; await wait(700);
    ok('e o jogador para', await p.evaluate(q => Math.hypot(VORTEX.info().pos[0] - q[0], VORTEX.info().pos[2] - q[2]) < .6, still));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async mapa(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '7', 'criar');
    await grab(p);
    const lit = id => p.evaluate(id => { const o = document.getElementById(id), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = o.width; c.height = o.height; g.drawImage(o, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4 * 37) s.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3); return s.size; }, id);
    ok('mapa pequeno desenhado', await until(p, () => VORTEX.map().mini[0] > 0) && await lit('mini') > 12, await lit('mini'));
    await p.keyboard.press('KeyN'); await wait(300);
    ok('N muda o alcance', (await p.evaluate(() => VORTEX.map().zoom)) === 2);
    await p.keyboard.press('KeyN'); await wait(200);
    ok('N tambem esconde', !await p.isVisible('#mini'));
    await p.keyboard.press('KeyN'); await p.keyboard.press('KeyN');
    ok('e volta', await until(p, () => VORTEX.map().zoom === 1));
    await p.keyboard.press('KeyM');
    ok('M abre o mapa', await until(p, () => VORTEX.info().screen === 'mapa'));
    await wait(600);
    ok('mapa grande desenhado', await lit('carta2') > 30, await lit('carta2'));
    const here = await p.evaluate(() => { const [x, , z] = VORTEX.info().pos; return [VORTEX.V.biomeAt(Math.floor(x), Math.floor(z)), JSON.parse(VORTEX.V.regions(x - 400, z - 300, x + 400, z + 300, 1))]; });
    ok('mapa sabe a regiao de cada ponto', here[0].length > 3 && here[1].length > 0 && await p.evaluate(l => l.every(r => VORTEX.V.biomeAt(r[1], r[2]) === r[0]), here[1]), here);
    const inked = () => p.evaluate(() => document.getElementById('carta2').toDataURL().length);
    // terreno que ainda chega muda o desenho: compara com o mapa parado
    let names = [];
    for (let i = 0; i < 6; i++) {
      const a = await inked(); await wait(400); if (await inked() !== a) continue;
      await p.click('#mapaNomes'); const plain = await inked(); await p.click('#mapaNomes'); names = [a, plain, await inked()];
      if (names[0] === names[2]) break;
    }
    ok('nomes das regioes ligam e desligam', names.length && names[0] !== names[1] && names[0] === names[2], names);
    await p.click('#mapaMarca'); await p.fill('#marcoNome', 'Casa; da Vó'); await p.click('#marco button.forte');
    ok('marco criado com nome limpo', await until(p, () => VORTEX.map().marks.length === 1 && VORTEX.map().marks[0].n === 'Casa  da Vó'), await p.evaluate(() => VORTEX.map().marks));
    // nenhum nome de regiao em cima da seta ou de um marco, com o mapa em varios lugares
    const covered = await p.evaluate(async () => {
      const F = CanvasRenderingContext2D.prototype.fillText, l = [], bad = []; let n = 0;
      CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.id === 'carta2') l.push([/^800/.test(this.font), t, x, y, this.measureText(t).width / 2]); return F.apply(this, arguments); };
      const c = document.getElementById('carta2'), r = c.getBoundingClientRect(), drag = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, button: 0, buttons: 1, clientX: r.x + x, clientY: r.y + y }));
      for (let k = 0; k < 24; k++) {
        l.length = 0; document.getElementById('mapaNomes').click(); l.length = 0; document.getElementById('mapaNomes').click();
        const R = l.filter(q => q[0]), M = l.filter(q => !q[0]); n += R.length && M.length;
        for (const a of R) for (const b of M) if (Math.abs(a[2] - b[2]) < a[4] + b[4] && a[3] + 3 > b[3] - 12 && a[3] - 12 < b[3] + 3) bad.push([a[1], a[3], b[1], b[3]]);
        const x = r.width / 2, y = r.height / 2; drag('pointerdown', x, y); drag('pointermove', x + (k % 6 - 3) * 9, y + (k % 2 ? 23 : -17)); drag('pointerup', x + (k % 6 - 3) * 9, y + (k % 2 ? 23 : -17)); await new Promise(f => setTimeout(f, 30));
      }
      CanvasRenderingContext2D.prototype.fillText = F; document.getElementById('mapaEu').click();
      return { n, bad: bad.slice(0, 4) };
    });
    ok('nome de regiao nao cobre nome de marco', covered.n > 0 && !covered.bad.length, covered);
    await p.mouse.click(300, 200, { button: 'right' }); await wait(200);
    ok('botao direito marca o lugar', await p.evaluate(() => VORTEX.map().marks.length) === 2);
    await p.locator('#marcoCores button').nth(4).click();
    ok('cor muda', await p.evaluate(() => VORTEX.map().marks[1].c) === 4);
    await p.screenshot({ path: shots + '/mapa.png' });
    await p.click('#marcoApaga');
    ok('marco apagado', await p.evaluate(() => VORTEX.map().marks.length) === 1);
    const v = await p.evaluate(() => VORTEX.map().view);
    await p.mouse.move(500, 300); await p.mouse.down(); await p.mouse.move(420, 260, { steps: 4 }); await p.mouse.up();
    ok('arrastar move', await p.evaluate(v => VORTEX.map().view.x > v.x + 40, v));
    await p.mouse.wheel(0, 100); await wait(150);
    ok('roda afasta', await p.evaluate(() => VORTEX.map().view.k) === 3);
    await p.click('#mapaEu');
    ok('volta para o jogador', await p.evaluate(() => Math.hypot(VORTEX.map().view.x - VORTEX.info().pos[0], VORTEX.map().view.z - VORTEX.info().pos[2])) < 2);
    await p.keyboard.press('KeyM');
    ok('M fecha', await until(p, () => VORTEX.info().screen === null));
    const at = (await info(p)).pos;
    await p.screenshot({ path: shots + '/mapa-mini.png' });
    await p.evaluate(() => document.exitPointerLock()); await until(p, () => !document.getElementById('pausado').classList.contains('oculto'), null, 3000);
    if (!await p.isVisible('#sai')) await p.keyboard.press('Escape');
    await p.click('#sai');
    await until(p, () => !document.getElementById('menu').classList.contains('oculto'), null, 8000);
    await p.click('#abreMundos'); await p.locator('.mundo .abre').first().click();
    await until(p, () => VORTEX.info().open, null, 40000);
    ok('marco volta do banco', await until(p, () => VORTEX.map().marks.length === 1 && VORTEX.map().marks[0].n === 'Casa  da Vó'));
    await grab(p);
    await go(p, at[0] + 600, 120, at[2]); await wait(400);
    ok('desenho do lugar antigo volta do banco', await p.evaluate(a => VORTEX.V.chart(8, 8, Math.floor(a[0]) - 4, Math.floor(a[2]) - 4, 1).every(c => c !== 0), at));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async criar(b) {
    const p = await open(b, { q: 1, r: 4 });
    await create(p, '42', 'criar');
    ok('abre sem erro de WebGL', (await info(p)).err === 0);
    ok('usa oficina em paralelo e gravacao', (await info(p)).apart && (await info(p)).db);
    ok('cai e fica no chao', await until(p, () => VORTEX.info().pos[5] === 1), await info(p));
    ok('prende o ponteiro', await grab(p));
    await p.evaluate(() => VORTEX.look(45, 78));
    ok('mira um bloco', await until(p, () => VORTEX.info().aim));
    const a = (await info(p)).aim, was = await p.evaluate(a => VORTEX.at(a[0], a[1], a[2]), a);
    await p.mouse.down(); await wait(90); await p.mouse.up();
    ok('quebra o bloco mirado', await until(p, ([a, w]) => VORTEX.at(a[0], a[1], a[2]) !== w, [a, was]), was);
    await p.keyboard.press('3');
    ok('comeca com blocos na barra', await until(p, () => VORTEX.info().bag.sel === 2 && VORTEX.info().bar[2].k === 'tijolo'), (await info(p)).bar);
    // do alto, voando, para o bloco nao cair dentro do proprio jogador
    await p.keyboard.press('KeyF');
    const q0 = (await info(p)).pos;
    await go(p, q0[0], q0[1] + 4, q0[2]);
    for (let a = 0; a < 360; a += 30) {
      await p.evaluate(a => VORTEX.look(a, 65), a);
      await wait(250);
      if (await p.evaluate(() => { const a = VORTEX.info().aim; return a && a[4] === 1 && VORTEX.info().pos[1] - a[1] > 2; })) break;
    }
    const t = (await info(p)).aim;
    await p.mouse.click(480, 270, { button: 'right', delay: 90 });
    ok('poe o tijolo escolhido', await until(p, t => [[0, 0, 0], [t[3], t[4], t[5]]].some(d => VORTEX.at(t[0] + d[0], t[1] + d[1], t[2] + d[2]) === 'tijolo'), t), t);
    const put = await p.evaluate(t => [[0, 0, 0], [t[3], t[4], t[5]]].map(d => [t[0] + d[0], t[1] + d[1], t[2] + d[2]]).find(d => VORTEX.at(...d) === 'tijolo'), t);
    const x0 = (await info(p)).pos;
    await p.evaluate(() => VORTEX.look(200, 0));
    await p.keyboard.down('Space'); await wait(1200); await p.keyboard.up('Space');
    ok('voa', (await info(p)).pos[6] === 1 && (await info(p)).pos[1] > x0[1] + 2, (await info(p)).pos);
    await p.keyboard.down('KeyW'); await wait(1500); await p.keyboard.up('KeyW');
    const x1 = (await info(p)).pos;
    ok('anda', Math.hypot(x1[0] - x0[0], x1[2] - x0[2]) > 1.5, [x0, x1]);
    await p.keyboard.press('KeyE');
    ok('abre o catalogo', await p.isVisible('#bolsa'));
    const n = await p.locator('#lado .vaga').count();
    ok('catalogo tem tudo', n > 200, n);
    await p.fill('#busca', 'ferro');
    await p.screenshot({ path: shots + '/catalogo.png' });
    await p.locator('#lado .vaga').first().click();
    ok('pega do catalogo no cursor', await until(p, () => VORTEX.info().bag.cursor && /ferro/.test(VORTEX.items[VORTEX.info().bag.cursor[0]].k)));
    await p.locator('#mochila .vaga').nth(4).click();
    ok('poe na mochila', await until(p, () => !VORTEX.info().bag.cursor && VORTEX.info().bag.vagas[13]));
    await p.click('#fecha');
    ok('fecha a mochila', !await p.isVisible('#bolsa'));
    await go(p, x0[0] + 300, 120, x0[2]);
    ok('carrega terreno distante', await until(p, x => VORTEX.info().pos[0] > x + 250 && VORTEX.info().sections > 30 && VORTEX.info().total > 80, x0[0], 15000), { ...await info(p), state: 0, bag: 0 });
    await go(p, x0[0], x0[1] + 12, x0[2]);
    await until(p, x => Math.abs(VORTEX.info().pos[0] - x) < 9, x0[0]);
    await wait(1200);
    const before = (await info(p)).pos;
    if (!await p.evaluate(() => !!document.pointerLockElement)) await grab(p);
    await p.evaluate(() => document.exitPointerLock());
    ok('soltar o ponteiro pausa', await until(p, () => !document.getElementById('pausado').classList.contains('oculto')));
    await p.click('#sai');
    ok('volta ao menu com o mundo na lista', await until(p, () => document.querySelectorAll('.mundo').length === 1));
    await p.reload();
    await p.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre'));
    await p.click('#abreMundos'); await p.click('.mundo .abre');
    await until(p, () => VORTEX.info().open, null, 20000);
    const after = (await info(p)).pos;
    ok('reabre no mesmo lugar', Math.hypot(after[0] - before[0], after[2] - before[2]) < 3, [before, after]);
    ok('o tijolo continua la depois de recarregar', await until(p, t => VORTEX.at(...t) === 'tijolo', put), put);
    ok('o item do catalogo continua na mochila', await until(p, () => VORTEX.info().bag.vagas[13]));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async criaturas(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '42', 'explorar');
    ok('aldeoes e bichos aparecem sozinhos', await until(p, () => VORTEX.info().beings.length > 3, null, 15000), (await info(p)).beings);
    const home = (await info(p)).pos;
    await grab(p);
    await platform(p);
    // chao de pedra sob o jogador e o alvo
    await say(p, '/dar lanca_ferro 1', '/dar espada_ferro 1');
    ok('comando da itens', await has(p, 'espada_ferro'));
    const q = (await info(p)).pos;
    await go(p, q[0], 90, q[2]);
    await p.evaluate(() => VORTEX.V.fly(false));
    await until(p, () => VORTEX.info().pos[5] === 1);
    await say(p, '/modo 0');
    await p.keyboard.press('9');
    await say(p, '/invocar vaca');
    ok('invoca e desenha', await until(p, () => { const i = VORTEX.info(); return i.quads[0] > 6 && i.beings.some(e => e.k === 'vaca' && e.d < 8); }), (await info(p)).quads);
    const cow = (await info(p)).beings.filter(e => e.k === 'vaca').sort((a, b) => a.d - b.d)[0].id;
    // persegue e bate ate o fim
    let hurt = false, end = Date.now() + 40000, dead = false;
    while (Date.now() < end && !dead) {
      const s = await p.evaluate(id => {
        const i = VORTEX.info(), e = i.beings.find(e => e.id === id);
        if (!e || e.dead) return { dead: true };
        const dx = e.x - i.pos[0], dy = e.y + .8 - i.pos[1] - 1.6, dz = e.z - i.pos[2];
        VORTEX.look(Math.atan2(-dx, dz) * 180 / Math.PI, -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI);
        return { d: e.d, hp: e.hp, aim: i.state.alvo, at: [e.x, e.y, e.z] };
      }, cow);
      if (s.dead) { dead = true; break; }
      if (s.aim && s.aim.n === 'Vaca' && s.aim.hp < 1 && !hurt) { hurt = true; await wield(p, 'espada_ferro'); }
      // ferida, ela foge: com poucos quadros por segundo ninguem a alcanca a pe
      if (s.d > 7) { await go(p, s.at[0] + 1, s.at[1] + .5, s.at[2]); continue; }
      if (s.d > 2.3) { await p.keyboard.down('KeyW'); await p.keyboard.down('Space'); } else { await p.keyboard.up('KeyW'); await p.keyboard.up('Space'); }
      if (s.d < 4) { await p.mouse.down(); await wait(50); await p.mouse.up(); }
      await wait(130);
    }
    await p.keyboard.up('KeyW'); await p.keyboard.up('Space');
    ok('golpe fere e o alvo mostra a vida', hurt);
    ok('a vaca morre', dead);
    ok('deixa itens que podem ser juntados', await until(p, () => VORTEX.info().beings.some(e => e.k === 'item') || VORTEX.info().bag.vagas.some(v => v && /carne|couro/.test(VORTEX.items[v[0]].k)), null, 5000), (await info(p)).beings);
    await p.screenshot({ path: shots + '/criaturas.png' });
    // de volta a terra firme: a perseguicao pode ter acabado na agua
    await go(p, home[0], home[1] + 1, home[2]); await wait(700);
    await say(p, '/dificuldade 2', '/hora 18000');
    await summon(p, 'toco_vivo');
    ok('monstro ataca', await until(p, () => VORTEX.info().life < 20, null, 20000), (await info(p)).beings);
    await p.screenshot({ path: shots + '/noite.png' });
    // quatro monstros matam quem fica parado: ou o comando chega antes, ou renasce
    await say(p, '/modo 1'); await wait(500);
    // a tela de morte so aparece no fim da cena de queda
    if ((await info(p)).life <= 0) await p.waitForSelector('#morte', { state: 'visible' });
    if (await p.isVisible('#morte')) { await p.click('#renasce'); await until(p, () => VORTEX.info().life === 20); await say(p, '/modo 1'); await grab(p); }
    await say(p, '/dificuldade 0');
    ok('dificuldade tranquila afasta os monstros', await until(p, () => !VORTEX.info().beings.some(e => e.k === 'toco_vivo' && !e.dead)));
    // aldeao: conversa e troca
    await go(p, home[0], home[1] + 1, home[2]); await wait(700);
    await say(p, '/modo 0', '/hora 3000', '/dar moeda 40');
    await summon(p, 'npc_mascate');
    await until(p, () => VORTEX.info().beings.some(e => e.k === 'npc_mascate' && e.d < 9));
    await chat(p);
    if ((await info(p)).screen !== 9) await p.screenshot({ path: shots + '/mercado-falha.png' });
    ok('mercador abre o mercado', (await info(p)).screen === 9, await p.evaluate(() => { const i = VORTEX.info(); return [i.pos, i.aim, i.state.alvo, i.life, i.screen, i.beings.filter(e => e.d < 9)]; }));
    ok('mostra ofertas', await p.locator('.oferta').count() > 0);
    await p.screenshot({ path: shots + '/mercado.png' });
    // encomenda: aceitar, juntar, entregar e receber
    ok('morador faz um pedido', await p.locator('.pedido').count() === 1);
    await p.click('.pedido button');
    ok('encomenda aceita aparece', await until(p, () => VORTEX.info().state.enc >= 0 && !document.getElementById('encomenda').classList.contains('oculto')));
    ok('nao entrega de maos vazias', await p.locator('.pedido button').isDisabled());
    const want = await p.evaluate(() => VORTEX.info().order);
    await p.keyboard.press('Escape');
    await say(p, `/dar ${want.item} ${want.n}`);
    ok('progresso acompanha a mochila', await until(p, n => VORTEX.info().state.encN === n, want.n));
    await p.keyboard.press('KeyK'); await wait(300);
    if (await p.isVisible('#diario')) { await p.click('[data-aba="1"]'); await wait(200); await p.screenshot({ path: shots + '/encomenda-diario.png' }); }
    ok('diario mostra a encomenda', (await p.textContent('#diarioLista')).includes('Encomenda: '));
    await p.keyboard.press('Escape');
    await chat(p);
    await p.screenshot({ path: shots + '/encomenda.png' });
    await p.click('.pedido button');
    ok('entrega encerra o pedido', await until(p, () => VORTEX.info().state.enc < 0));
    ok('morador ja tem outro pedido', await until(p, () => document.querySelector('.pedido button')?.textContent === 'Aceitar'));
    const buy = p.locator('#lado > .oferta button:enabled').first();
    if (await buy.count()) { const m = (await info(p)).bag.vagas; await buy.click(); ok('troca entrega e cobra', await until(p, m => JSON.stringify(VORTEX.info().bag.vagas) !== m, JSON.stringify(m)), await p.evaluate(() => [VORTEX.info().screen, VORTEX.info().beings.filter(e => e.d < 9), VORTEX.info().bag.vagas.filter(Boolean)])); } else ok('troca entrega e cobra', false, 'nenhuma oferta ao alcance');
    await p.keyboard.press('Escape');
    // queda mortal: o proprio jogo mata, larga os itens e oferece renascer
    await go(p, home[0], 200, home[2]);
    ok('queda mata e mostra a tela', await until(p, () => !document.getElementById('morte').classList.contains('oculto'), null, 15000), (await info(p)).life);
    await p.screenshot({ path: shots + '/morte.png' });
    await p.click('#renasce');
    ok('renasce com vida cheia', await until(p, () => VORTEX.info().life === 20 && !VORTEX.info().state.morto));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async fabrica(b) {
    const p = await open(b, { q: 0, r: 3 });
    await create(p, '7', 'explorar');
    await say(p, '/dificuldade 0', '/dar tronco_ipe 12');
    ok('recebe troncos', await has(p, 'tronco_ipe', 12));
    await p.keyboard.press('KeyE');
    ok('abre a mochila com receitas', await until(p, () => document.querySelectorAll('#lado .vaga').length > 100), await p.locator('#lado .vaga').count());
    await p.check('#possiveis');
    const few = await p.locator('#lado .vaga').count();
    ok('filtro mostra so o que da para fazer', few > 0 && few < 30 && await p.locator('#lado .falta').count() === 0, few);
    await craft(p, 'tabua_ipe');
    ok('faz tabuas', await has(p, 'tabua_ipe', 4));
    await p.locator('#receita button', { hasText: 'Tudo' }).or(p.locator('#receita button').nth(1)).first().click();
    ok('faz varias de uma vez', await has(p, 'tabua_ipe', 20));
    await craft(p, 'bancada');
    ok('faz a bancada', await has(p, 'bancada'));
    await p.uncheck('#possiveis');
    await say(p, '/dar pedra_solta 1', '/dar galho 1', '/dar fibra 1'); await has(p, 'fibra');
    await p.fill('#busca', 'picareta');
    ok('busca filtra', await p.locator('#lado .vaga').count() < 12 && await p.locator('#lado .vaga').count() > 1);
    await p.locator('#lado .vaga').last().click();
    ok('receita de oficina avisa onde fazer', /Use:/.test(await p.textContent('#receita')), await p.textContent('#receita'));
    await p.screenshot({ path: shots + '/criacao.png' });
    // mover entre vagas: pega, poe, metade e movimento rapido
    const from = await cell(p, 'tabua_ipe');
    await p.locator(`#bolsa [data-a="0"][data-s="${from}"]`).click();
    ok('clique pega a pilha', await until(p, () => VORTEX.info().bag.cursor));
    await p.locator('#bolsa [data-a="0"][data-s="20"]').click();
    ok('clique solta na outra vaga', await until(p, () => !VORTEX.info().bag.cursor && VORTEX.info().bag.vagas[20]));
    const full = (await info(p)).bag.vagas[20][1];
    await p.locator('#bolsa [data-a="0"][data-s="20"]').click({ button: 'right' });
    ok('botao direito pega metade', await until(p, n => VORTEX.info().bag.cursor && VORTEX.info().bag.cursor[1] === Math.ceil(n / 2), full), (await info(p)).bag.cursor);
    await p.locator('#bolsa [data-a="0"][data-s="21"]').click();
    await until(p, () => !VORTEX.info().bag.cursor);
    await p.locator('#bolsa [data-a="0"][data-s="21"]').click({ modifiers: ['Shift'] });
    ok('Shift move rapido', await until(p, () => !VORTEX.info().bag.vagas[21]), (await info(p)).bag.vagas[21]);
    await p.keyboard.press('Escape');
    ok('Esc fecha', (await info(p)).screen === null);
    // poe as oficinas no chao e usa
    await grab(p);
    const use = async (k, screen) => {
      await say(p, '/dar ' + k + ' 1');
      await has(p, k);
      const i = await cell(p, k);
      if (i > 8) { await p.keyboard.press('KeyE'); await until(p, () => VORTEX.info().screen); for (const c of [i, 8, i]) { await p.locator(`#bolsa [data-a="0"][data-s="${c}"]`).click(); await wait(150); } await p.keyboard.press('Escape'); await grab(p); }
      await wield(p, k);
      for (let a = 0; a < 360; a += 45) {
        await p.evaluate(a => VORTEX.look(a, 50), a); await wait(250);
        // mirar outra oficina a abriria
        if (await p.evaluate(() => { const a = VORTEX.info().aim; return !a || /bancada|bau|forja|marco|fornalha/.test(VORTEX.at(a[0], a[1], a[2])); })) continue;
        await p.mouse.click(480, 270, { button: 'right', delay: 70 });
        if (await until(p, k => { const a = VORTEX.info().aim; return a && VORTEX.at(a[0], a[1], a[2]) === k; }, k, 1200)) break;
      }
      await wait(300);
      if ((await info(p)).screen === null) await p.mouse.click(480, 270, { button: 'right', delay: 70 });
      return until(p, s => VORTEX.info().screen === s, screen, 4000);
    };
    ok('abre a bancada posta no chao', await use('bancada', 1), { aim: (await info(p)).aim, s: (await info(p)).screen });
    await say(p, '/dar fibra 20', '/dar pedra 20', '/dar graveto 10', '/xp 3000');
    const mk = await p.evaluate(() => { const i = VORTEX.info(), have = {}; for (const v of i.bag.vagas) if (v) have[v[0]] = (have[v[0]] || 0) + v[1]; const r = VORTEX.recipes.find(r => r.o === 'bancada' && r.nv <= 1 && r.e.every(s => have[s[0]] >= s[1])); return r && VORTEX.items[r.s[0]].k; });
    await craft(p, mk);
    ok('faz item de bancada: ' + mk, await has(p, mk));
    await p.screenshot({ path: shots + '/bancada.png' });
    await p.keyboard.press('Escape'); await grab(p);
    ok('fornalha vinda da bancada explica a fornalha', await use('fornalha', 2) && /assar ou queimar/.test(await p.textContent('#receita')), await p.textContent('#receita'));
    await p.keyboard.press('Escape'); await grab(p);
    ok('abre o bau', await use('bau', 0));
    const s = await cell(p, 'tabua_ipe');
    await p.locator(`#bolsa [data-a="0"][data-s="${s}"]`).click({ modifiers: ['Shift'] });
    ok('guarda no bau', await until(p, () => VORTEX.info().bag.bau.some(v => v && VORTEX.items[v[0]].k === 'tabua_ipe')), (await info(p)).bag.bau);
    await p.screenshot({ path: shots + '/bau.png' });
    await p.keyboard.press('Escape'); await grab(p);
    await say(p, '/dar embornal 1', '/dar tocha 9'); await has(p, 'tocha'); await wield(p, 'embornal');
    await p.evaluate(() => VORTEX.look(0, -80)); await wait(200);
    await p.mouse.click(480, 270, { button: 'right', delay: 70 });
    ok('abre o embornal com 18 vagas', await until(p, () => VORTEX.info().screen === 0 && VORTEX.info().bag.bau.length === 18) && await p.textContent('#ladoTitulo') === 'Embornal', await p.textContent('#ladoTitulo'));
    await p.locator(`#bolsa [data-a="0"][data-s="${await cell(p, 'tocha')}"]`).click({ modifiers: ['Shift'] });
    ok('guarda no embornal', await until(p, () => VORTEX.info().bag.bau.some(v => v && VORTEX.items[v[0]].k === 'tocha')), (await info(p)).bag.bau);
    await p.screenshot({ path: shots + '/embornal.png' });
    await p.keyboard.press('Escape'); await grab(p);
    await p.mouse.click(480, 270, { button: 'right', delay: 70 });
    ok('reabre com o que foi guardado', await until(p, () => VORTEX.info().screen === 0 && VORTEX.info().bag.bau.some(v => v && VORTEX.items[v[0]].k === 'tocha')));
    await p.keyboard.press('Escape'); await grab(p);
    ok('abre o marco de viagem', await use('marco', 10) && /Você está em/.test(await p.textContent('#lado')), await p.textContent('#lado'));
    const there = (await info(p)).aim;
    ok('marco novo vai para o mapa', await until(p, t => JSON.parse(VORTEX.V.marks()).some(m => m[1] === t[0] && m[3] === t[2]), there), await p.evaluate(() => VORTEX.V.marks()));
    ok('sozinho nao oferece viagem', await p.locator('#lado .destino').count() === 0);
    await p.keyboard.press('Escape'); await grab(p);
    ok('marca outro lugar', await use('marco', 10) && await until(p, () => document.querySelectorAll('#lado .destino').length === 1), await p.textContent('#lado'));
    await p.screenshot({ path: shots + '/marco.png' });
    await p.locator('#lado .destino button').click();
    ok('viaja para o primeiro marco', await until(p, t => { const m = VORTEX.info().pos; return Math.hypot(m[0] - t[0] - .5, m[2] - t[2] - .5) < 1.6 && Math.abs(m[1] - t[1]) < 2; }, there, 8000) && (await info(p)).screen === null, (await info(p)).pos);
    await grab(p);
    ok('abre a forja', await use('forja', 4));
    await say(p, '/dar espada_ferro 1');
    await has(p, 'espada_ferro');
    await p.locator(`#bolsa [data-a="0"][data-s="${await cell(p, 'espada_ferro')}"]`).click();
    const cost = await p.evaluate(() => { const c = VORTEX.V.forge(VORTEX.info().bag.vagas.findIndex(v => v && VORTEX.items[v[0]].k === 'espada_ferro')); return VORTEX.items[c[0]].k; });
    await say(p, `/dar ${cost} 30`);
    await has(p, cost);
    await p.locator('#lado button', { hasText: 'Aprimorar' }).click();
    ok('aprimora a espada', await until(p, () => VORTEX.info().bag.vagas.some(v => v && v[4] === 1)));
    await p.locator('#desfaz').click();
    ok('desfazer explica antes', await p.evaluate(() => { const a = document.querySelector('#lado .ganho'), r = a.getBoundingClientRect(), l = document.querySelector('#lado').getBoundingClientRect(), k = document.querySelector('#desfaz').getBoundingClientRect(); return /devolve 1/.test(a.textContent) && r.height > 0 && r.bottom <= l.bottom && k.bottom <= l.bottom + 1; }) && await p.evaluate(() => VORTEX.info().bag.vagas.some(v => v && v[4] === 1)));
    await p.screenshot({ path: shots + '/forja.png' }); await p.setViewportSize({ width: 390, height: 780 }); await wait(500); ok('equipamento cabe no celular em pe', await p.evaluate(() => { const l = [...document.querySelectorAll('#equipo .vaga')]; return l.length === 5 && l.every(v => v.getBoundingClientRect().width >= 32 && v.scrollWidth <= v.clientWidth + 1); }), await p.evaluate(() => [...document.querySelectorAll('#equipo .vaga')].map(v => [v.getBoundingClientRect().width, v.scrollWidth, v.clientWidth]))); await p.screenshot({ path: shots + '/forja-celular.png' }); await p.setViewportSize({ width: 960, height: 540 }); await wait(300);
    const n0 = await p.evaluate(k => VORTEX.info().bag.vagas.reduce((s, v) => s + (v && VORTEX.items[v[0]].k === k ? v[1] : 0), 0), cost);
    await p.locator('#desfaz').click();
    ok('confirmar volta o nivel e devolve metade', await until(p, () => !VORTEX.info().bag.vagas.some(v => v && v[4] === 1)) && await has(p, cost, n0 + 1));
    await p.keyboard.press('Escape');
    await p.keyboard.press('KeyK');
    ok('abre o diario', await p.isVisible('#diario') && await p.locator('#diario .item').count() > 3);
    // com o aviso de conquista ainda na tela a tecla cai direto nas conquistas
    await p.locator('#diario [data-aba="0"]').click();
    ok('aba das habilidades', await p.locator('#diario .item button').count() > 3);
    await p.locator('#diario .item button:enabled').first().click();
    ok('ponto vira habilidade', await until(p, () => VORTEX.info().state.hab.some(v => v > 0)));
    await p.screenshot({ path: shots + '/diario.png' });
    await p.locator('#diario [data-aba="1"]').click(); await p.locator('#diario [data-aba="2"]').click();
    ok('mostra conquistas', await p.locator('#diario .item.vale').count() > 0);
    await p.keyboard.press('Escape');
    await p.keyboard.press('KeyT');
    await p.keyboard.type('Bom dia');
    await p.keyboard.press('Enter');
    ok('conversa aparece', await until(p, () => /Bom dia/.test(document.getElementById('conversa').textContent)));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async roupa(b) {
    const p = await open(b, { q: 1, r: 4 });
    const st = () => p.evaluate(() => { const s = VORTEX.dress.state(); return { ...s, cur: s.G.cur, n: s.G.l.length, v: s.G.l[s.G.cur].v, nome: s.G.l[s.G.cur].n }; });
    const tab = n => p.locator('#roupaAbas button', { hasText: new RegExp('^' + n + '$') }).click(), kept = () => p.evaluate(() => localStorage.getItem('vortex.aparencias') || '');
    const doll = () => p.evaluate(() => { const c = document.getElementById('boneco'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 0; i < d.length; i += 16) { if (d[i + 3]) n++; h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; } return [n, h]; });
    const still = () => until(p, () => { const s = VORTEX.dress.state(); return !s.left && Math.abs(s.turn - s.to) < .3 && Math.abs(s.zoom - s.near) < .01; }, null, 20000);
    await p.click('#abrePersonagem');
    ok('abre pelo menu', await p.isVisible('#roupa') && await still());
    ok('boneco desenhado', (await doll())[0] > 3000, await doll());
    ok('fundo do retrato e transparente', await p.evaluate(() => document.getElementById('boneco').getContext('2d').getImageData(2, 2, 1, 1).data[3]) === 0);
    await p.screenshot({ path: shots + '/roupa-rosto.png' });
    // tudo que a galeria de opcoes promete existe
    const all = await p.evaluate(() => { const C = JSON.parse(VORTEX.V.catalog()); return C.abas.map(a => [a.n, a.s.reduce((n, s) => n + C.partes[s].o.length, 0)]); });
    let good = true;
    for (const [n, k] of all) { await tab(n); if (await p.locator('#roupaPartes [data-parte]').count() !== k) good = n; }
    ok('cada aba mostra todas as opcoes', good === true && all.reduce((a, [, k]) => a + k, 0) > 90, [good, all]);
    await tab('Chapéu'); await still(); await wait(200);
    const ink = await p.evaluate(() => [...document.querySelectorAll('#roupaPartes canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3]) n++; h = (h * 31 + d[i] + d[i + 1] * 3) | 0; } return n > 900 ? h : 0; }));
    ok('miniaturas 3D prontas e diferentes', ink.length > 5 && ink.every(Boolean) && new Set(ink).size === ink.length, ink);
    const a = await doll(); await p.locator('#roupaPartes .formas button:not(.trancado):not(.ativo)').nth(1).click(); await wait(400);
    ok('escolher muda o boneco na hora', (await doll())[1] !== a[1] && (await p.locator('#roupaPartes .formas .ativo').count()) === 1);
    const hat = (await st()).v; await p.locator('#roupaPartes .cores button:not(.ativo)').nth(2).click();
    ok('e a cor tambem', JSON.stringify((await st()).v) !== JSON.stringify(hat) && (await kept()).includes('veste '), await kept());
    const before = JSON.stringify((await st()).v), lock = p.locator('#roupaPartes .trancado').first();
    ok('trancado diz como obter', /Trancado\.\s*Conquista/.test((await lock.getAttribute('title')).replace(/\n/g, ' ')), await lock.getAttribute('title'));
    await lock.click();
    ok('trancado so se experimenta', /experimentando.*Conquista/.test(await p.textContent('#roupaComo')) && JSON.stringify((await st()).v) === before && !!(await st()).G.prova);
    await still(); await p.screenshot({ path: shots + '/roupa-chapeu.png' });
    // giro, aproximacao e trajes
    const box = await p.locator('#boneco').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, t0 = (await st()).turn;
    await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 80, cy, { steps: 5 }); await p.mouse.up();
    ok('arrastar gira', Math.abs((await st()).turn - t0 - 56) < 3, [t0, (await st()).turn]);
    for (const [i, g] of [['#frente', 0], ['#ladoB', 90], ['#costas', 180]]) { await p.click(i); await still(); const q = (((await st()).turn % 360) + 360) % 360; ok('vista ' + i, Math.min(Math.abs(q - g), 360 - Math.abs(q - g)) < 1, q); }
    await p.mouse.move(cx, cy); await p.mouse.wheel(0, -100); ok('roda aproxima', (await st()).near > .9); await p.click('#longe'); await p.click('#longe'); ok('botao afasta ate o limite', (await st()).near === .82);
    const kits = new Set(); await p.click('#frente'); await still();
    for (let i = 0; i < 6; i++) { await wait(250); kits.add((await p.textContent('#trajeNome')) + (await doll())[1]); if (i === 3) await p.screenshot({ path: shots + '/roupa-traje.png' }); await p.click('#trajeDepois'); }
    ok('sem equipamento e cinco conjuntos', kits.size === 6 && ![...kits].some(k => /atual/.test(k)), [...kits]);
    for (const [n, f] of [['Capa', 'roupa-capa'], ['Acessório', 'roupa-acessorio'], ['Roupa', 'roupa-roupa'], ['Título', 'roupa-titulo']]) { await tab(n); await still(); await wait(200); await p.screenshot({ path: `${shots}/${f}.png` }); }
    // galeria
    await tab('Galeria'); await still(); const n0 = (await st()).n;
    await p.click('#roupaNova'); await until(p, n => VORTEX.dress.state().G.l.length === n, n0 + 1); ok('nova', (await st()).n === n0 + 1);
    await p.fill('#roupaApelido', 'Festa <b>'); ok('renomeia', await until(p, () => VORTEX.dress.state().G.l[VORTEX.dress.state().G.cur].n === 'Festa <b>') && await p.locator('#roupaPartes b').count() === 0);
    await p.click('#roupaDobra'); ok('duplica', await until(p, n => VORTEX.dress.state().G.l.length === n, n0 + 2) && (await st()).nome === 'Festa <b>');
    await p.locator('[data-pronta="4"]').click(); ok('copia uma pronta', await until(p, n => VORTEX.dress.state().G.l.length === n, n0 + 3)); await still(); await wait(200);
    await p.screenshot({ path: shots + '/roupa-galeria.png' });
    await p.click('#roupaApaga'); ok('apagar pede confirmacao', (await st()).n === n0 + 3 && /Confirmar/.test(await p.textContent('#roupaApaga')));
    await p.click('#roupaApaga'); ok('e apaga', await until(p, n => VORTEX.dress.state().G.l.length === n, n0 + 2));
    await p.locator('[data-veste="0"]').click(); ok('troca', await until(p, () => VORTEX.dress.state().G.cur === 0));
    await p.click('#roupaPadrao'); ok('restaura o padrao', await until(p, h => JSON.stringify(VORTEX.dress.state().G.l[0].v) !== h, before));
    await p.locator('[data-pronta="1"]').click(); await until(p, n => VORTEX.dress.state().G.l.length === n, n0 + 3);
    const mine = (await st()).G.l; await p.keyboard.press('Escape'); ok('Esc fecha', !await p.isVisible('#roupa') && await p.isVisible('#joga'));
    await p.reload(); await p.waitForFunction(() => window.VORTEX);
    ok('continua depois de recarregar', JSON.stringify((await st()).G.l) === JSON.stringify(mine), [mine, (await st()).G.l, await kept()]);
    // cabe em todas as telas
    for (const [w, h] of [[390, 780], [740, 360], [960, 540], [1280, 720], [1920, 1080]]) {
      await p.setViewportSize({ width: w, height: h }); await p.click('#abrePersonagem'); await tab('Roupa'); await still(); await wait(250);
      const bad = await p.evaluate(() => [...document.querySelectorAll('#roupa button')].filter(e => { if (e.closest('#roupaPartes')) return false; const r = e.getBoundingClientRect(), o = e.closest('section').getBoundingClientRect(); return r.right > o.right + 1 || r.width < 20 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map(e => e.textContent)), r = await p.evaluate(() => [document.getElementById('boneco').clientHeight, document.getElementById('roupaPartes').clientHeight]);
      ok(`cabe em ${w}x${h}`, !bad.length && r[0] > 110 && r[1] > 90, [bad, r]); await p.screenshot({ path: `${shots}/roupa-${w}.png` }); await p.keyboard.press('Escape');
    }
    await p.setViewportSize({ width: 960, height: 540 });
    // uma volta inteira so por cliques: cria, veste, nomeia, duplica, troca, apaga e recarrega entre cada passo
    const again = async () => { await p.keyboard.press('Escape'); await p.reload(); await p.waitForFunction(() => window.VORTEX); await p.click('#abrePersonagem'); await tab('Galeria'); await still(); };
    const names = () => p.locator('#roupaPartes [data-veste] span').allTextContents(), on = () => p.locator('#roupaPartes [data-veste].ativo').getAttribute('data-veste');
    await p.click('#abrePersonagem'); await tab('Galeria'); await still(); const base = await names();
    await p.click('#roupaNova'); await until(p, n => document.querySelectorAll('#roupaPartes [data-veste]').length === n, base.length + 1);
    await p.locator('#roupaApelido').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('Domingo'); await again();
    ok('criada e com nome depois de recarregar', JSON.stringify(await names()) === JSON.stringify([...base, 'Domingo']) && await on() === '' + base.length, await names());
    await tab('Roupa'); await p.locator('#roupaPartes .formas button:not(.trancado):not(.ativo)').first().click(); await tab('Galeria'); await p.click('#roupaDobra'); await until(p, n => document.querySelectorAll('#roupaPartes [data-veste]').length === n, base.length + 2);
    await p.locator('#roupaApelido').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('Segunda'); await tab('Calça'); await p.locator('#roupaPartes .cores button:not(.ativo)').first().click(); await again();
    const two = (await st()).G.l.slice(-2);
    ok('a copia muda sem mexer na primeira', two[0].n === 'Domingo' && two[1].n === 'Segunda' && two[0].c !== two[1].c, two);
    await p.locator(`[data-veste="${base.length}"]`).click(); await until(p, n => VORTEX.dress.state().G.cur === n, base.length); await again();
    ok('troca fica depois de recarregar', await on() === '' + base.length && await p.textContent('#roupaNome') === 'Domingo', await on());
    await p.click('#roupaApaga'); await p.click('#roupaApaga'); await until(p, n => document.querySelectorAll('#roupaPartes [data-veste]').length === n, base.length + 1); await again();
    ok('apagada nao volta e a outra fica', JSON.stringify(await names()) === JSON.stringify([...base, 'Segunda']), await names());
    for (let i = base.length + 1; i > 1; i--) { await p.click('#roupaApaga'); await p.click('#roupaApaga'); await until(p, n => document.querySelectorAll('#roupaPartes [data-veste]').length === n, i - 1); }
    ok('a ultima nao se apaga', await p.locator('#roupaApaga').isDisabled() && (await names()).length === 1); await p.keyboard.press('Escape');
    // no mundo
    await create(p, '7', 'explorar'); await say(p, '/dificuldade 0', '/dar peitoral_ferro'); await has(p, 'peitoral_ferro');
    await p.keyboard.press('KeyE'); await until(p, () => VORTEX.info().screen === 'bolsa'); await wait(600); await p.screenshot({ path: shots + '/roupa-mochila.png' });
    await p.click('#abreRoupa'); ok('abre pela mochila com o equipamento de agora', await p.isVisible('#roupa') && /atual/.test(await p.textContent('#trajeNome')));
    await p.keyboard.press('Escape'); ok('volta para a mochila', !await p.isVisible('#roupa') && (await info(p)).screen === 'bolsa');
    ok('sem erros no console', !p.bad.length, p.bad);
    // dados estragados ou sem espaco
    const q = await b.newContext(), z = await q.newPage(), bad = []; z.on('pageerror', e => bad.push(e.message));
    await keep(z, { aparencias: '{lixo' }); await z.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('cheio'); }; });
    await z.goto('file://' + page); await z.waitForFunction(() => window.VORTEX, null, { timeout: 30000 }); await z.click('#abrePersonagem');
    ok('dado estragado volta ao padrao', await z.evaluate(() => VORTEX.dress.state().G.l.length) === 1);
    await z.locator('#roupaPartes .cores button:not(.ativo)').first().click(); ok('sem espaco continua funcionando', !bad.length && await z.isVisible('#roupa'), bad);
    await q.close();
    // galeria estragada em parte: o que presta fica, uma vez so
    const good2 = mine[0].c;
    for (const [n, t, want] of [['numero no lugar do texto', '42', [1, 0]], ['lista', '[1,2]', [1, 0]], ['nada', 'null', [1, 0]], ['texto solto', JSON.stringify('oi\n\u0000veste\nusa x\nveste ? \n'), null],
      ['linhas boas e ruins', JSON.stringify(`vortex-aparencias 1\nusa 99\nveste ${good2} Boa\nlixo lixo\ntem POMAR\ntem POMAR\ntem NAO_EXISTE\nveste ${good2} <img src=x onerror=boom()>\n`), [2, 1]], ['cortada no meio', JSON.stringify(`vortex-aparencias 1\nusa 0\nveste ${good2} Boa\ntem PO`), [1, 0]]]) {
      const q = await b.newContext(), z = await q.newPage(), bad = []; z.on('pageerror', e => bad.push(e.message));
      await keep(z, { aparencias: t });
      await z.goto('file://' + page); await z.waitForFunction(() => window.VORTEX, null, { timeout: 30000 }); await z.click('#abrePersonagem'); await z.locator('#roupaAbas button', { hasText: 'Galeria' }).click();
      const s = await z.evaluate(() => { const G = VORTEX.dress.state().G; return [G.l.length, G.tem.length, G.cur < G.l.length && G.cur >= 0]; });
      ok('galeria estragada: ' + n, !bad.length && s[2] && (want ? s[0] === want[0] && s[1] === want[1] : s[0] >= 1) && await z.locator('#roupaPartes img').count() === 0, [s, bad]);
      await z.click('#roupaNova'); const k = s[0] + 1; await until(z, n => VORTEX.dress.state().G.l.length === n, k); await z.keyboard.press('Escape'); await z.reload(); await z.waitForFunction(() => window.VORTEX);
      ok('e volta a guardar: ' + n, await z.evaluate(() => VORTEX.dress.state().G.l.length) === k);
      await q.close();
    }
  },
  async conquistas(b) {
    const p = await open(b, { q: 1, r: 4 });
    await p.click('[data-vai=feitos]'); const it = '#feitosLista .item';
    const total = await p.locator(it).count(); ok('todas no menu', total === await p.evaluate(() => JSON.parse(VORTEX.V.catalog()).conquistas.length) && total >= 50, total);
    ok('secretas escondidas', await p.locator(it, { hasText: 'Conquista secreta' }).count() === 3 && await p.locator(it, { hasText: 'Lua de Brasa' }).count() === 0);
    await p.fill('#feitosLista .procuraFeito', 'pomar'); ok('procura', await p.locator(it).count() === 1); await p.fill('#feitosLista .procuraFeito', 'lua de brasa'); ok('procurar nao entrega o segredo', await p.locator(it).count() === 0);
    await p.fill('#feitosLista .procuraFeito', '');
    await p.locator('#feitosLista select').first().selectOption('3'); const c = await p.locator(it).count(); ok('categoria filtra', c > 2 && c < total, c); await p.locator('#feitosLista select').first().selectOption('0');
    await p.locator('#feitosLista select').nth(1).selectOption('1'); ok('nenhuma feita ainda', await p.locator(it).count() === 0); await p.locator('#feitosLista select').nth(1).selectOption('0');
    await p.locator('#feitos button').click();
    // bits de mundos antigos
    await p.evaluate(async () => { const r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), t = d.transaction('mundos', 'readwrite'); t.objectStore('mundos').put({ id: 'velho', v: 2, seed: '1', mode: 'explorar', at: 1, conq: 1 | 1 << 7 }); await new Promise(k => t.oncomplete = k); d.close(); });
    await p.reload(); await p.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre')); await p.click('[data-vai=feitos]');
    ok('mundos antigos contam', await p.locator('#feitosLista .item.vale').count() === 2 && /^2 de/.test(await p.textContent('#feitosLista .topo strong')));
    await p.screenshot({ path: shots + '/conquistas-menu.png' }); await p.keyboard.press('Escape');
    await create(p, '7', 'explorar'); await say(p, '/dificuldade 0', '/dar tronco_ipe 6'); await has(p, 'tronco_ipe'); await p.evaluate(() => { window.faiscas = 0; new MutationObserver(l => { for (const m of l) for (const e of m.addedNodes) if (e.className === 'fagulhas') window.faiscas += e.childElementCount; }).observe(document.body, { childList: true }); }); await p.keyboard.press('KeyE');
    await craft(p, 'tabua_ipe').catch(() => { }); await until(p, () => document.querySelector('#receita button') || VORTEX.info().bag.vezes > 0);
    if (!await has(p, 'tabua_ipe', 1, 1500)) { const f = await p.$('#arruma'); if (f) await f.click(); await until(p, () => VORTEX.info().bag.vezes > 0); await p.locator('#sai1 .vaga').click(); }
    ok('fagulhas ao fabricar', await until(p, () => window.faiscas === 12, null, 2000), await p.evaluate(() => window.faiscas));
    ok('aviso de conquista', await until(p, () => /Feito à Mão/.test(document.querySelector('.recado.feito')?.textContent || '')), await p.textContent('#recados'));
    await wait(400); await p.screenshot({ path: shots + '/conquistas-aviso.png' });
    ok('o jogo nao para', !await p.isVisible('#pausado') && (await info(p)).screen === 'bolsa'); await p.keyboard.press('Escape'); await wait(200);
    await p.evaluate(() => { const i = JSON.parse(VORTEX.V.catalog()).conquistas.findIndex(a => a.n === 'Pomar'); VORTEX.toast({ k: 5, t: 'Pomar', x: '', i: -1, a: i }); });
    await p.keyboard.press('KeyK'); ok('a tecla abre as conquistas', await p.isVisible('#diarioLista .quadro') && await p.locator('#diarioLista .item.vale', { hasText: 'Feito à Mão' }).count() === 1);
    ok('com data de hoje', (await p.locator('#diarioLista .item.vale', { hasText: 'Feito à Mão' }).textContent()).includes(await p.evaluate(() => new Date().toLocaleDateString('pt-BR'))));
    ok('e progresso das outras', /0\/7/.test(await p.locator('#diarioLista .item', { hasText: 'Pomar' }).textContent()));
    await p.screenshot({ path: shots + '/conquistas.png' });
    await p.keyboard.press('Escape'); await p.evaluate(() => { const C = JSON.parse(VORTEX.V.catalog()).conquistas; for (const n of ['Cinza Fria', 'Mais Cinco']) { const i = C.findIndex(a => a.n === n); VORTEX.toast({ k: 5, t: n, x: '', i: -1, a: i }); } });
    await wait(500); await p.screenshot({ path: shots + '/conquistas-raras.png' });
    // avisos em penca: os que nao cabem esperam, e todos aparecem
    await p.evaluate(() => { window.lidos = []; window.maior = 0; new MutationObserver(l => { const r = document.getElementById('recados'); window.maior = Math.max(window.maior, r.childElementCount); for (const m of l) for (const e of m.addedNodes) window.lidos.push(e.textContent); }).observe(document.getElementById('recados'), { childList: true }); for (let i = 0; i < 7; i++) VORTEX.toast({ k: 2, t: 'Penca ' + i, x: '', i: -1, a: -1 }); });
    ok('avisos em penca: todos aparecem, em ordem', await until(p, () => window.lidos.filter(t => /Penca/.test(t)).join() === [0, 1, 2, 3, 4, 5, 6].map(i => 'Penca ' + i).join(), null, 20000), await p.evaluate(() => window.lidos));
    ok('e nunca mais de quatro juntos', await p.evaluate(() => window.maior) <= 4, await p.evaluate(() => window.maior));
    await p.evaluate(() => document.exitPointerLock());
    // o aviso dura 7 s: um novo, para a foto acima nao gastar o tempo dele
    await p.evaluate(() => VORTEX.toast({ k: 5, t: 'Pomar', x: '', i: -1, a: JSON.parse(VORTEX.V.catalog()).conquistas.findIndex(a => a.n === 'Pomar') }));
    await p.locator('.recado.feito').last().click(); ok('clicar no aviso abre', await p.isVisible('#diarioLista .quadro'));
    for (const [w, h] of [[390, 780], [740, 360], [1280, 720], [1920, 1080]]) { await p.setViewportSize({ width: w, height: h }); await wait(300); ok(`cabe em ${w}x${h}`, await p.evaluate(() => { const r = document.querySelector('#diario>div').getBoundingClientRect(), l = document.getElementById('diarioLista'); return r.left >= 0 && r.right <= innerWidth && l.scrollWidth <= l.clientWidth + 1 && l.clientHeight > 100; })); await p.screenshot({ path: `${shots}/conquistas-${w}.png` }); }
    await p.setViewportSize({ width: 960, height: 540 }); await p.keyboard.press('Escape'); await wait(300);
    ok('conquista libera enfeite', await p.evaluate(() => VORTEX.dress.state().G.tem.length) >= 3);
    // premio sem repetir: fabrica de novo, recarrega o mundo e ganha outra vez num mundo novo
    const prizes = () => p.evaluate(() => JSON.parse(localStorage.getItem('vortex.aparencias')).split('\n').filter(l => l.startsWith('tem '))), mark = () => p.evaluate(() => { window.feitos = 0; new MutationObserver(l => { for (const m of l) for (const e of m.addedNodes) if (/Feito à Mão/.test(e.textContent)) window.feitos++; }).observe(document.getElementById('recados'), { childList: true }); });
    const won = await prizes(), plank = async () => { await p.keyboard.press('KeyE'); await until(p, () => VORTEX.info().screen === 'bolsa'); const n = await p.evaluate(() => VORTEX.info().bag.vagas.reduce((s, v) => s + (v && VORTEX.items[v[0]].k === 'tabua_ipe' ? v[1] : 0), 0)); await craft(p, 'tabua_ipe').catch(() => { }); if (!await has(p, 'tabua_ipe', n + 1, 2500)) { await until(p, () => VORTEX.info().bag.vezes > 0); await p.locator('#sai1 .vaga').click(); } const r = await has(p, 'tabua_ipe', n + 1); await wait(1200); await p.keyboard.press('Escape'); return r; };
    ok('premio guardado uma vez', won.length === new Set(won).size && won.length >= 3, won);
    await mark(); ok('fabricar de novo nao repete o aviso', await plank() && await p.evaluate(() => window.feitos) === 0);
    await p.keyboard.press('KeyP').catch(() => { }); await p.evaluate(() => VORTEX.info()); await p.reload(); await p.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre'));
    ok('recarregar mantem os premios', JSON.stringify(await prizes()) === JSON.stringify(won), await prizes());
    await create(p, '9', 'explorar'); await mark(); await say(p, '/dificuldade 0', '/dar tronco_ipe 6'); await has(p, 'tronco_ipe');
    ok('mundo novo avisa de novo', await plank() && await until(p, () => window.feitos === 1), await p.evaluate(() => window.feitos));
    ok('mas o enfeite nao duplica', JSON.stringify(await prizes()) === JSON.stringify(won) && await p.evaluate(() => { const t = VORTEX.dress.state().G.tem; return t.length === new Set(t).size; }), await prizes());
    ok('sons por raridade existem', await p.evaluate(() => [0, 1, 2, 3, 4].map(i => VORTEX.V.sound('feito_' + i, 0).length)).then(l => l.every((n, i) => n > 20000 && (!i || n > l[i - 1]))));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async frutas(b) {
    const p = await open(b, { q: 1, r: 5 });
    await create(p, '4242', 'criar'); await p.evaluate(() => VORTEX.V.fly(true)); await say(p, '/hora dia');
    const find = () => p.evaluate(() => { const o = VORTEX.info().pos.map(Math.floor), l = []; for (let x = -70; x <= 70; x++) for (let z = -70; z <= 70; z++) for (let y = 50; y < 130; y++) if (VORTEX.V.get(o[0] + x, y, o[2] + z)) { const k = VORTEX.at(o[0] + x, y, o[2] + z); if (k.startsWith('fruto_')) l.push([k, o[0] + x, y, o[2] + z]); } return l; });
    let l = []; const home = (await info(p)).pos;
    for (let i = 0; i < 6 && !l.length; i++) { await wait(3500); l = await find(); if (!l.length) await go(p, Math.round(home[0] + (i + 1) * 180), 120, Math.round(home[2])); }
    ok('ha frutas em arvores do mundo', l.length > 0, l.length);
    const spot = await p.evaluate(l => { for (const [k, x, y, z] of l) for (const r of [2, 3]) for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { let free = true; for (let i = 1; i <= r; i++) for (const h of [0, -1, -2]) if (VORTEX.V.get(x + a * i, y + h, z + b * i)) free = false; if (free) return [k, x, y, z, a * r, b * r]; } return null; }, l);
    ok('uma delas ao alcance', !!spot);
    const [k, x, y, z, dx, dz] = spot; await go(p, x + dx + .5, y - 1.3, z + dz + .5); await wait(1800);
    await p.evaluate(([dx, dz]) => VORTEX.look(Math.atan2(dx, -dz) * 180 / Math.PI, 0), [dx, dz]); await wait(900); await p.screenshot({ path: shots + '/fruta.png' });
    // mira de verdade na fruta e colhe
    let hit = false; for (let a = -40; a <= 50 && !hit; a += 5) { await p.evaluate(a => VORTEX.look(VORTEX.look()[0], a), a); await wait(160); hit = await p.evaluate(() => { const a = VORTEX.info().aim; return !!a && VORTEX.at(a[0], a[1], a[2]).startsWith('fruto_'); }); }
    ok('a mira pega a fruta', hit, k);
    ok('a tela diz que da para colher', await until(p, () => /colher/.test(document.getElementById('alvo').textContent)), await p.textContent('#alvo'));
    const at = await p.evaluate(() => VORTEX.info().aim);
    await grab(p); await p.mouse.click(480, 270, { button: 'right', delay: 60 });
    ok('colher solta a fruta em 3D', await until(p, () => VORTEX.info().beings.some(e => e.k === 'item') || VORTEX.info().bag.vagas.some(v => v && /^(maca|laranja|pera|banana|coco|manga|caju|cacau|acai)$/.test(VORTEX.items[v[0]].k))), at);
    await p.screenshot({ path: shots + '/fruta-colhida.png' });
    ok('o galho fica sem ela', await until(p, ([a, k]) => VORTEX.at(a[0], a[1], a[2]) !== k || (VORTEX.V.get(a[0], a[1], a[2]) >> 10 & 3) === 1, [at, k]));
    // apanha do chao: vai ate onde ela caiu
    const food = k.slice(6), count = () => p.evaluate(k => VORTEX.info().bag.vagas.reduce((s, v) => s + (v && VORTEX.items[v[0]].k === k ? v[1] : 0), 0), food);
    await wait(1500);
    for (let i = 0; i < 6 && !await count(); i++) { const e = (await info(p)).beings.filter(e => e.k === 'item').sort((a, b) => a.d - b.d)[0]; if (e) await go(p, e.x, e.y + .1, e.z); await wait(1500); }
    ok('a fruta colhida vai para a mochila', await count() > 0, [food, (await info(p)).beings.filter(e => e.k === 'item')]);
    await go(p, Math.floor(home[0]) + .5, Math.floor(home[1]) + 1, Math.floor(home[2]) + .5); await wait(1500); await p.evaluate(() => VORTEX.V.fly(false)); await until(p, () => VORTEX.info().pos[5] === 1, null, 15000); await say(p, '/modo 0', '/dificuldade 0');
    await p.keyboard.press('KeyE'); await until(p, () => VORTEX.info().screen); for (let i = 0; i < 7; i++) { await p.locator(`#bolsa [data-a="0"][data-s="${i}"]`).click({ modifiers: ['Shift'] }); await wait(120); } await p.keyboard.press('Escape'); await grab(p);
    for (const f of ['maca', 'banana', 'coco', 'caju', 'ovo']) { await say(p, `/dar ${f} 1`); await has(p, f); await wield(p, f); await p.evaluate(a => VORTEX.look(a, 48), ['maca', 'banana', 'coco', 'caju', 'ovo'].indexOf(f) * 24 - 48); await wait(200); await p.keyboard.press('KeyQ'); await wait(150); }
    await p.evaluate(() => VORTEX.look(0, 46)); await wait(700);
    ok('itens soltos no chao', (await info(p)).beings.filter(e => e.k === 'item').length >= 2, (await info(p)).beings);
    // chega perto e olha direto para o mais proximo
    for (let i = 0; i < 12; i++) {
      const d = await p.evaluate(() => { const i = VORTEX.info(), e = i.beings.filter(e => e.k === 'item').sort((a, b) => a.d - b.d)[0]; if (!e) return 0; const dx = e.x - i.pos[0], dy = e.y + .15 - i.pos[1] - 1.6, dz = e.z - i.pos[2]; VORTEX.look(Math.atan2(-dx, dz) * 180 / Math.PI, -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI); return e.d; });
      if (d < 3.4) break;
      await p.keyboard.down('KeyW'); await wait(120); await p.keyboard.up('KeyW'); await wait(150);
    }
    ok('nome do item sob a mira', await until(p, () => [...document.querySelectorAll('#nomes div:not(.oculto) b')].some(e => e.textContent.length > 1), null, 4000), await p.evaluate(() => VORTEX.V.tags()));
    await p.screenshot({ path: shots + '/itens-chao.png' });
    // anda por cima e apanha
    const held = () => p.evaluate(() => VORTEX.info().bag.vagas.reduce((s, v) => s + (v ? v[1] : 0), 0)), h0 = await held(), left = (await info(p)).beings.filter(e => e.k === 'item').length;
    for (let i = 0; i < 40 && await held() === h0; i++) {
      await p.evaluate(() => { const i = VORTEX.info(), e = i.beings.filter(e => e.k === 'item').sort((a, b) => a.d - b.d)[0]; if (e) VORTEX.look(Math.atan2(i.pos[0] - e.x, e.z - i.pos[2]) * 180 / Math.PI, 40); });
      await p.keyboard.down('KeyW'); await wait(180); await p.keyboard.up('KeyW'); await wait(120);
    }
    ok('andar por cima apanha do chao', await held() > h0 && await until(p, n => VORTEX.info().beings.filter(e => e.k === 'item').length < n, left), [h0, await held(), left]);
    for (const [w, h] of [[390, 780], [1280, 720]]) { await p.setViewportSize({ width: w, height: h }); await wait(700); await p.screenshot({ path: `${shots}/itens-chao-${w}.png` }); }
    ok('sem erros no console', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  async explorar(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '7', 'explorar');
    await say(p, '/dificuldade 0');
    await wait(1000);
    await grab(p);
    // vaga vazia: a mao limpa tambem quebra
    await p.keyboard.press('5');
    await p.evaluate(() => VORTEX.look(30, 82));
    const n = (await info(p)).bag.vagas.filter(Boolean).length;
    await p.mouse.down();
    ok('junta blocos ao segurar', await until(p, n => VORTEX.info().bag.vagas.filter(Boolean).length > n, n, 15000), (await info(p)).bar);
    await p.mouse.up();
    await p.keyboard.press('KeyF');
    ok('nao voa neste modo', (await info(p)).pos[6] === 0);
    await say(p, '/dar banana 3');
    await has(p, 'banana');
    await p.keyboard.press('KeyQ'); await wait(300);
    await wield(p, 'tocha');
    const t = (await info(p)).bar[(await info(p)).bag.sel];
    await p.keyboard.press('KeyQ');
    ok('Q solta um item', await until(p, () => VORTEX.info().beings.some(e => e.k === 'item')), t);
    const q = (await info(p)).pos;
    await go(p, q[0], q[1] + 9, q[2]);
    ok('queda alta machuca', await until(p, () => VORTEX.info().life < 20), (await info(p)).life);
    await p.screenshot({ path: shots + '/explorar.png' });
    const columns = () => p.evaluate(() => { return VORTEX.info().sections; }), full = async () => { let n = -1; for (let i = 0; i < 40; i++) { const m = await columns(); if (m === n && m > 8) return m; n = m; await wait(600); } return n; };
    const home = await full();
    await say(p, '/dimensao');
    ok('atravessa para o Braseiro', await until(p, () => VORTEX.info().state.dim === 1 && VORTEX.info().sections > 8, null, 25000), (await info(p)).state.dim);
    await wait(2500);
    await p.screenshot({ path: shots + '/braseiro.png' });
    await say(p, '/dimensao');
    ok('volta', await until(p, () => VORTEX.info().state.dim === 0 && VORTEX.info().sections > 8, null, 25000));
    // o lugar ainda estava na memoria: a pagina tinha jogado as malhas fora e ele so voltava aos pedacos
    ok('na volta o terreno aparece inteiro', await until(p, n => VORTEX.info().sections >= n, home, 15000), [home, await columns()]);
    await say(p, '/dimensao');
    ok('e de novo no Braseiro', await until(p, n => VORTEX.info().state.dim === 1 && VORTEX.info().sections >= n, home, 15000), [home, await columns()]);
    await say(p, '/dificuldade 2');
    const sky = (await info(p)).pos;
    await say(p, `/tp ${sky[0].toFixed(0)} 900 ${sky[2].toFixed(0)}`);
    ok('morre no Braseiro', await until(p, () => VORTEX.info().life <= 0, null, 40000), (await info(p)).life);
    await wait(1500);
    await p.evaluate(() => document.getElementById('renasce').click());
    ok('renasce em casa com o terreno inteiro', await until(p, n => VORTEX.info().life > 0 && VORTEX.info().state.dim === 0 && VORTEX.info().sections >= n, home, 20000), [home, await columns(), (await info(p)).state.dim]);
    ok('sem erros no console', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  async antigo(b) {
    // mundo gravado pela versao anterior, sem criaturas
    const p = await open(b, { q: 0, r: 3 });
    await p.evaluate(async () => {
      const id = n => VORTEX.V.blockList().map(l => l.split('|')).find(l => l[1] === n)[0] * 1, V = VORTEX.V;
      V.openGenerator('42'); V.generate(0, 0);
      const old = V.packed().slice(), r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), t = d.transaction(['mundos', 'chunks'], 'readwrite');
      t.objectStore('mundos').put({ id: 'velho', seed: '42', mode: 'explorar', at: Date.now(), time: 5000, x: 8.5, y: 71.01, z: 8.5, yaw: 10, pitch: 5, home: [8.5, 100, 8.5], life: 15, bar: [{ id: id('tijolo'), n: 150 }, null, null, null, null, null, null, null, null], bag: [{ id: id('vidro'), n: 9 }], flying: false });
      t.objectStore('chunks').put(old, 'velho/0,0');
      await new Promise(k => t.oncomplete = k); d.close();
    });
    await p.reload();
    await p.waitForFunction(() => window.VORTEX && document.querySelector('.mundo .abre'));
    await p.click('#abreMundos'); await p.click('.mundo .abre');
    ok('abre mundo da versao anterior', await until(p, () => VORTEX.info().open, null, 25000), p.bad);
    ok('com o que se carregava', await has(p, 'tijolo', 150) && await has(p, 'vidro', 9), (await info(p)).bar);
    await until(p, () => VORTEX.info().pos[5] === 1);
    await say(p, '/dar moeda 3'); await has(p, 'moeda', 3);
    if ((await info(p)).state.morto) await p.click('#renasce');
    await p.evaluate(() => document.getElementById('pausa').click());
    await p.click('#sai');
    await until(p, () => document.querySelector('.mundo .abre') && !document.getElementById('menu').classList.contains('oculto'));
    const keys = await p.evaluate(async () => { const r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), q = d.transaction('chunks').objectStore('chunks').getAllKeys(); return new Promise(k => q.onsuccess = () => k(q.result)); });
    ok('e passa para o formato novo', keys.includes('velho/mundo.dat') && !keys.includes('velho/0,0'), keys.slice(0, 5));
    await p.click('#abreMundos'); await p.click('.mundo .abre');
    await until(p, () => VORTEX.info().open, null, 25000);
    ok('reabre depois de convertido', await has(p, 'moeda', 3) && await has(p, 'tijolo', 150));
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async toque(b) {
    const p = await open(b, null, { ...devices['Pixel 7 landscape'] });
    await create(p, '42', 'criar');
    await wait(900);
    ok('mostra os botoes de toque', await p.isVisible('#pula'));
    // nenhum controle por cima de outro, do celular pequeno ao grande, em pe e deitado
    const was = p.viewportSize();
    for (const mode of [0, 1]) for (const [width, height] of [[568, 320], [667, 375], [863, 360], [360, 640], [412, 840], [820, 1180]]) {
      if (width === 568) { await say(p, '/modo ' + mode, '/dificuldade 0', '/hora dia'); await until(p, m => VORTEX.info().state.modo === m, mode); }
      await p.setViewportSize({ width, height }); await wait(500);
      const hit = await p.evaluate(() => {
        const l = ['#pausa', '#abre', '#livro', '#carta', '#pula', '#poe', '#abaixa', '#voa', '#barra', '#medidores', '#mini', '#bussola', '#tarefas'].map(q => [q, document.querySelector(q).getBoundingClientRect()]).filter(([, r]) => r.width && r.height), o = [];
        for (const [i, [a, r]] of l.entries()) {
          if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) o.push(a + ' fora');
          for (const [b, s] of l.slice(i + 1)) if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1) o.push(a + ' x ' + b);
        }
        return o;
      });
      await p.screenshot({ path: `${shots}/toque-${mode}-${width}.png` });
      ok(`controles sem se cobrir em ${width}x${height}, modo ${mode}`, !hit.length, hit);
      // o aviso de conquista abre o Diario ao toque: nao pode ficar sobre um botao
      const over = await p.evaluate(async () => {
        const out = [];
        for (const big of [false, true]) {
          document.documentElement.classList.toggle('textoGrande', big); document.querySelectorAll('.recado').forEach(e => e.remove()); VORTEX.cheer({ a: 0 });
          await new Promise(r => setTimeout(r, 900));
          const r = document.querySelector('.recado.feito').getBoundingClientRect();
          if (r.left < 0 || r.right > innerWidth || r.width < 150) out.push('aviso fora ' + big);
          for (const q of ['#pausa', '#abre', '#livro', '#carta', '#pula', '#poe', '#abaixa', '#voa', '#barra', '#mini']) { const s = document.querySelector(q).getBoundingClientRect(); if (s.width && Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1) out.push(q + (big ? ' texto maior' : '')); }
        }
        return out;
      });
      await p.screenshot({ path: `${shots}/toque-aviso-${mode}-${width}.png` });
      await p.evaluate(() => { document.documentElement.classList.remove('textoGrande'); document.querySelectorAll('.recado').forEach(e => e.remove()); });
      ok(`aviso de conquista sem cobrir botao em ${width}x${height}, modo ${mode}`, !over.length, over);
      await p.locator('#carta').tap();
      ok('e o mapa fecha pelo toque', await p.evaluate(() => { const r = document.getElementById('mapaFecha').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight && r.width > 40; }) && await p.locator('#mapaFecha').tap().then(() => until(p, () => VORTEX.info().screen === null)));
    }
    // aparencia e mochila: as opcoes aparecem, funcionam pelo toque e da para sair
    for (const [width, height, big] of [[568, 320], [667, 375], [863, 360], [360, 640], [412, 840], [568, 320, true], [667, 375, true], [360, 640, true], [412, 840, true]]) {
      await p.setViewportSize({ width, height }); await p.evaluate(b => document.documentElement.classList.toggle('textoGrande', b), !!big); await wait(300);
      await p.locator('#abre').tap(); await wait(300);
      const seen = q => p.evaluate(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 20 && r.height > 20 && r.top >= 0 && r.bottom <= innerHeight && (t === e || e.contains(t)); }, q);
      ok(`fechar a mochila a mao em ${width}x${height}${big ? ' texto maior' : ''}`, await seen('#fecha') || width > 760);
      await p.locator('#abreRoupa').tap(); await wait(300);
      await p.locator('#roupaAbas button').nth(1).tap(); await wait(300);
      const room = await p.evaluate(() => document.getElementById('roupaPartes').clientHeight);
      const choose = p.locator('#roupaPartes button').nth(2), was = await p.evaluate(() => document.querySelectorAll('#roupaPartes button')[2].className);
      ok(`aparencia mostra as opcoes em ${width}x${height}${big ? ' texto maior' : ''}`, room >= 80 && await choose.tap({ timeout: 3000 }).then(() => true, () => false) && await seen('#roupaPronto'), [room, was]);
      await p.screenshot({ path: `${shots}/toque-roupa-${width}${big ? '-maior' : ''}.png` });
      if (big) { const last = p.locator('#roupaAbas button').last(); await last.scrollIntoViewIfNeeded(); await last.tap({ timeout: 3000 }).catch(() => {}); ok(`ultima aba da aparencia ao alcance em ${width}x${height}`, await last.evaluate(e => e.className.includes('ativo'))); }
      await p.locator('#roupaPronto').tap(); await wait(200); await p.locator('#fecha').tap(); await until(p, () => VORTEX.info().screen === null);
    }
    await p.evaluate(() => document.documentElement.classList.remove('textoGrande')); await p.setViewportSize(was); await wait(400);
    const cdp = await p.context().newCDPSession(p), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const a = (await info(p)).pos;
    await p.evaluate(() => VORTEX.look(200, 10));
    await send('touchStart', [{ x: 250, y: 200, id: 1 }]);
    await send('touchMove', [{ x: 250, y: 140, id: 1 }]);
    await p.evaluate(() => document.getElementById('pula').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })));
    await wait(1800);
    await p.screenshot({ path: shots + '/toque.png' });
    await send('touchEnd', []);
    await p.evaluate(() => document.getElementById('pula').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
    const c = (await info(p)).pos;
    ok('manche anda', Math.hypot(c[0] - a[0], c[2] - a[2]) > 1, [a, c]);
    await p.evaluate(() => VORTEX.look(45, 80));
    await until(p, () => VORTEX.info().aim && VORTEX.info().pos[5]);
    await wait(300);
    const t = (await info(p)).aim, k = await p.evaluate(t => VORTEX.at(t[0], t[1], t[2]), t);
    await send('touchStart', [{ x: 560, y: 150, id: 2 }]); await wait(60); await send('touchEnd', []);
    ok('toque quebra', await until(p, ([t, k]) => VORTEX.at(t[0], t[1], t[2]) !== k, [t, k]), [t, k]);
    await p.locator('#abre').tap();
    ok('mochila pelo botao', await p.isVisible('#bolsa'));
    await p.locator('#lado .vaga').nth(5).tap();
    ok('toque pega do catalogo', await until(p, () => VORTEX.info().bag.cursor));
    await p.locator('#mochila .vaga').nth(2).tap();
    ok('toque poe na mochila', await until(p, () => !VORTEX.info().bag.cursor && VORTEX.info().bag.vagas[11]));
    await p.screenshot({ path: shots + '/toque-mochila.png' });
    await p.locator('#fecha').tap();
    await p.locator('#pausa').tap();
    ok('pausa pelo botao', await p.isVisible('#pausado'));
    await p.screenshot({ path: shots + '/toque-pausa.png' });
    ok('sem erros no console', !p.bad.length, p.bad);
  },
  async restrito(b) {
    // previa dentro de moldura isolada: sem banco, sem ponteiro preso, sem eval
    const p = await (await b.newContext({ viewport: { width: 412, height: 800 } })).newPage(), bad = [];
    p.on('pageerror', e => bad.push(e.message));
    const html = require('fs').readFileSync(page, 'utf8').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data:">`);
    await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:412px;height:800px"></iframe>');
    await p.evaluate(h => document.querySelector('iframe').srcdoc = h, html);
    let f;
    for (let i = 0; i < 100 && !f; i++) { await wait(200); for (const x of p.frames()) if (x !== p.mainFrame() && await x.evaluate(() => !!window.VORTEX).catch(() => false)) f = x; }
    ok('abre em moldura isolada', !!f, bad);
    await f.click('#abreNovo'); await f.selectOption('#modo', 'criar');
    await f.click('#novo');
    ok('gera o mundo sem worker', await f.waitForFunction(() => VORTEX.info().open, null, { timeout: 30000 }).then(() => true, () => false), await f.evaluate(() => VORTEX.info()));
    ok('modo reserva em uso', await f.evaluate(() => !VORTEX.info().apart && !VORTEX.info().db));
    await p.mouse.click(200, 300); await wait(500);
    const a = await f.evaluate(() => getComputedStyle(document.getElementById('hud')).display);
    ok('servidor sem worker tem criaturas', await f.waitForFunction(() => VORTEX.info().beings.length > 0, null, { timeout: 15000 }).then(() => true, () => false));
    ok('interface visivel', a === 'block', a);
    await p.mouse.move(200, 300); await p.mouse.down(); await p.mouse.move(260, 420, { steps: 5 }); await p.mouse.up();
    await wait(1500);
    await p.screenshot({ path: shots + '/restrito.png' });
    ok('sem erros', !bad.length, bad);
  },
  /** Secoes em lote contra uma a uma, com e sem o recurso do navegador; e as malhas indo e vindo. */
  async lotes(b) {
    for (const [ext, q, seed] of [[true, 2, '4242'], [false, 1, '77']]) {
      const c = await b.newContext({ viewport: { width: 480, height: 480 } }), p = await c.newPage(), bad = [];
      p.on('pageerror', e => bad.push(e.message));
      p.on('console', m => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); });
      await keep(p, { cfg: JSON.stringify({ vol: 0, nit: 0, q, r: 5 }) });
      if (!ext) await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, f = P.getExtension; P.getExtension = function (n) { return n === 'WEBGL_multi_draw' ? null : f.call(this, n); }; });
      await p.goto('file://' + page);
      await p.waitForFunction(() => window.VORTEX, null, { timeout: 30000 });
      await create(p, seed, 'criar');
      const name = ext ? 'em lote' : 'sem o recurso', at = (await info(p)).pos.map(Math.floor);
      ok(name + ': recurso como esperado', await p.evaluate(() => VORTEX.card.many > 0) === ext);
      await until(p, () => VORTEX.info().sections > 60, null, 20000);
      await p.evaluate(() => VORTEX.V.fly(true));
      for (const [a, i] of [[20, 10], [200, 35]]) {
        await p.evaluate(([a, i]) => VORTEX.look(a, i), [a, i]); await wait(700);
        const r = await p.evaluate(() => VORTEX.lots());
        ok(`${name}: olhando a ${a}, nenhum pixel alem dos empates de profundidade`, r.fora === 0 && r.diferentes < 60 && r.claros > 50000 && r.secoes > 10, r);
      }
      // longe e de volta: as malhas vivas sao so as que o mapa tem
      for (const d of [400, 0]) { await go(p, at[0] + d, 110, at[2]); await wait(2500); }
      const m = await p.evaluate(() => { const c = VORTEX.card, q = c.pages.reduce((s, p) => s + p.used, 0); return { ...c.made, usados: q, paginas: c.pages.length, mb: c.pages.reduce((s, p) => s + p.cap, 0) * 96 / 1048576 }; });
      ok(name + ': memoria sem sobra', m.usados === m.quads && m.pages === m.paginas && m.pages < 14, m);
      const r = await p.evaluate(() => VORTEX.lots());
      ok(name + ': de volta, imagem igual salvo empates', r.fora === 0 && r.diferentes < 60 && r.claros > 20000, r);
      ok(name + ': sem erros', !bad.length && (await info(p)).err === 0, bad);
      await c.close();
    }
  },
  /** Renascer devolve o ponteiro ao jogo e nao abre a pausa; abrir e fechar telas depressa tambem nao. */
  async renascer(b) {
    const p = await open(b, { q: 0, r: 3 });
    await create(p, '4242', 'explorar'); await say(p, '/hora dia', '/dificuldade 1'); await grab(p);
    const state = () => p.evaluate(() => ({ preso: !!document.pointerLockElement, pausa: !document.getElementById('pausado').classList.contains('oculto'), vida: VORTEX.info().life }));
    for (let i = 0; i < 3; i++) {
      const q = (await info(p)).pos; await go(p, q[0], q[1] + 70, q[2]);
      ok('cair do alto mata ' + i, await p.waitForSelector('#morte', { state: 'visible', timeout: 25000 }).then(() => true, () => false));
      await wait(400); await p.click('#renasce');
      await until(p, () => VORTEX.info().life === 20); await wait(900);
      const r = await state(); ok('renasce com o ponteiro no jogo e sem pausa ' + i, r.preso && !r.pausa && r.vida === 20, r);
      if (!r.preso) { if (r.pausa) await p.click('#volta'); else await grab(p); await wait(300); }
    }
    for (const gap of [0, 5, 20, 60]) {
      await p.keyboard.press('KeyE'); await wait(gap); await p.keyboard.press('KeyE'); await wait(900);
      const r = await state(); ok(`abrir e fechar a mochila em ${gap} ms volta ao jogo`, r.preso && !r.pausa && (await info(p)).screen === null, r);
      if (!r.preso) { if (r.pausa) await p.click('#volta'); else await grab(p); await wait(300); }
    }
    await p.evaluate(() => document.exitPointerLock()); await wait(400);
    ok('soltar o ponteiro por fora ainda pausa', (await state()).pausa);
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** Guardar e abrir copias: o mundo volta igual, em outro navegador, e arquivo ruim nao estraga nada. */
  async copias(b) {
    const fs = require('fs'), path = require('path');
    const p = await open(b, { q: 0, r: 3 }, { acceptDownloads: true });
    await p.click('#abreNovo'); await p.fill('#nomeMundo', 'Açaí: a=b #1 \\ fim'); await create({ click: (...a) => a[0] === '#abreNovo' ? 0 : p.click(...a), fill: (...a) => p.fill(...a), selectOption: (...a) => p.selectOption(...a), waitForFunction: (...a) => p.waitForFunction(...a) }, 'Boitatá', 'criar');
    await say(p, '/dificuldade 0', '/dar tijolo 40', '/dar moeda 12', '/xp 900', '/modo 0'); await has(p, 'moeda', 12);
    await grab(p); await p.evaluate(() => { const i = VORTEX.info().bag.vagas.findIndex(s => s && VORTEX.items[s[0]].k === 'tijolo'); if (i < 9) VORTEX.V.select(i); });
    for (let a = 0; a < 360; a += 90) { await p.evaluate(a => VORTEX.look(a, 40), a); await wait(150); await p.mouse.click(480, 270, { button: 'right', delay: 60 }); await wait(250); }
    const state = (p, at) => p.evaluate(at => { const i = VORTEX.info(), q = at || i.pos.slice(0, 3).map(Math.floor), o = []; for (let x = -10; x <= 10; x++) for (let y = -10; y <= 10; y++) for (let z = -10; z <= 10; z++) o.push(VORTEX.at(q[0] + x, q[1] + y, q[2] + z)); return { at: q, pos: i.pos.slice(0, 3).map(v => v.toFixed(1)).join(), bolsa: i.bag.vagas.map(s => s && VORTEX.items[s[0]].k + s[1]).join(), nivel: i.state.nivel, modo: i.state.modo, blocos: o.join() }; }, at);
    await wait(700); const was = await state(p); ok('ha construcao para conferir', was.blocos.split(',').filter(k => k === 'tijolo').length >= 3);
    const out = async p => { await p.evaluate(() => document.getElementById('pausa').click()); await p.click('#sai'); await until(p, () => document.querySelector('.mundo .abre') && !document.getElementById('menu').classList.contains('oculto')); await p.click('#abreMundos'); };
    const save = async p => { const d = p.waitForEvent('download'); await p.click('.mundo .lado button'); const f = path.join(shots, 'copia-' + Math.random().toString(36).slice(2) + '.zip'), e = await d; await e.saveAs(f); return [f, e.suggestedFilename()]; };
    const back = async p => { await p.click('.mundo .abre'); await p.waitForFunction(() => VORTEX.info().open, null, { timeout: 40000 }); await wait(2500); };
    const names = p => p.evaluate(() => [...document.querySelectorAll('.mundo .abre div')].map(e => e.firstChild.textContent));
    const give = async (p, f) => { await p.evaluate(() => { document.getElementById('copiaDiz').textContent = ''; }); await p.setInputFiles('#arquivoCopia', f); await until(p, () => /novo\.$|é uma cópia|danificad|versão mais nova|coube|Entre/.test(document.getElementById('copiaDiz').textContent) && !document.getElementById('abreCopia').disabled, null, 60000); return p.textContent('#copiaDiz'); };
    await out(p); const [file, name] = await save(p);
    ok('nome do arquivo sem caracteres recusados', /^vortex-acai-a-b-1-fim-\d{4}-\d\d-\d\d\.zip$/.test(name), name);
    ok('diz onde procurar', /Downloads/.test(await p.textContent('#copiaDiz')));
    const good = fs.readFileSync(file);
    // outro navegador, sem nada guardado
    const o = await open(b, { q: 0, r: 3 }); await o.click('#abreMundos');
    ok('traz a copia', /foi trazido como mundo novo/.test(await give(o, file)), await o.textContent('#copiaDiz'));
    ok('com o mesmo nome', (await names(o))[0] === 'Açaí: a=b #1 \\ fim', await names(o));
    await back(o); const now = await state(o, was.at);
    for (const k of ['pos', 'bolsa', 'nivel', 'modo']) ok('igual em ' + k, was[k] === now[k], [was[k], now[k]]);
    // a cana continua crescendo entre a primeira foto e a saida; qualquer outra diferenca e perda
    const now3 = now.blocos.split(','), lost = was.blocos.split(',').flatMap((v, i) => v === now3[i] || v === 'ar' && now3[i] === 'cana' ? [] : [v + '>' + now3[i]]);
    ok('igual em blocos', !lost.length && now3.length === 9261, lost.slice(0, 12));
    await out(o); await give(o, file); ok('abrir de novo cria outro mundo, sem trocar o primeiro', (await names(o)).length === 2, await names(o));
    // o arquivo feito pelo programa de computador
    const pc = path.join(path.dirname(__filename), '../../../../client/src/test/resources/copia-computador.zip');
    ok('abre a copia do programa de computador', /foi trazido/.test(await give(o, pc)), await o.textContent('#copiaDiz'));
    await back(o); ok('com o personagem que veio nela', await has(o, 'moeda', 7), (await info(o)).bar); await out(o);
    // as regras que a pagina nao mostra valem nela e voltam inteiras
    const ruled = path.join(shots, 'regras.zip'); fs.copyFileSync(pc, ruled);
    require('child_process').execFileSync('python3', ['-I', '-c', "import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1]);d={i:z.read(i) for i in z.namelist()};z.close()\nd['regras.properties']=b'nome=Regrado\\nsemente=42\\nmodo=0\\ndificuldade=1\\nsede=false\\nmanter_inventario=true\\noperadores=ana,z\\\\u00e9\\n'\no=zipfile.ZipFile(sys.argv[1],'w')\nfor i in d:o.writestr(i,d[i])\no.close()", ruled]);
    await give(o, ruled); await o.setViewportSize({ width: 960, height: 540 }); await back(o); await say(o, '/modo 0', '/dificuldade 0'); const q = (await info(o)).pos; await go(o, q[0], q[1] + 80, q[2]); await o.waitForSelector('#morte', { state: 'visible', timeout: 25000 }); await o.click('#renasce'); await until(o, () => VORTEX.info().life === 20); await wait(900);
    ok('manter itens ao morrer vale no navegador', await has(o, 'moeda', 7), (await info(o)).bar); await out(o);
    const [again] = await save(o), text = require('child_process').execFileSync('python3', ['-I', '-c', "import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('regras.properties'))", again]).toString();
    ok('e as regras voltam na copia', ['nome=Regrado', 'sede=false', 'manter_inventario=true', 'operadores=ana,zé', 'dificuldade=0'].every(l => text.split('\n').includes(l)), text);
    // mundo enorme: acima de 65535 arquivos o zip muda de formato, e nada pode faltar
    const zlib = require('zlib'), many = path.join(shots, 'enorme.zip'), crc = zlib.crc32, parts = [], dir = []; let at = 0, total = 0;
    const put = (n, d) => { const m = Buffer.from(n), h = Buffer.alloc(30), c = Buffer.alloc(46), k = crc(d); h.writeUInt32LE(0x04034b50); c.writeUInt32LE(0x02014b50); for (const [x, o] of [[h, 14], [c, 16]]) { x.writeUInt32LE(k, o); x.writeUInt32LE(d.length, o + 4); x.writeUInt32LE(d.length, o + 8); x.writeUInt16LE(m.length, o + 12); } c.writeUInt32LE(at, 42); parts.push(h, m, d); dir.push(c, m); at += 30 + m.length + d.length; total++; };
    const seal = b => { const h = Buffer.alloc(12); h.writeUInt32BE(0x56545832); h.writeUInt32BE(crc(b), 4); h.writeUInt32BE(b.length, 8); return Buffer.concat([h, b]); }, tiny = seal(zlib.gzipSync(Buffer.from([0, 0])));
    for (let i = 0; i < 65600; i++) put(`dim0/c.${i % 300 + 90}.${(i / 300 | 0) + 90}.vxc`, tiny);
    put('mundo.dat', seal(zlib.gzipSync(Buffer.concat([Buffer.from([0, 1, 0, 7]), Buffer.from('semente'), Buffer.from([2, 0, 0, 0, 0, 0, 0, 0, 42])]))));
    { const d = Buffer.concat(dir), z = Buffer.alloc(56), l = Buffer.alloc(20), e = Buffer.alloc(22); z.writeUInt32LE(0x06064b50); z.writeBigUInt64LE(44n, 4); z.writeBigUInt64LE(BigInt(total), 24); z.writeBigUInt64LE(BigInt(total), 32); z.writeBigUInt64LE(BigInt(d.length), 40); z.writeBigUInt64LE(BigInt(at), 48); l.writeUInt32LE(0x07064b50); l.writeBigUInt64LE(BigInt(at + d.length), 8); l.writeUInt32LE(1, 16); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(65535, 8); e.writeUInt16LE(65535, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(0xffffffff, 16); fs.writeFileSync(many, Buffer.concat([...parts, d, z, l, e])); }
    ok('abre mundo com mais de 65535 arquivos', /foi trazido/.test(await give(o, many)), await o.textContent('#copiaDiz'));
    ok('sem perder nenhum', await o.evaluate(async () => { const r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), g = (s, m) => new Promise(k => { const q = d.transaction(s).objectStore(s)[m](); q.onsuccess = () => k(q.result); }), w = (await g('mundos', 'getAll')).sort((a, b) => b.at - a.at)[0].id, n = (await g('chunks', 'getAllKeys')).filter(k => k.startsWith(w + '/')).length; d.close(); return n; }) === total);
    // arquivos ruins: recusa com aviso e a lista fica como estava
    const n = (await names(o)).length, broken = path.join(shots, 'ruim.zip'), cut = (f, m) => { const c = Buffer.from(good); m(c); fs.writeFileSync(broken, c); return f; };
    const bad = { vazio: Buffer.alloc(0), texto: Buffer.from('nao sou uma copia'), cortado: good.subarray(0, good.length >> 1), semfim: good.subarray(0, good.length - 30), ruido: Buffer.from(good.map((x, i) => i % 997 === 500 ? x ^ 255 : x)), outrozip: Buffer.from('504b0506' + '00'.repeat(18), 'hex') };
    for (const k in bad) { fs.writeFileSync(broken, bad[k]); const t = await give(o, broken); ok('recusa arquivo ' + k, /não é uma cópia|danificad/.test(t) && (await names(o)).length === n, t); }
    ok('recusa nao deixa sobra no banco', await o.evaluate(async () => { const r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), g = s => new Promise(k => { const q = d.transaction(s).objectStore(s).getAllKeys(); q.onsuccess = () => k(q.result); }), w = new Set(await g('mundos')), c = await g('chunks'); d.close(); return c.every(k => w.has(k.split('/')[0])); }));
    // cabe em telas de celular, com texto normal e maior; a miniatura nem sempre fica pronta, entao entra a forca
    await o.evaluate(async () => { const c = document.createElement('canvas'); c.width = 172; c.height = 98; const f = c.toDataURL('image/jpeg'), r = indexedDB.open('vortex', 1), d = await new Promise(k => r.onsuccess = () => k(r.result)), t = d.transaction('mundos', 'readwrite'), s = t.objectStore('mundos'), q = s.getAll(); q.onsuccess = () => q.result.forEach(w => s.put({ ...w, foto: f })); await new Promise(k => t.oncomplete = k); d.close(); });
    await o.reload(); await until(o, () => window.VORTEX && document.querySelectorAll('.mundo img').length > 2); await o.click('#abreMundos');
    await o.evaluate(() => { document.getElementById('copiaDiz').textContent = 'Este arquivo não é uma cópia de mundo de Vortex ou está danificado.'; });
    for (const big of [0, 1]) for (const [width, height] of [[360, 640], [568, 320], [412, 840], [960, 540]]) {
      await o.setViewportSize({ width, height }); await o.evaluate(v => document.documentElement.classList.toggle('textoGrande', !!v), big); await wait(250);
      const r = await o.evaluate(() => { const s = document.getElementById('mundos'); return [...s.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > s.getBoundingClientRect().right + 1 || r.width < 40 || r.height < 24 || e.scrollWidth > e.clientWidth + 1; }).map(e => e.textContent); });
      ok(`botoes inteiros em ${width}x${height}${big ? ' com texto maior' : ''}`, !r.length, r);
      if (shots) await o.screenshot({ path: `${shots}/copias-${width}x${height}-${big}.png` });
    }
    ok('sem erros no console', !p.bad.length && !o.bad.length, [p.bad, o.bad]);
  },
  /** Conversa, comandos e tela de queda so com o dedo, em varios tamanhos, com texto normal e maior. */
  async conversatoque(b) {
    const p = await open(b, null, { ...devices['Pixel 7 landscape'] });
    await create(p, '4242', 'explorar'); await say(p, '/hora dia', '/dificuldade 1');
    const free = q => p.evaluate(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return (r.width > 28 && r.height > 28 || !e.matches('button,input')) && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && (t === e || e.contains(t)); }, q);
    const sizes = [[568, 320], [863, 360], [360, 640], [412, 840], [820, 1180]];
    let hour = 1000;
    for (const big of [false, true]) for (const [width, height] of sizes) {
      const n = `${width}x${height}${big ? ' texto maior' : ''}`;
      await p.setViewportSize({ width, height }); await p.evaluate(b => document.documentElement.classList.toggle('textoGrande', b), big); await wait(300);
      await p.locator('#pausa').tap(); await p.locator('#pausaFala').tap(); await wait(200);
      ok('conversa a mao em ' + n, await free('#falaTexto') && await free('#falaVai') && await free('#falaSai') && await p.evaluate(() => { const r = document.getElementById('fala').getBoundingClientRect(); return r.bottom < innerHeight * .4 && document.activeElement.id === 'falaTexto'; }));
      if (!big || width === 568) await p.screenshot({ path: `${shots}/conversa-${width}${big ? '-maior' : ''}.png` });
      if (width === 568 || width === 360) {
        hour += 2000; await p.fill('#falaTexto', '/hora ' + hour); await p.locator('#falaVai').tap();
        ok('comando enviado pelo toque em ' + n, await until(p, h => Math.abs(VORTEX.info().state.hora % 24000 - h) < 200, hour) && !await p.isVisible('#fala'), (await info(p)).state.hora);
      } else { await p.locator('#falaSai').tap(); ok('e fecha sem enviar em ' + n, !await p.isVisible('#fala')); }
    }
    const q = (await info(p)).pos; await go(p, q[0], q[1] + 70, q[2]);
    ok('queda', await p.waitForSelector('#morte', { state: 'visible', timeout: 25000 }).then(() => true, () => false)); await wait(700);
    for (const big of [false, true]) for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height }); await p.evaluate(b => document.documentElement.classList.toggle('textoGrande', b), big); await wait(300);
      ok(`tela de queda inteira em ${width}x${height}${big ? ' texto maior' : ''}`, await free('#renasce') && await free('#desiste') && await free('#causa'));
      if (width < 600) await p.screenshot({ path: `${shots}/queda-${width}${big ? '-maior' : ''}.png` });
    }
    await p.locator('#renasce').tap(); ok('renasce pelo toque', await until(p, () => VORTEX.info().life === 20 && !VORTEX.info().state.morto));
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** Nuvens, mar e chao molhado seguem sem salto ao cruzar x = 0, cada 1024 blocos e cada hora de jogo. */
  async emenda(b) {
    const p = await open(b, { q: 2, r: 4, nit: 1 }); await create(p, '4242', 'criar');
    await say(p, '/modo 3', '/hora 6000'); await go(p, .5, 150, 40.5); await until(p, () => Math.abs(VORTEX.info().pos[0]) < 2 && VORTEX.info().sections > 20, null, 30000); await wait(1500);
    for (const [n, pitch] of [['ceu', -50], ['chao', 50]]) {
      await p.evaluate(v => VORTEX.look(45, v), pitch); await wait(600);
      const o = await p.evaluate(() => ({ comum: VORTEX.seam(3.3, 150), zero: VORTEX.seam(0, 100), mil: VORTEX.seam(1024, 100), atras: VORTEX.seam(-2048, 100), hora: VORTEX.seam(.5, 3600, true), longe: VORTEX.seam(51000, 30000) }));
      if (n === 'ceu') await p.screenshot({ path: `${shots}/emenda.png` });
      for (const k of ['zero', 'mil', 'atras', 'hora', 'longe']) ok(`${n} sem salto: ${k}`, o[k] <= o.comum * 2 + .002, o);
    }
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** As linhas da conversa nao cobrem medidores, mapa, tarefa nem botoes; a dificuldade mudada por comando fica. */
  async linhas(b) {
    for (const touch of [false, true]) {
      const p = await open(b, { q: 0, r: 3 }, touch ? { ...devices['Pixel 7 landscape'] } : {}); await create(p, '4242', 'explorar');
      for (const big of [0, 1]) for (const [width, height] of touch ? [[863, 360], [667, 375], [568, 320], [412, 840], [360, 640]] : [[1920, 1080], [1366, 768], [1180, 700], [960, 525], [800, 600]]) {
        await p.setViewportSize({ width, height }); await p.evaluate(v => document.documentElement.classList.toggle('textoGrande', !!v), big);
        await say(p, '/invocar um_ser_que_nao_existe_de_jeito_nenhum', '/lista'); // tela baixa mostra so a ultima linha: espera a resposta nova, nao uma quantidade
        ok(`resposta na tela em ${width}x${height}${touch ? ' no toque' : ''}${big ? ' texto maior' : ''}`, await until(p, () => { const l = VORTEX.info().state.conversa, d = document.querySelector('#conversa div:last-child'); return l[0].s < 2 && l[0].t.startsWith('No mundo') && l[1].t.startsWith('Não deu certo') && d && d.textContent === l[0].t && d.checkVisibility(); })); await wait(500);
        const r = await p.evaluate(() => { const c = document.getElementById('conversa').getBoundingClientRect(), o = c.height < 10 ? ['vazia'] : []; for (const q of ['#medidores', '#barra', '#mini', '#tarefas', '#pausa', '#abre', '#livro', '#carta', '#poe', '#pula', '#abaixa']) { const e = document.querySelector(q).getBoundingClientRect(), x = Math.min(e.right, c.right) - Math.max(e.left, c.left), y = Math.min(e.bottom, c.bottom) - Math.max(e.top, c.top); if (e.width && x > 2 && y > 7) o.push(`${q} ${x | 0}x${y | 0}`); } return o; });
        ok(`conversa livre em ${width}x${height}${touch ? ' no toque' : ''}${big ? ' texto maior' : ''}`, !r.length, r);
      }
      if (!touch) {
        await p.evaluate(() => document.documentElement.classList.remove('textoGrande')); await p.setViewportSize({ width: 960, height: 540 }); await say(p, '/clima chuva', '/dificuldade 3'); await wait(900);
        await p.evaluate(() => document.getElementById('pausa').click()); await p.click('#sai'); await until(p, () => document.querySelector('.mundo .abre') && !document.getElementById('menu').classList.contains('oculto'));
        ok('lista mostra a dificuldade nova', /difícil/.test(await p.textContent('.mundo small')), await p.textContent('.mundo small'));
      }
      ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
    }
  },
  /** O que no computador pede botao direito, Q ou duas teclas juntas, feito so com o dedo. */
  async dedos(b) {
    const p = await open(b, null, { ...devices['Pixel 7'] });
    await create(p, '4242', 'explorar'); await say(p, '/hora dia', '/dificuldade 0', '/dar pedra 40'); await wait(500);
    const bag = () => p.evaluate(() => { const b = VORTEX.info().bag; return { v: b.vagas.map(s => s && [VORTEX.items[s[0]].k, s[1]]), c: b.cursor && b.cursor[1] }; });
    const slot = i => p.locator(`#bolsa .vaga[data-a="0"][data-s="${i}"]`);
    const total = async () => { const x = await bag(); return x.v.filter(s => s && s[0] === 'pedra').reduce((a, s) => a + s[1], 0) + (x.c || 0); };
    const at = (await bag()).v.findIndex(s => s && s[0] === 'pedra'), free = 20;
    for (const [width, height, big] of [[360, 640], [568, 320], [360, 640, true]]) {
      const n = `${width}x${height}${big ? ' texto maior' : ''}`;
      await p.setViewportSize({ width, height }); await p.evaluate(b => document.documentElement.classList.toggle('textoGrande', b), !!big); await wait(300);
      await p.locator('#abre').tap(); await wait(300);
      const row = () => p.evaluate(() => [...document.querySelectorAll('#bolsa section:first-child>.linha button')].filter(e => e.checkVisibility()).filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || e.scrollWidth > e.clientWidth + 1; }).map(e => e.id));
      const bad = await row(); await p.screenshot({ path: `${shots}/dedos-${width}${big ? '-maior' : ''}.png` });
      ok('botoes da mochila inteiros em ' + n, !bad.length, bad);
      if (big) { await p.locator('#fecha').tap(); continue; }
      const had = await total(), s0 = (await bag()).v[at][1];
      await p.locator('#metade').tap(); await slot(at).tap();
      ok('metade da pilha pelo toque em ' + n, await until(p, h => VORTEX.info().bag.cursor && VORTEX.info().bag.cursor[1] === h, Math.ceil(s0 / 2)), await bag());
      await slot(free).tap(); await until(p, i => VORTEX.info().bag.vagas[i], free); await slot(free).tap();
      ok('e larga um por vez em ' + n, await until(p, i => VORTEX.info().bag.vagas[i][1] === 2, free) && await total() === had, await bag());
      const c = (await bag()).c;
      ok('soltar aparece com item na mao em ' + n, await p.isVisible('#solta') && !(await row()).length);
      await p.locator('#solta').tap();
      ok('e joga no chao em ' + n, await until(p, () => !VORTEX.info().bag.cursor) && await total() === had - c && !await p.isVisible('#solta'), [had, c, await total()]);
      await p.locator('#metade').tap(); await slot(free).tap(); await until(p, () => VORTEX.info().bag.cursor); await slot(at).tap(); await until(p, () => !VORTEX.info().bag.cursor);
      await p.locator('#fecha').tap(); await until(p, () => VORTEX.info().screen === null); await wait(300);
      const q = (await info(p)).pos; await go(p, q[0] + 12, q[1] + 3, q[2]); await wait(900);
    }
    await p.evaluate(() => document.documentElement.classList.remove('textoGrande'));
    const stuck = () => p.evaluate(() => document.getElementById('abaixa').classList.contains('preso'));
    const cdp = await p.context().newCDPSession(p), spot = await p.locator('#abaixa').boundingBox();
    // a hora vai em cada toque: a maquina lenta nao estica o intervalo
    const twice = async () => { const t0 = Date.now() / 1000; for (const [k, type] of ['touchStart', 'touchEnd', 'touchStart', 'touchEnd'].entries()) await cdp.send('Input.dispatchTouchEvent', { type, timestamp: t0 + k * .06, touchPoints: type === 'touchStart' ? [{ x: spot.x + 20, y: spot.y + 20 }] : [] }); };
    await p.locator('#abaixa').tap(); await wait(600); ok('um toque nao prende agachado', !await stuck());
    await twice(); await wait(300); ok('dois toques prendem', await stuck());
    await p.screenshot({ path: shots + '/dedos-agachado.png' });
    await wait(500); await p.locator('#abaixa').tap(); await wait(300); ok('mais um levanta', !await stuck());
    await twice(); await wait(200); await p.locator('#pausa').tap(); await p.locator('#volta').tap(); await wait(300);
    ok('pausar levanta', !await stuck());
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** Agachado, a oferenda da mao vira bencao no altar; de pe, ele abre a oficina. */
  async bencao(b) {
    const p = await open(b, { q: 0, r: 3 });
    await create(p, '4242', 'explorar'); await say(p, '/hora dia', '/dificuldade 0', '/dar altar 1', '/dar po_lume 13');
    await has(p, 'altar'); await has(p, 'po_lume', 13); await grab(p);
    const click = () => p.mouse.click(480, 270, { button: 'right', delay: 70 }), dust = () => p.evaluate(() => VORTEX.info().bag.vagas.reduce((n, v) => n + (v && VORTEX.items[v[0]].k === 'po_lume' ? v[1] : 0), 0));
    const heard = t => until(p, t => document.getElementById('conversa').textContent.includes(t), t, 5000);
    await wield(p, 'altar');
    for (let a = 0; a < 360; a += 45) {
      await p.evaluate(a => VORTEX.look(a, 50), a); await wait(250); await click();
      if (await until(p, () => { const a = VORTEX.info().aim; return a && VORTEX.at(a[0], a[1], a[2]) === 'altar'; }, null, 1200)) break;
    }
    await wield(p, 'po_lume'); await wait(300); await click();
    ok('de pe abre a oficina', await until(p, () => VORTEX.info().screen === 3), (await info(p)).aim);
    ok('e conta o que a oferenda da', await heard('Lume de Dentro'), await p.textContent('#conversa'));
    await p.keyboard.press('Escape'); await grab(p);
    await p.keyboard.down('KeyC'); await wait(400); await click();
    ok('agachado gasta seis', await until(p, () => VORTEX.info().bag.vagas.some(v => v && VORTEX.items[v[0]].k === 'po_lume' && v[1] === 7)), await dust());
    ok('o efeito aparece com a barrinha', await until(p, () => /Regenera/.test(document.getElementById('efeitos').textContent)), await p.textContent('#efeitos'));
    ok('nao abre a oficina', (await info(p)).screen === null);
    await p.screenshot({ path: shots + '/bencao.png' });
    await wait(500); await click();
    ok('no mesmo dia avisa e nao gasta', await heard('Volte amanh') && await dust() === 7, await dust());
    await p.keyboard.up('KeyC');
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  /** Os icones 3D entram na placa depois do menu: la tem de chegar o mesmo que foi pintado. */
  async camadas(b) {
    const check = p => p.evaluate(() => {
      const { gl, V } = VORTEX, f = gl.createFramebuffer(), was = gl.getParameter(gl.FRAMEBUFFER_BINDING), bad = [], got = new Uint8Array(4096);
      let blank = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (const [unit, get] of [[0, i => V.pixels(i)], [4, i => V.material(i)]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        const t = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY);
        for (let i = 0; i < V.layers(); i++) {
          gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i);
          gl.readPixels(0, 0, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, got);
          const px = get(i);
          if (got.every(v => !v)) blank++;
          if (px.some((c, k) => got[k * 4] !== (c >> 16 & 255) || got[k * 4 + 1] !== (c >> 8 & 255) || got[k * 4 + 2] !== (c & 255) || got[k * 4 + 3] !== c >>> 24)) bad.push([unit, i]);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, was);
      return { bad: bad.slice(0, 5), blank, n: V.layers() };
    });
    const late = p => p.evaluate(() => { let n = 0; for (let i = 0; i < VORTEX.V.layers(); i++) if (VORTEX.V.late(i)) n++; return n; });
    const p = await open(b, { q: 2, r: 4 }), n = await late(p);
    ok('o menu abre antes de pintar os icones 3D', n > 20, n);
    ok('eles chegam sozinhos com o menu parado', await until(p, () => { for (let i = 0; i < VORTEX.V.layers(); i++) if (VORTEX.V.late(i)) return false; return true; }, null, 20000));
    await wait(300);
    const a = await check(p);
    ok('menu parado: placa igual ao pintado', !a.bad.length && a.blank < 3, a);
    ok('sem erros no menu', !p.bad.length && await p.evaluate(() => VORTEX.gl.getError()) === 0, p.bad);
    const q = await open(b, { q: 2, r: 4 });
    await create(q, '5', 'criar');
    ok('entrando logo, nada fica para tras', await late(q) === 0);
    const z = await check(q);
    ok('entrando logo: placa igual ao pintado', !z.bad.length && z.blank < 3, z);
    ok('sem erros no mundo', !q.bad.length && (await info(q)).err === 0, q.bad);
  },
  async efeitos(b) {
    const p = await open(b, { q: 0, r: 4 });
    await create(p, '4242', 'explorar');
    await say(p, '/dificuldade 0', '/dar cafe_coado 2');
    ok('recebe o café', await has(p, 'cafe_coado'));
    const rows = () => p.evaluate(() => [...document.querySelectorAll('#efeitos > div')].map(d => ({ t: d.firstElementChild.textContent, w: parseFloat(d.lastElementChild.style.width), c: d.lastElementChild.style.background, h: d.lastElementChild.getBoundingClientRect().height })));
    ok('sem efeito, nada na tela', !(await rows()).length);
    await grab(p); await wield(p, 'cafe_coado'); await p.evaluate(() => VORTEX.look(0, -60));
    const drink = async () => { await p.mouse.down({ button: 'right' }); await wait(2500); await p.mouse.up({ button: 'right' }); };
    await drink();
    ok('aparece o efeito', await until(p, () => document.querySelectorAll('#efeitos > div').length > 0), await info(p).then(i => i.bar));
    const a = (await rows())[0];
    ok('nome, tempo e cor', /[A-Za-zÀ-ú ]+ \d+:\d\d$/.test(a.t) && /rgb/.test(a.c) && a.h >= 2, a);
    ok('comeca cheia', a.w > 85, a);
    await p.evaluate(() => { window.LINHA = document.querySelector('#efeitos > div'); });
    await wait(6000);
    const z = (await rows())[0];
    ok('a barra diminui', z.w < a.w && z.w > 0, [a, z]);
    ok('a linha e a mesma, sem refazer o HTML', await p.evaluate(() => LINHA === document.querySelector('#efeitos > div')));
    await p.screenshot({ path: shots + '/efeitos.png' });
    await drink();
    ok('tomar de novo enche a barra', (await rows())[0].w > z.w, [z, await rows()]);
    const g = await p.evaluate(() => { VORTEX.say('/dar espada_ferro 1'); return new Promise(r => setTimeout(() => { const i = VORTEX.info().bag.vagas.findIndex(v => v && VORTEX.items[v[0]].k === 'espada_ferro'); r([VORTEX.V.gains(i), VORTEX.V.gains(-1), VORTEX.V.gains(35)]); }, 1500)); });
    ok('forja explica o proximo nivel', /Dano [\d,]+ → [\d,]+ · Resistência \d+ → \d+/.test(g[0]) && !g[1] && !g[2], g);
    ok('sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  },
  async fotos(b) {
    const p = await open(b, { q: 2, r: 5 });
    await create(p, '42', 'criar');
    await p.evaluate(() => VORTEX.V.fly(true));
    for (const [n, x, y, z, a, i, t] of [['praia', -60, 92, 60, 140, 22, 3000], ['noite-alta', -30, 82, -40, 60, 8, 18000], ['caverna', 3, 23, 1059, 0, 5, 6000]]) {
      await p.evaluate(([x, y, z, a, i, t]) => { VORTEX.say(`/tp ${x + .5} ${y} ${z + .5}`); VORTEX.say('/hora ' + t); VORTEX.look(a, i); }, [x, y, z, a, i, t]);
      await until(p, () => VORTEX.info().sections > 50, null, 15000);
      await wait(4500);
      await p.screenshot({ path: `${shots}/${n}.png` });
    }
    ok('qualidade alta sem erros', !p.bad.length && (await info(p)).err === 0, p.bad);
  }
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, f] of Object.entries(parts)) if (!only || only === n) { try { await f(b); } catch (e) { ok(n, false, String(e.message).slice(0, 400)); } }
  await b.close();
  console.log(passed + ' aprovados, ' + failed + ' falhas');
  process.exit(failed ? 1 : 0);
})();
