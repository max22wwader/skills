'use strict';
// Parâmetros por espécie (rig, volumes, cores, marchas). Nomes/velocidades/escala podem ser sobrescritos por data/fauna.json e data/monsters.json
// via applyData({fauna, monsters}). Fonte dos ids: FAUNA_* (data/fauna.json) e MOB_001 (data/monsters.json); 'javali' não existe nos dados (provisório).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.AethLib = root.AethLib || {}).creatureSpecies = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const leg = (m, ratioU, flex, pastern, r, footZ) => ({ m, ratioU, flex, pastern, r, footZ: footZ || 0 });
  const SPECIES = {
    lobo: {
      id: 'lobo', archetype: 'quad', dataId: 'MOB_001', source: 'monsters', name: 'Lobo-de-Cinza', scale: 1, speedFactor: 0.6,
      rig: {
        hipH: 0.6, bodyLen: 0.72, chestRise: 0.07, hipX: 0.075, shX: 0.085, shDrop: 0.06,
        neck: [[0, 0.1, 0.15], [0, 0.08, 0.12]], head: { fwd: 0.08, up: 0.02, len: 0.32, drop: 0.05 },
        tail: { n: 4, len: 0.55, start: [0, -0.02, -0.12], droop: 0.45 }, ears: { x: 0.04, y: 0.09, z: -0.01, len: 0.13, out: 0.025, back: 0.02 },
        fore: leg(0.2, 0.52, 0.86, 0.06, [0.055, 0.04, 0.026, 0.036]), hind: leg(0.26, 0.5, 0.84, 0.32, [0.07, 0.042, 0.026, 0.036], -0.02),
      },
      body: { pelvis: [0.125, 0.15, 0.2], chest: [0.14, 0.21, 0.26], belly: [0.125, 0.15, 0.24], neckR: [0.115, 0.09, 0.08], head: [0.085, 0.085, 0.11], snout: [0.05, 0.045, 0.11] },
      gaits: { walk: 'walk', trot: 'trot', run: 'gallop' }, walkSpeed: 1.3, runSpeed: 8.4, strideK: 1.0, jumpH: 0.7, turnRate: 2.8, lift: 0.07,
      colors: { top: '#8a857e', bottom: '#cfc7b6', dark: '#2b2a2c', accent: '#8f8a82', eye: '#e8b84a', nose: '#141314' },
      layer: 'wolf',
    },
    raposa: {
      id: 'raposa', archetype: 'quad', dataId: 'FAUNA_RAPOSA_DO_DESERTO', source: 'fauna', name: 'Raposa-do-Deserto', scale: 1, speedFactor: 0.9,
      rig: {
        hipH: 0.3, bodyLen: 0.4, chestRise: 0.03, hipX: 0.05, shX: 0.055, shDrop: 0.04,
        neck: [[0, 0.05, 0.08], [0, 0.04, 0.07]], head: { fwd: 0.05, up: 0.0, len: 0.2, drop: 0.045 },
        tail: { n: 4, len: 0.42, start: [0, -0.01, -0.07], droop: 0.35 }, ears: { x: 0.035, y: 0.085, z: -0.005, len: 0.15, out: 0.02, back: 0.01 },
        fore: leg(0.22, 0.52, 0.9, 0.05, [0.03, 0.022, 0.014, 0.02]), hind: leg(0.27, 0.5, 0.86, 0.3, [0.04, 0.025, 0.014, 0.02], -0.01),
      },
      body: { pelvis: [0.07, 0.08, 0.12], chest: [0.075, 0.1, 0.14], belly: [0.065, 0.08, 0.13], neckR: [0.06, 0.05, 0.045], head: [0.05, 0.05, 0.07], snout: [0.03, 0.026, 0.075] },
      gaits: { walk: 'walk', trot: 'trot', run: 'gallop' }, walkSpeed: 0.9, runSpeed: 7, strideK: 1.0, jumpH: 0.5, turnRate: 3.4, lift: 0.045,
      colors: { top: '#c9803f', bottom: '#efe4d0', dark: '#2a2220', accent: '#f3ede0', eye: '#2a1c10', nose: '#141012' },
      layer: 'fox',
    },
    cervo: {
      id: 'cervo', archetype: 'quad', dataId: 'FAUNA_CERVO_DE_LUZ', source: 'fauna', name: 'Cervo-de-Luz', scale: 1, speedFactor: 1.0,
      rig: {
        hipH: 0.95, bodyLen: 0.85, chestRise: 0.1, hipX: 0.09, shX: 0.1, shDrop: 0.07,
        neck: [[0, 0.17, 0.11], [0, 0.17, 0.09]], head: { fwd: 0.06, up: 0.03, len: 0.32, drop: 0.12 },
        tail: { n: 2, len: 0.13, start: [0, 0.04, -0.14], droop: 0.6 }, ears: { x: 0.065, y: 0.07, z: -0.03, len: 0.17, out: 0.07, back: 0.0 },
        fore: leg(0.42, 0.52, 0.93, 0.03, [0.05, 0.034, 0.02, 0.026]), hind: leg(0.38, 0.5, 0.88, 0.2, [0.072, 0.04, 0.02, 0.026], -0.03),
      },
      body: { pelvis: [0.14, 0.15, 0.22], chest: [0.14, 0.2, 0.27], belly: [0.125, 0.15, 0.26], neckR: [0.11, 0.085, 0.07], head: [0.07, 0.08, 0.11], snout: [0.042, 0.044, 0.1] },
      gaits: { walk: 'walk', trot: 'trot', run: 'gallop' }, walkSpeed: 1.2, runSpeed: 8, strideK: 1.05, jumpH: 1.0, turnRate: 2.2, lift: 0.1,
      limbK: 1.1, colors: { top: '#9a6a43', bottom: '#e6d9bd', dark: '#2a211b', accent: '#d8cfa8', eye: '#1a1210', nose: '#1a1412', horn: '#d9d2b0', glow: '#9fd6ff' },
      layer: 'deer',
    },
    javali: {
      id: 'javali', archetype: 'quad', dataId: null, source: 'provisório', name: 'Javali', scale: 1, speedFactor: 1,
      rig: {
        hipH: 0.5, bodyLen: 0.68, chestRise: 0.1, hipX: 0.11, shX: 0.12, shDrop: 0.06,
        neck: [[0, 0.04, 0.1], [0, 0.0, 0.08]], head: { fwd: 0.06, up: -0.01, len: 0.34, drop: 0.12 },
        tail: { n: 2, len: 0.2, start: [0, 0.02, -0.15], droop: 0.7 }, ears: { x: 0.06, y: 0.07, z: -0.03, len: 0.1, out: 0.03, back: 0.03 },
        fore: leg(0.34, 0.5, 0.92, 0.02, [0.065, 0.045, 0.03, 0.04]), hind: leg(0.3, 0.5, 0.9, 0.12, [0.085, 0.05, 0.03, 0.04], -0.02),
      },
      body: { pelvis: [0.155, 0.17, 0.2], chest: [0.18, 0.24, 0.26], belly: [0.17, 0.19, 0.24], neckR: [0.15, 0.13, 0.11], head: [0.11, 0.11, 0.13], snout: [0.07, 0.06, 0.15] },
      gaits: { walk: 'walk', trot: 'trot', run: 'gallop' }, walkSpeed: 1.1, runSpeed: 7, strideK: 1.0, jumpH: 0.5, turnRate: 2.6, lift: 0.07,
      colors: { top: '#4b3d33', bottom: '#6b5a4a', dark: '#1d1713', accent: '#2c231d', eye: '#120c08', nose: '#3a2a26', horn: '#e8e0c4' },
      layer: 'boar',
    },
    coelho: {
      id: 'coelho', archetype: 'quad', dataId: 'FAUNA_COELHO_DE_CAMPO', source: 'fauna', name: 'Coelho-de-Campo', scale: 1, speedFactor: 0.9,
      rig: {
        hipH: 0.17, bodyLen: 0.17, chestRise: -0.02, sag: 0.0, hipX: 0.04, shX: 0.032, shDrop: 0.02, hipDrop: 0.02,
        neck: [[0, 0.02, 0.035], [0, 0.015, 0.03]], head: { fwd: 0.02, up: 0.0, len: 0.1, drop: 0.03 },
        tail: { n: 2, len: 0.06, start: [0, 0.01, -0.07], droop: 0.2 }, ears: { x: 0.02, y: 0.045, z: -0.01, len: 0.14, out: 0.015, back: 0.03 },
        fore: leg(0.3, 0.52, 0.85, 0.05, [0.018, 0.013, 0.01, 0.014]), hind: leg(0.32, 0.5, 0.74, 0.28, [0.05, 0.022, 0.012, 0.018], -0.02),
      },
      body: { pelvis: [0.06, 0.075, 0.09], chest: [0.05, 0.065, 0.075], belly: [0.055, 0.07, 0.08], neckR: [0.04, 0.035, 0.03], head: [0.035, 0.037, 0.05], snout: [0.022, 0.022, 0.035] },
      gaits: { walk: 'walk', trot: 'bound', run: 'bound' }, walkSpeed: 0.5, runSpeed: 5.4, strideK: 1.5, jumpH: 0.45, turnRate: 4, lift: 0.04,
      colors: { top: '#8a6f55', bottom: '#d9ccb4', dark: '#2a2018', accent: '#f4efe4', eye: '#1c120c', nose: '#c98a85' },
      layer: 'rabbit',
    },
    ave: {
      id: 'ave', archetype: 'bird', dataId: 'FAUNA_CORVO_DE_CINZA', source: 'fauna', name: 'Corvo-de-Cinza', scale: 1, speedFactor: 0.5,
      rig: {
        hipH: 0.2, bodyLen: 0.17, chestRise: 0.06, hipX: 0.035, hipZ: 0.03, hipDrop: 0.0,
        neck: [[0, 0.045, 0.04], [0, 0.04, 0.025]], head: { fwd: 0.02, up: 0.0, len: 0.1, drop: 0.015 },
        tail: { n: 2, len: 0.2, start: [0, 0.0, -0.08], droop: 0.25 },
        wing: { x: 0.06, y: 0.01, z: -0.03, fold: [[0.0, -0.01, -0.1], [0.0, -0.01, -0.11], [0.0, -0.01, -0.11]] },
        leg: { m: 0.5, ratioU: 0.42, flex: 0.82, pastern: 0.22, r: [0.02, 0.012, 0.008, 0.01], footZ: 0.01 },
      },
      body: { pelvis: [0.065, 0.07, 0.1], chest: [0.07, 0.085, 0.1], belly: [0.065, 0.07, 0.1], neckR: [0.04, 0.035, 0.03], head: [0.035, 0.037, 0.05] },
      gaits: { walk: 'bipedWalk', trot: 'bipedRun', run: 'bipedRun' }, walkSpeed: 0.55, runSpeed: 3.2, strideK: 1.2, jumpH: 0.35, turnRate: 4, lift: 0.04, flyHeight: 1.6,
      colors: { top: '#2b2c34', bottom: '#45464f', dark: '#101015', accent: '#5a5b66', eye: '#d9b255', nose: '#1a1a1e', beak: '#1c1c20', glow: '#ff7a3a' },
      layer: 'bird',
    },
  };
  const ids = () => Object.keys(SPECIES);

  // Sobrescreve nome/velocidade a partir dos dados do jogo (opcional). data: {fauna:[...], monsters:[...]}
  function applyData(data) {
    if (!data) return;
    for (const sp of Object.values(SPECIES)) {
      let rec = null, speed = null;
      if (sp.source === 'fauna' && data.fauna) { rec = data.fauna.find((f) => f.id === sp.dataId); speed = rec && rec.speed; }
      if (sp.source === 'monsters' && data.monsters) { rec = data.monsters.find((m) => m.id === sp.dataId); speed = rec && rec.stats && rec.stats.speed; }
      if (!rec) continue;
      sp.name = rec.name;
      if (speed) { sp.runSpeed = Math.min(speed * sp.speedFactor, 12); sp.walkSpeed = Math.max(sp.runSpeed * 0.17, 0.3); }
    }
  }
  return { SPECIES, ids, applyData };
});
