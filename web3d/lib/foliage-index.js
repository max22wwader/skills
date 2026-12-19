/* Aetherion foliage - ponto de entrada. CommonJS/esbuild: require('./foliage-index.js'). Navegador: script classico define window.AethFoliage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foliage-util.js'), require('./foliage-wind.js'), require('./foliage-grass.js'), require('./foliage-flowers.js'), require('./foliage-tree.js'), require('./foliage-particles.js'));
  else { var F = root.AethFoliage = root.AethFoliage || {}; F.api = factory(F.util, F.wind, F.grass, F.flowers, F.tree, F.particles); Object.keys(F.api).forEach(function (k) { F[k] = F.api[k]; }); }
})(typeof self !== 'undefined' ? self : this, function (util, wind, grass, flowers, tree, particles) {
  'use strict';
  return {
    util: util, Wind: wind.Wind, Grass: grass.Grass, Flowers: flowers.Flowers, Particles: particles.Particles,
    Tree: tree, GRASS_BIOMES: grass.BIOMES, FLOWER_SPECIES: flowers.SPECIES, TREE_SPECIES: tree.SPECIES_NAMES
  };
});
