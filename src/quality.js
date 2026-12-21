'use strict';
// Perfis de qualidade (módulo puro). VALORES PROVISÓRIOS (a confirmar): todos os números da tabela,
// N=30 amostras ruins para descer, 120 boas para subir, FPS ruim < 24, bom >= 55.
// Histerese: contadores de amostras consecutivas; um quadro isolado nunca troca de perfil.
const LEVELS = ['low', 'medium', 'high'];
const PROFILES = {
  low: { maxParticles: 100, shadows: false, drawDistance: 40, vegetationDensity: 0.3, textureScale: 0.5, lightingEffects: false },
  medium: { maxParticles: 400, shadows: true, drawDistance: 80, vegetationDensity: 0.65, textureScale: 0.75, lightingEffects: false },
  high: { maxParticles: 1000, shadows: true, drawDistance: 140, vegetationDensity: 1, textureScale: 1, lightingEffects: true },
};
const CONFIG = { badFps: 24, goodFps: 55, badSamples: 30, goodSamples: 120 };

function createState(profile = 'medium', auto = true) {
  return { profile, auto, bad: 0, good: 0 };
}
function params(profile) { return { ...(PROFILES[profile] || PROFILES.medium) }; }
function autoProfile(device) {
  const cap = device && device.capability;
  const profile = LEVELS.includes(cap) ? cap : 'medium';
  return createState(profile, true);
}
function adjustForFps(state, fpsSamples = [], cfg = CONFIG) {
  const s = { ...state };
  if (!s.auto) return s;
  for (const fps of fpsSamples) {
    if (!(fps >= 0)) continue;
    if (fps < cfg.badFps) { s.bad++; s.good = 0; }
    else if (fps >= cfg.goodFps) { s.good++; s.bad = 0; }
    else { s.bad = 0; s.good = 0; }
    const i = LEVELS.indexOf(s.profile);
    if (s.bad >= cfg.badSamples && i > 0) { s.profile = LEVELS[i - 1]; s.bad = 0; s.good = 0; }
    else if (s.good >= cfg.goodSamples && i < LEVELS.length - 1) { s.profile = LEVELS[i + 1]; s.bad = 0; s.good = 0; }
  }
  return s;
}
function setManual(state, profile) {
  if (!LEVELS.includes(profile)) return { ...state };
  return { ...state, profile, auto: false, bad: 0, good: 0 };
}

module.exports = { LEVELS, PROFILES, CONFIG, createState, params, autoProfile, adjustForFps, setManual };
