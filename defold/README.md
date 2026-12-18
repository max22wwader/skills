# Aethelgard no Defold

> **Em reserva:** o alvo de engine agora é o GDevelop (ver `gdevelop/README.md`). Esta pasta não recebe mais ports novos.

Projeto Defold com o banco de dados e o motor de combate portados de `src/` (JS) para Lua.

## Como usar
1. Instale o Defold (grátis): https://defold.com/download
2. *File → Open Project* → abra a pasta `defold/` (arquivo `game.project`).
3. *Project → Build* (Ctrl+B). O console mostra um combate de teste (`main/main.script`).

## Estrutura
- `custom/aethelgard-db.json`: banco (bundle). Carregado via `custom_resources` (`sys.load_resource`).
- `aethelgard/`: `db`, `combat`, `statuses`, `equipment`, `crafting`, `util` (mesmas fórmulas do JS).
- `tests/`: verificação fora do Defold (Lua/LuaJIT).

## Uso no código do jogo
```lua
local Db = require("aethelgard.db")
local Combat = require("aethelgard.combat")
local data = Db.loadDefold("/custom/aethelgard-db.json")
local wolf = Combat.spawnMonster(data, "MOB_001")
local r = Combat.castSpell(data, hero, data.maps.spells["SPELL_001"], wolf, os.clock())
```
Diferença do JS: o campo de status `until` chama-se `expires` (palavra reservada em Lua).

## Manter em sincronia
Após editar `data/*.json`: `npm run export-defold` (atualiza o bundle). Teste de equivalência JS ↔ Lua: `npm run test-lua`
(precisa de `lua`/`luajit`; `npm test` também o roda quando há Lua instalado e confere se o bundle está atualizado).
