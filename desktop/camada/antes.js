'use strict';
// Roda ANTES do jogo: recupera o save em arquivo, remapeia teclas e limita o FPS.
window.DK = { cfg: desktop.estado(), captura: null, antesDoQuadro: null };
(() => {
  const chave = 'aetherion2d_save_v1';
  try { if (!localStorage.getItem(chave)) { const s = desktop.lerSave(); if (s) localStorage.setItem(chave, s); } } catch (e) { console.error(e); }

  // teclas: { acao(tecla original do jogo): tecla fisica }. O jogo continua recebendo as teclas originais.
  const traduz = fis => { const t = DK.cfg.teclas; for (const a in t) if (t[a] === fis) return a; return t[fis] ? null : fis; };
  const ativas = new Map(); // tecla fisica pressionada -> codigo enviado (o soltar sempre casa com o apertar)
  const trata = e => {
    if (!e.isTrusted) return;
    if (e.code === 'F11' || (e.code === 'Enter' && e.altKey)) {
      e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown' && !e.repeat && DK.telaCheia) DK.telaCheia(); return;
    }
    if (e.type === 'keydown' && DK.captura) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) DK.captura(e.code); return; }
    const cod = e.type === 'keyup' && ativas.has(e.code) ? ativas.get(e.code) : traduz(e.code);
    if (e.type === 'keydown') ativas.set(e.code, cod); else ativas.delete(e.code);
    if (cod === e.code) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (cod) dispatchEvent(new KeyboardEvent(e.type, { code: cod, repeat: e.repeat, bubbles: true, cancelable: true }));
  };
  addEventListener('keydown', trata, true); addEventListener('keyup', trata, true);
  addEventListener('blur', () => ativas.clear());

  // sem limite = VSync do monitor
  const raf = requestAnimationFrame.bind(window); let alvo = 0;
  window.requestAnimationFrame = cb => {
    const passo = t => {
      const lim = DK.cfg.fps;
      if (lim) { const q = 1000 / lim; if (t < alvo - 1) return raf(passo); alvo = Math.max(alvo + q, t); if (alvo - t > q) alvo = t + q; }
      if (DK.antesDoQuadro) DK.antesDoQuadro(t);
      cb(t);
    };
    return raf(passo);
  };
  window.close = () => desktop.sair(); // botao SAIR do menu original
})();
