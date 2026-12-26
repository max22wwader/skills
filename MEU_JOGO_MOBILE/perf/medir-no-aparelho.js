// Cole no console do WebView do aparelho (chrome://inspect > seu app > inspect),
// estando DENTRO de uma masmorra. Mede o custo real de cada quadro (loop) e imprime o resultado.
// Não altera o jogo: o agendamento de quadros é suspenso só durante a medição.
(() => {
  const medir = (n, rotulo) => {
    const realRaf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    const t = []; let now = performance.now();
    for (let i = 0; i < n; i++) { now += 1000 / 60; const a = performance.now(); loop(now); ctx.getImageData(0, 0, 1, 1); t.push(performance.now() - a); }
    window.requestAnimationFrame = realRaf;
    const s = t.slice(5).sort((x, y) => x - y), m = s.reduce((x, y) => x + y, 0) / s.length;
    console.log(rotulo, JSON.stringify({ quadros: s.length, custoMedioMs: +m.toFixed(2), custoP95Ms: +s[Math.floor(s.length * 0.95)].toFixed(2), custoMaxMs: +s[s.length - 1].toFixed(2), fpsPotencialMedio: +(1000 / m).toFixed(1) }));
  };
  ents.en.length = 0; medir(240, 'SEM_INIMIGOS');
  const types = SPT[1].map(x => x[0]);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 90 + (i % 4) * 25; ents.en.push(mkEnemy(types[i % types.length], P.x + Math.cos(a) * r, P.y + Math.sin(a) * r)); }
  medir(240, 'COM_40_INIMIGOS');
})();
