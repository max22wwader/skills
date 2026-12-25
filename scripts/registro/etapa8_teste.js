// Teste da Etapa 8 (itens 14 e 17): leite e la, e save em IndexedDB com migracao do localStorage.
// Uso: node scripts/registro/etapa8_teste.js
const { chromium } = require('playwright');
const path = require('path');
const os = require('os');
const fs = require('fs');
(async () => {
  const html = 'file://' + path.resolve(__dirname, '..', '..', 'web2d', 'aetherion_soulknight.html');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth_prof_'));
  const out = {};
  const erros = [];
  // --- 14: leite e la (vaca e ovelha) ---
  {
    const b = await chromium.launch({ args: ['--no-sandbox'] });
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    p.on('pageerror', e => erros.push(String(e)));
    await p.goto(html); await p.waitForTimeout(900); await p.evaluate(() => startGame()); await p.waitForTimeout(400);
    await p.evaluate(() => {
      SAVE.mats.madeira = 40; SAVE.animais = []; SAVE.produtos = {}; SAVE.cercas = []; SAVE.racao = 0;
      const ring = []; for (let x = 200; x <= 203; x++) { ring.push([x, 200], [x, 203]); } for (let y = 201; y <= 202; y++) { ring.push([200, y], [203, y]); }
      ring.forEach(([x, y]) => buildFence(x, y));
      SAVE.animais.push({ sp: 'vaca', x: 201 * T + 8, y: 201 * T + 8, fome: 100, idade: 60, adulto: true, prod: 0, pronto: false, cd: 0, wt: 9, tx: 0, ty: 0 });
      SAVE.animais.push({ sp: 'ovelha', x: 202 * T + 8, y: 202 * T + 8, fome: 100, idade: 60, adulto: true, prod: 0, pronto: false, cd: 0, wt: 9, tx: 0, ty: 0 });
    });
    await p.evaluate(() => { animalsUpdate(46); animalsUpdate(61); });
    out.vacaProntaLeite = await p.evaluate(() => SAVE.animais[0].pronto);
    out.ovelhaProntaLa = await p.evaluate(() => SAVE.animais[1].pronto);
    // jogador exatamente sobre o animal: o jogo atende o mais proximo, e o outro pode andar para perto
    // coleta com nova tentativa: sob carga o E pode cair antes do animal entrar no alcance; pronto so vira falso ao colher
    for (const idx of [0, 1]) {
      for (let tent = 0; tent < 5; tent++) {
        await p.evaluate(i => { P.x = SAVE.animais[i].x; P.y = SAVE.animais[i].y; P.vx = P.vy = 0; }, idx);
        await p.keyboard.press('e'); await p.waitForTimeout(200);
        const feito = await p.evaluate(i => !SAVE.animais[i].pronto, idx);
        if (feito) break;
      }
    }
    out.produtos = await p.evaluate(() => ({ leite: (SAVE.itens || {}).leite || 0, la: (SAVE.produtos || {}).la || 0 }));
    await b.close();
  }
  // --- 17: fechar e reabrir; save em IndexedDB; migracao do localStorage ---
  {
    // 1) perfil novo: localStorage antigo e sem IndexedDB
    let ctx = await chromium.launchPersistentContext(dir, { args: ['--no-sandbox'], viewport: { width: 960, height: 540 } });
    let p = ctx.pages()[0] || await ctx.newPage();
    p.on('pageerror', e => erros.push(String(e)));
    await p.goto(html); await p.waitForTimeout(600);
    await p.evaluate(() => { localStorage.setItem(SKEY, JSON.stringify({ coins: 555, cercas: [], _t: 1 })); });
    await p.reload();
    await p.waitForFunction(() => SAVE.coins === 555, null, { timeout: 8000, polling: 100 }).catch(() => {});
    await p.waitForFunction(() => saveDbGet().then(s => !!s && s.coins === 555), null, { timeout: 8000, polling: 100 }).catch(() => {});
    out.migracao_coins_jogo = await p.evaluate(() => SAVE.coins);
    out.migracao_idb = await p.evaluate(() => saveDbGet().then(s => s && s.coins));
    // 2) grava progresso novo e fecha o navegador
    await p.evaluate(() => { SAVE.coins = 777; save(); });
    await p.waitForFunction(() => saveDbGet().then(s => s && s.coins === 777), null, { timeout: 8000, polling: 100 }).catch(() => {});
    await ctx.close();
    // 3) reabre apagando o localStorage antes do jogo: o progresso tem de vir do IndexedDB
    ctx = await chromium.launchPersistentContext(dir, { args: ['--no-sandbox'], viewport: { width: 960, height: 540 } });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('rm_ls')) { localStorage.removeItem('aetherion2d_save_v1'); sessionStorage.setItem('rm_ls', '1') } });
    p = ctx.pages()[0] || await ctx.newPage();
    p.on('pageerror', e => erros.push(String(e)));
    await p.goto(html);
    await p.waitForFunction(() => SAVE.coins === 777, null, { timeout: 8000, polling: 100 }).catch(() => {});
    out.reaberto_coins = await p.evaluate(() => SAVE.coins);
    out.reaberto_ls_vazio = await p.evaluate(() => localStorage.getItem(SKEY) === null);
    await ctx.close();
  }
  out.erros = erros.length ? erros : 'nenhum';
  console.log(JSON.stringify(out, null, 1));
  const ok = out.vacaProntaLeite && out.ovelhaProntaLa && out.produtos.leite === 1 && out.produtos.la === 1 && out.migracao_coins_jogo === 555 && out.migracao_idb === 555 && out.reaberto_coins === 777 && erros.length === 0;
  process.exit(ok ? 0 : 1);
})();
