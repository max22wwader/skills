#!/bin/sh
# Paridade do motor C# (unity/) com o golden do JS. Requer node + mono (mcs). Não precisa do Unity.
set -e
cd "$(dirname "$0")/.."
node scripts/gen-golden.js >/dev/null
R=unity/Assets/Aethelgard/Runtime
OUT=${TMPDIR:-/tmp}/aethelgard-parity.exe
mcs -out:"$OUT" $R/MiniJson.cs $R/Util.cs $R/Db.cs $R/Statuses.cs $R/Position.cs $R/Summons.cs $R/Combat.cs $R/Equipment.cs $R/Crafting.cs $R/Inventory.cs $R/Economy.cs $R/Progression.cs $R/Survival.cs "unity/Tests~/ParityRunner.cs"
mono "$OUT"
