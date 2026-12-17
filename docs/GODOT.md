# Importação no Godot 4

1. `npm run export-bundle` gera `dist/aethelgard-db.json` (valida o banco antes; falha se houver erro).
2. Copie o arquivo para `res://data/aethelgard-db.json` no projeto Godot.
3. Copie `godot/AethelgardDB.gd` e registre como Autoload `AethelgardDB`.
4. Uso: `AethelgardDB.get_monster("MOB_001")`, `AethelgardDB.element_multiplier("ELEM_FIRE", monster)`, `AethelgardDB.spell_mana_cost(spell, 5)`.

Estado: o exportador é testado (`tests/export.test.js`); o script GDScript ainda não foi executado no Godot.
