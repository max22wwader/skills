#!/usr/bin/env bash
# Copia o jogo de ../web2d para www/ (fonte única: web2d) e sincroniza com Capacitor.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="../web2d"
rm -rf www && mkdir -p www
cp "$SRC/aetherion_soulknight.html" www/index.html
for f in monstros_biomas.js cenario_biomas.js personagens.js casas_vilas.js poderes_arte.js armas_arte.js armas_golpe_visual.js personagens_corpo.js personagens_corpo_por.js personagens_corpo_vig.js armas_pixel.js armas_frames.js armas_icones.js armas_visual_v2.js arsenal.js; do
  cp "$SRC/$f" www/
done
node scripts/downlevel-inline.mjs
npx cap sync
