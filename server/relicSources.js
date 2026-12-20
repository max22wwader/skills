'use strict';
// Origem única de cada relíquia (1/1). Sem RNG de drop: a relíquia nasce só quando a missão-fonte
// (ou o final) é concluído no servidor. Cada entrada aponta para um id que existe em data/quests.json
// (missão) ou data/quests.json endings (final). Teste em tests/server.test.js confere as referências.
//
// Provisórios (escolhas de design, a confirmar): RELIC_002, 003 e 004 não tinham origem nos dados;
// usei missões da região de cada tema (Leviatã/água, Mil Vozes/pedras, Arco/caça).
const RELIC_SOURCES = {
  RELIC_001: { kind: 'quest', id: 'QUEST_008' },  // Lâmina do Crepúsculo Partido: A Ascensão a Aurora Partida
  RELIC_002: { kind: 'quest', id: 'QUEST_029' },  // Grilhão do Leviatã Adormecido: O Último Mergulho de Thalassa
  RELIC_003: { kind: 'quest', id: 'QUEST_017' },  // Coroa das Mil Vozes: As Pedras que Falam
  RELIC_004: { kind: 'quest', id: 'QUEST_025' },  // Arco de Penas do Quetzal: O Rastro do Búfalo
  RELIC_005: { kind: 'ending', id: 'ENDING_003' }, // Anel do Rei Partido: O Trono Partido
};

// Relíquias cuja origem é a missão `questId`.
function relicsForQuest(questId) {
  return Object.keys(RELIC_SOURCES).filter((r) => RELIC_SOURCES[r].kind === 'quest' && RELIC_SOURCES[r].id === questId);
}

// Relíquias cuja origem é o final `endingId`.
function relicsForEnding(endingId) {
  return Object.keys(RELIC_SOURCES).filter((r) => RELIC_SOURCES[r].kind === 'ending' && RELIC_SOURCES[r].id === endingId);
}

module.exports = { RELIC_SOURCES, relicsForQuest, relicsForEnding };
