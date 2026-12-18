# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado (`npm run validate-data`).
- Combate: elementos, maestria, reações e status, cura, equipamentos e relíquias com maldições, sangramento, alcance (`src/combat.js`, `statuses.js`, `equipment.js`).
- Inventário, receitas, reforja do Dorn e consumíveis (`src/crafting.js`).
- Inventário (slots, pilhas, peso) e economia (cobre, compra/venda com NPC, taxa de leilão) em `src/inventory.js` e `src/economy.js`. Independentes de `crafting.js`, que mantém seu inventário simples.
- Progressão (níveis 1-100, 8 faixas, 10 atributos) e sobrevivência (stamina, fome, sede, temperatura, oxigênio, penalidades) em `src/progression.js` e `src/survival.js`.
- Port Lua de inventário e economia (`defold/aethelgard/inventory.lua`, `economy.lua`), conferido por 153 cenários extras (345 no total).
- Exportador para engines: `npm run export-bundle` (Godot 4, `docs/GODOT.md`).
- Testes (`npm test`, 61) e CI no GitHub Actions.

## Problemas
- Nenhum confirmado.

## Pendências
- Godot: testar `godot/AethelgardDB.gd` dentro de um projeto Godot 4 (só o exportador foi testado).
- Provisórios do módulo inventário/economia: os JSONs não têm `weight` nem `max_stack`; padrão peso 1 e pilha 99; só 4 de 67 itens são `stackable`; NPC vende por `value_copper` e compra por 50%; `merchantRep` ainda não altera preços; taxa de leilão arredondada para cima.
- Provisórios do módulo 2: XP por nível = 100 x nível, 3 pontos de atributo por nível, atributo inicial 1; todas as taxas de fome, sede, temperatura, oxigênio, stamina e regeneração (`RATES` em `src/survival.js`); barras de fome/sede são saciedade (100 = cheio); sem item de bebida no JSON (suporte a `thirst_restore_percent` já existe).
- Valores provisórios a confirmar com a lore: alcance por classe de arma, preços de materiais por raridade, parâmetros do sangramento (5s, 10% do golpe/s), tag `dimensional` (BOSS_004/BOSS_005), raridade/qualidade dos itens oficiais.

## Última atualização
- 2026-12-18: módulos 1 e 2 da fila, port Lua de inventário/economia, UI web redesenhada, testes da UI (101 testes).

## Defold (port Lua)
- `defold/`: projeto + módulos Lua; 192 cenários gerados do motor JS conferem em Lua 5.4 e LuaJIT.
- Pendente: abrir `defold/` no editor do Defold e rodar (`main/main.script`) — o editor não foi executado aqui.
- `godot/` mantido (pode ser removido se o Defold for definitivo).

## Protótipo web
- `web/aethelgard.html`: combate jogável em qualquer navegador (sem GPU), gerado por `npm run build-web`. Alternativa ao Defold, que não iniciou na GPU do usuário (RESULT_ADAPTER_UNSUPPORTED).
