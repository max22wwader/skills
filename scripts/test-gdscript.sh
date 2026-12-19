#!/bin/sh
# Paridade do motor GDScript com o golden do JS. Requer godot3 (3.5) + xvfb; Godot 4 ainda não testado.
set -e
node scripts/gen-golden.js >/dev/null
for r in core misc; do xvfb-run -a godot3 --audio-driver Dummy -s godot/tests/run_golden_$r.gd 2>&1 | tail -1; done
