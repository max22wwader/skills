'use strict';
// Roda DEPOIS do jogo: escala, foco, save em arquivo, controle de videogame e painel de opcoes.
// Usa as funcoes e a arte do proprio jogo (btn, frame, txt) para manter a identidade visual.
{
  const aplicaCfg = c => { if (!c) return; DK.cfg = c; G.showFps = c.mostrarFps; fit(); };
  const muda = p => desktop.definir(p).then(aplicaCfg);

  /* ---- escala ---- */
  // o fit() do jogo ja preenche a janela sem esticar; as outras escalas travam a area visivel em 16:9
  const fitJogo = fit;
  fit = () => {
    fitJogo();
    if (DK.cfg.escala !== 'preencher') {
      CW = CW0; CH = CH0; W = CW / SC; H = CH / SC; CVW = CW / VS; CVH = CH / VS; HUW = CW / 2; HUH = CH / 2; HS = W / HUW;
      const bw = Math.round(CW * QF), bh = Math.round(CH * QF); if (cv.width !== bw) cv.width = bw; if (cv.height !== bh) cv.height = bh;
      const d = devicePixelRatio || 1; let s = Math.min(innerWidth * d / CW, innerHeight * d / CH); if (DK.cfg.escala === 'inteira' && s >= 1) s = Math.floor(s);
      cv.style.width = Math.floor(CW * s) / d + 'px'; cv.style.height = Math.floor(CH * s) / d + 'px';
    }
    ctx.imageSmoothingEnabled = false; cv.style.imageRendering = DK.cfg.filtro === 'suave' ? 'auto' : 'pixelated';
  };
  addEventListener('resize', () => fit());
  // com limite de 30 FPS o intervalo longo e escolha do jogador, nao lentidao: a qualidade AUTO nao deve cair
  const qA = qualAuto; qualAuto = gap => { if (DK.cfg.fps !== 30) qA(gap); };

  /* ---- foco e save ---- */
  const jogando = () => !G.hudEdit && G.scene === 'play' && !G.modal && !G.dlg && !G.over && !G.dying && !G.fade;
  desktop.aoFoco(f => { if (!f && DK.cfg.pausarSemFoco && jogando() && !G.paused && !G.hist) { G.paused = true; G.pm = 0; } });
  DK.telaCheia = () => muda({ modo: DK.cfg.modo === 'telaCheia' ? 'janela' : 'telaCheia' });
  let ultimo = 0;
  const copia = () => { if (SAVE_READY && SAVE._t && SAVE._t !== ultimo) { ultimo = SAVE._t; desktop.gravarSave(JSON.stringify(SAVE)); } };
  setInterval(copia, 10000);
  desktop.aoEncerrar(() => { try { if (SAVE_READY) { save(); copia(); } } catch (e) { console.error(e); } desktop.encerrado(); });

  /* ---- painel de opcoes ---- */
  const pn = { on: false, aba: 0, sel: 0 };
  const ACOES = [['KeyW', 'CIMA'], ['KeyS', 'BAIXO'], ['KeyA', 'ESQUERDA'], ['KeyD', 'DIREITA'], ['KeyJ', 'ATACAR'], ['ShiftLeft', 'ESQUIVA'], ['KeyE', 'INTERAGIR'], ['KeyF', 'HABILIDADE 1'], ['KeyR', 'HABILIDADE 2'],
    ['KeyV', 'LANCAR MAGIA'], ['KeyC', 'TROCAR MAGIA'], ['KeyG', 'GRIMORIO'], ['KeyQ', 'TROCAR ARMA'], ['KeyZ', 'POCAO VIDA'], ['KeyX', 'POCAO ENERGIA'], ['Tab', 'BOLSA'], ['KeyB', 'PULAR/CONSTRUIR'], ['KeyN', 'AGACHAR'],
    ['KeyT', 'MACHADO'], ['KeyY', 'PICARETA'], ['KeyL', 'SOLTAR ANIMAL'], ['KeyP', 'PAUSA'], ['KeyM', 'SOM']];
  const RESERVADAS = /^(Escape|Enter|F\d+|Arrow.*|Meta.*|Alt.*|Digit\d|Numpad.*)$/;
  const nomeTecla = c => ({ ShiftLeft: 'SHIFT E', ShiftRight: 'SHIFT D', ControlLeft: 'CTRL E', ControlRight: 'CTRL D', Space: 'ESPACO', Backquote: 'ACENTO' })[c] || c.replace(/^Key/, '').toUpperCase();
  const teclaDe = a => DK.cfg.teclas[a] || a;
  const remapeia = (acao, fis) => { // troca as duas acoes de lugar: nenhuma fica sem tecla
    const t = { ...DK.cfg.teclas }, atual = t[acao] || acao; if (fis === atual) return;
    let dona = Object.keys(t).find(a => t[a] === fis); if (!dona && !t[fis]) dona = fis;
    t[acao] = fis; if (dona) t[dona] = atual;
    for (const a in t) if (t[a] === a) delete t[a];
    muda({ teclas: t });
  };
  // dicas do jogo com as teclas que o jogador escolheu; sem remapeamento o texto passa direto
  const curta = a => nomeTecla(teclaDe(a)).replace(/ [ED]$/, ''), letra = l => curta('Key' + l);
  const dica = s => {
    if (pn.on || !Object.keys(DK.cfg.teclas).length || typeof s !== 'string') return s;
    if (s === 'SHIFT') return curta('ShiftLeft'); if (/^[FR]$/.test(s)) return letra(s);
    if (s.startsWith('WASD/SETAS MOVER')) return ['W', 'A', 'S', 'D'].map(letra).join('') + '/SETAS MOVER  ' + letra('J') + '/ESPACO ATACAR  ' + curta('ShiftLeft') + ' ESQUIVA';
    if (s.includes('  Z/X POCOES  TAB BOLSA')) return s.replace(/^F /, letra('F') + ' ').replace('  R ', '  ' + letra('R') + ' ').replace('  Q TROCAR  Z/X POCOES  TAB BOLSA', '  ' + letra('Q') + ' TROCAR  ' + letra('Z') + '/' + letra('X') + ' POCOES  ' + curta('Tab') + ' BOLSA');
    return s.replace(/(^|\s)([EZXCVQM]):/g, (m, e, l) => e + letra(l) + ':').replace(/\(([VUFR])\)/g, (m, l) => '(' + letra(l) + ')').replace('APERTE E PARA', 'APERTE ' + letra('E') + ' PARA');
  };
  DK.dica = dica; const tx0 = txt, tO0 = txtO; txt = (s, ...r) => tx0(dica(s), ...r); txtO = (s, ...r) => tO0(dica(s), ...r);
  // save da versao do navegador (botao BAIXAR SAVE na pausa): o progresso atual fica guardado na pasta de saves
  const importa = async () => {
    const t = await desktop.importarSave(SAVE._t ? JSON.stringify(SAVE) : ''); if (!t) return;
    const n = JSON.parse(t); for (const k in SAVE) delete SAVE[k]; Object.assign(SAVE, n); SAVE._t = ultimo = Date.now();
    localStorage.setItem(SKEY, JSON.stringify(SAVE)); await saveDbPut(JSON.parse(JSON.stringify(SAVE))); SAVE_READY = false; desktop.gravarSave(JSON.stringify(SAVE)); desktop.recarregar();
  };
  const captura = a => { pn.espera = a; DK.captura = c => { DK.captura = null; pn.espera = null; if (c === 'Escape') return; if (RESERVADAS.test(c) || !/^[A-Za-z0-9]{1,24}$/.test(c)) { sfx('hurt'); return; } remapeia(a, c); sfx('ui'); }; };
  const simNao = v => v ? 'SIM' : 'NAO';
  const linhas = () => {
    const c = DK.cfg, lista = (rot, k, vs, nome, off) => ({ rot, val: nome(c[k]), off, ir: d => muda({ [k]: vs[(Math.max(0, vs.indexOf(c[k])) + d + vs.length) % vs.length] }) });
    return [
      lista('MODO DE TELA', 'modo', ['janela', 'semBordas', 'telaCheia'], v => ({ janela: 'JANELA', semBordas: 'SEM BORDAS', telaCheia: 'TELA CHEIA' })[v]),
      lista('TAMANHO DA JANELA', 'tamanho', ['auto', ...c.resolucoes], v => v === 'auto' ? 'AUTOMATICO' : v.toUpperCase(), c.modo !== 'janela'),
      lista('ESCALA', 'escala', ['preencher', 'proporcional', 'inteira'], v => ({ preencher: 'PREENCHER', proporcional: '16:9', inteira: '16:9 INTEIRA' })[v]),
      { rot: 'QUALIDADE GRAFICA', val: QNOME[qualAtual()], ir: () => qualCiclo() },
      lista('FILTRO', 'filtro', ['nitido', 'suave'], v => v.toUpperCase()),
      lista('LIMITE DE FPS', 'fps', [0, 30, 60, 120], v => v ? String(v) : 'VSYNC'),
      lista('MOSTRAR FPS', 'mostrarFps', [false, true], simNao),
      lista('PAUSAR SEM FOCO', 'pausarSemFoco', [true, false], simNao),
      lista('SENSIBILIDADE DO CONTROLE', 'sensibilidade', [1, 2, 3, 4, 5], String),
    ];
  };
  const abre = () => { pn.on = true; pn.aba = 0; pn.sel = 0; sfx('ui'); };
  const fecha = () => { pn.on = false; DK.captura = null; pn.espera = null; sfx('ui'); };
  function teclasPainel() {
    if (KP.Escape || KP.F10) return fecha();
    const tab = pn.aba === 0, n = tab ? linhas().length : ACOES.length, col = tab ? n : 12;
    if (KP.Tab || KP.KeyQ) { pn.aba ^= 1; pn.sel = 0; sfx('ui'); return; }
    if (KP.ArrowUp || KP.KeyW) pn.sel = (pn.sel + n - 1) % n; if (KP.ArrowDown || KP.KeyS) pn.sel = (pn.sel + 1) % n;
    const d = (KP.ArrowRight || KP.KeyD ? 1 : 0) - (KP.ArrowLeft || KP.KeyA ? 1 : 0), ok = KP.Enter || KP.Space;
    if (tab) { const l = linhas()[pn.sel]; if ((d || ok) && !l.off) { l.ir(d || 1); sfx('ui'); } }
    else { if (d) pn.sel = pn.sel >= col ? pn.sel - col : Math.min(n - 1, pn.sel + col); if (ok) captura(ACOES[pn.sel][0]); }
  }
  function desenhaPainel() {
    ctx.fillStyle = 'rgba(8,6,14,.9)'; ctx.fillRect(0, 0, W, H); const w = 380, h = 242, x = Math.round((W - w) / 2), y = 14; frame(x, y, w, h);
    btn(x + 12, y + 8, 110, 16, 'VIDEO E JOGO', () => { pn.aba = 0; pn.sel = 0; }, 1, pn.aba ? '#8F7440' : '#ffd76a');
    btn(x + 128, y + 8, 110, 16, 'TECLAS', () => { pn.aba = 1; pn.sel = 0; }, 1, pn.aba ? '#ffd76a' : '#8F7440');
    btn(x + w - 26, y + 8, 16, 16, 'X', fecha, 1, '#c0392b');
    if (!pn.aba) {
      linhas().forEach((l, i) => {
        const ry = y + 31 + i * 18, s = i === pn.sel; if (s) { ctx.fillStyle = 'rgba(224,159,62,.16)'; ctx.fillRect(x + 8, ry - 1, w - 16, 16); }
        txt(l.rot, x + 14, ry + 5, l.off ? '#6b6470' : s ? '#ffd76a' : '#e0d8c8'); const bx = x + 200;
        if (l.off) { txt('SO NO MODO JANELA', bx + 82, ry + 5, '#6b6470', 1, 'c'); return; }
        btn(bx, ry, 16, 14, '<', () => { pn.sel = i; l.ir(-1); }); btn(bx + 148, ry, 16, 14, '>', () => { pn.sel = i; l.ir(1); }); txt(l.val, bx + 82, ry + 5, '#fff', 1, 'c');
      });
      btn(x + 14, y + 200, 110, 16, 'PASTA DE SAVES', () => desktop.pasta()); btn(x + 132, y + 200, 110, 16, 'AUDIO', () => { fecha(); G.audioMenu = true; }); btn(x + 250, y + 200, 116, 16, 'IMPORTAR SAVE', importa);
      txt('F11: TELA CHEIA   F10: OPCOES   VERSAO ' + DK.cfg.versao + ' - ' + BUILD.slice(0, 7), x + w / 2, y + 226, '#8F7440', 1, 'c');
    } else {
      ACOES.forEach(([a, rot], i) => {
        const cx = x + 12 + (i >= 12 ? 182 : 0), ry = y + 31 + (i % 12) * 15, s = i === pn.sel; txt(rot, cx, ry + 4, s ? '#ffd76a' : '#e0d8c8');
        btn(cx + 100, ry, 70, 12, pn.espera === a ? '...' : nomeTecla(teclaDe(a)), () => { pn.sel = i; captura(a); }, 1, pn.espera === a ? '#7fd8ff' : s ? '#ffd76a' : '#E09F3E');
      });
      btn(x + w - 124, y + 214, 112, 16, 'RESTAURAR PADRAO', () => muda({ teclas: {} }), 1, '#c0392b');
      txt(pn.espera ? 'APERTE A NOVA TECLA (ESC CANCELA)' : 'CLIQUE NA TECLA PARA TROCAR', x + 14, y + 220, pn.espera ? '#7fd8ff' : '#8F7440');
    }
  }
  // o jogo chama estas funcoes pelo nome global, entao basta embrulhar as originais
  const abrivel = () => !G.audioMenu && !G.quit && !G.fade;
  const uM = updMenu, dM = drawMenu, uP = updPlay, dP = drawPauseMenu;
  updMenu = dt => { if (pn.on) return teclasPainel(); if (KP.F10 && abrivel()) return abre(); uM(dt); };
  drawMenu = () => { if (pn.on) { drawMenuBg(); return desenhaPainel(); } dM(); if (!abrivel()) return; if (VBG.menu) { const s = menuLayout().sair; btn(s.x, s.y + s.h + 4, s.w, 16, 'OPCOES', abre); } else btn(W - 76, 232, 70, 14, 'OPCOES', abre); };
  updPlay = dt => { if (pn.on && G.paused) return teclasPainel(); if (KP.F10 && G.paused && !G.hudEdit && abrivel()) return abre(); if (KP.F10 && abrivel() && jogando()) { G.paused = true; G.pm = 0; return abre(); } uP(dt); };
  drawPauseMenu = () => { if (pn.on) return desenhaPainel(); dP(); if (!G.audioMenu) { btn(W / 2 + 88, 62, 62, 18, 'OPCOES', abre); btn(W / 2 + 88, 86, 62, 18, 'SAIR', () => desktop.sair(), 1, '#c0392b'); } };

  /* ---- controle de videogame (layout padrao) ---- */
  // A atacar/interagir/confirmar  B esquiva/voltar  X,Y habilidades  LB trocar arma  RB magia  LT,L3 pocoes  RT atacar
  // Select bolsa (opcoes, na pausa e no menu)  Start pausa  R3 trocar magia  direcional: poderes 1 a 4
  const NO_JOGO = { 1: 'ShiftLeft', 2: 'KeyF', 3: 'KeyR', 4: 'KeyQ', 5: 'KeyV', 6: 'KeyZ', 8: 'Tab', 9: 'Escape', 10: 'KeyX', 11: 'KeyC', 12: 'Numpad1', 15: 'Numpad2', 13: 'Numpad3', 14: 'Numpad4' };
  const NO_MENU = { 0: 'Enter', 1: 'Escape', 4: 'KeyQ', 5: 'KeyQ', 8: 'F10', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
  let pad = null, antes = [], eixoAntes = '', atk = false, andando = false;
  addEventListener('gamepadconnected', e => { pad = e.gamepad.index; antes = []; G.msg = { s: 'CONTROLE CONECTADO', t: 2 }; });
  const solta = () => { if (atk) { touchHeld.atk = false; atk = false; } if (andando) { stick.on = false; andando = false; } };
  addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === pad) { pad = null; solta(); if (jogando()) G.paused = true; } });
  DK.antesDoQuadro = () => {
    if (pad === null || !document.hasFocus()) return solta();
    const g = navigator.getGamepads()[pad]; if (!g) return;
    const jogo = jogando() && !G.paused, ap = g.buttons.map(b => b.pressed || b.value > .5), novo = i => ap[i] && !antes[i];
    if (ap.some((v, i) => v && !antes[i])) { initAudio(); if (DK.captura && novo(1)) DK.captura('Escape'); }
    const mapa = jogo ? NO_JOGO : NO_MENU;
    for (const i in mapa) if (novo(i)) KP[mapa[i]] = true;
    if (jogo) {
      if (novo(0)) KP.touch_atk = true; // mesmo papel do botao A da versao de toque: ataca e interage
      const a = !!(ap[0] || ap[7]); if (a || atk) touchHeld.atk = a; atk = a;
      const x = g.axes[0] || 0, y = g.axes[1] || 0, m = Math.hypot(x, y), zona = .4 - DK.cfg.sensibilidade * .06;
      if (m > zona) { const f = Math.min(1, (m - zona) / (1 - zona) * (.7 + DK.cfg.sensibilidade * .2)) * 26 + 5.1; stick.on = andando = true; stick.ox = stick.oy = 0; stick.x = x / m * f; stick.y = y / m * f; }
      else if (andando) { stick.on = andando = false; }
      eixoAntes = '';
    } else {
      solta(); const x = g.axes[0] || 0, y = g.axes[1] || 0, e = Math.abs(x) > .6 ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : Math.abs(y) > .6 ? (y > 0 ? 'ArrowDown' : 'ArrowUp') : '';
      if (e && e !== eixoAntes) KP[e] = true; eixoAntes = e;
    }
    antes = ap;
  };
  aplicaCfg(DK.cfg);
  window.__painel = pn;
}
