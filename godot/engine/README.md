# Motor GDScript (godot/engine)

Port do motor JS para GDScript puro (roda fora do Web export). Fonte de verdade: `src/*.js`; referência de tradução: `defold/aethelgard/*.lua`.

- Módulos: util, db, statuses, position, summons, combat, equipment, crafting, inventory, economy, progression, survival.
- Subconjunto comum Godot 3.5/4 (sem `extends`, sem tipos, sem JSON no motor; `db.from_bundle` recebe o bundle já parseado). Nomes em snake_case; chaves de dados iguais às do JS.
- RNG: Dictionary `{seq:[...], i:0}` ou null (usa `randf`).
- `Sm.tick_summons(data, owner, target, now, C)` recebe o módulo de combate (preload circular não é aceito).
- Teste de paridade: `scripts/test-gdscript.sh` (golden: 694 + 420 cenários OK em **Godot 3.5.2**). **Godot 4 não testado** (ramos de JSON/arquivo dos runners nunca executados).
- Ainda não portados: save, quests, reputation, storage, encyclopedia e módulos multiplataforma.
