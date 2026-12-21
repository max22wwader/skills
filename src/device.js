'use strict';
// Detecção de dispositivo (módulo puro; recebe os dados por parâmetro, sem DOM).
// VALORES PROVISÓRIOS (heurísticas minhas, a confirmar):
//  - kind: UA com "iPad"/"Tablet" ou Android sem "Mobile" => tablet; "iPhone"/"Mobile" => phone;
//    com toque e sem UA conclusivo, menor lado < 600 px => phone, < 1024 px => tablet; senão desktop.
//    (iPadOS se declara Macintosh: Mac com maxTouchPoints > 1 => tablet.)
//  - capability: pontuação por memória (>=8 GB +2, >=4 GB +1, <=2 GB -1), núcleos (>=8 +2, >=4 +1, <=2 -1),
//    pixels físicos (> 4 MP -1). Pontos: <=0 low, 1-2 medium, >=3 high. Ausentes não pontuam.
//  - padrão sem informação: desktop, teclado/mouse, landscape, medium, tela 1280x720.
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function detectKind(ua, touch, minSide) {
  const u = String(ua || '');
  if (/iPad|Tablet/i.test(u)) return 'tablet';
  if (/Macintosh/i.test(u) && touch > 1) return 'tablet';
  if (/Android/i.test(u)) return /Mobile/i.test(u) ? 'phone' : 'tablet';
  if (/iPhone|iPod|Mobile/i.test(u)) return 'phone';
  if (touch > 0 && /Android|iPhone|iPad/i.test(u) === false && /Windows|Linux|X11/i.test(u) === false && minSide > 0) {
    return minSide < 600 ? 'phone' : minSide < 1024 ? 'tablet' : 'desktop';
  }
  return 'desktop';
}

function detectDevice(info = {}) {
  const i = info || {};
  const touch = Math.max(0, num(i.maxTouchPoints, 0));
  const width = num(i.width, 1280) > 0 ? num(i.width, 1280) : 1280;
  const height = num(i.height, 720) > 0 ? num(i.height, 720) : 720;
  const pixelRatio = num(i.pixelRatio, 1) > 0 ? num(i.pixelRatio, 1) : 1;
  const kind = detectKind(i.userAgent, touch, Math.min(width, height));
  const input = [];
  if (touch > 0 || kind !== 'desktop') input.push('touch');
  if (kind === 'desktop' || (kind === 'tablet' && !touch)) input.push('keyboard_mouse');
  if (i.hasGamepad) input.push('gamepad');
  if (!input.length) input.push('keyboard_mouse');
  const order = ['touch', 'keyboard_mouse', 'gamepad'];
  input.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  let pts = 0;
  const mem = num(i.deviceMemory, null), cores = num(i.hardwareConcurrency, null);
  if (mem !== null) pts += mem >= 8 ? 2 : mem >= 4 ? 1 : mem <= 2 ? -1 : 0;
  if (cores !== null) pts += cores >= 8 ? 2 : cores >= 4 ? 1 : cores <= 2 ? -1 : 0;
  if (width * height * pixelRatio * pixelRatio > 4e6) pts -= 1;
  const capability = mem === null && cores === null ? 'medium' : pts <= 0 ? 'low' : pts <= 2 ? 'medium' : 'high';

  return { kind, input, orientation: height > width ? 'portrait' : 'landscape', capability, screen: { width, height } };
}

module.exports = { detectDevice };
