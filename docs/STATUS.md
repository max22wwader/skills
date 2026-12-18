# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado (`npm run validate-data`).
- Combate: elementos, maestria, reações e status, cura, equipamentos e relíquias com maldições, sangramento, alcance (`src/combat.js`, `statuses.js`, `equipment.js`).
- Inventário, receitas, reforja do Dorn e consumíveis (`src/crafting.js`).
- Exportador para engines: `npm run export-bundle` (Godot 4, `docs/GODOT.md`).
- Testes (`npm test`, 61) e CI no GitHub Actions.

## Problemas
- Nenhum confirmado.

## Pendências
- Godot: testar `godot/AethelgardDB.gd` dentro de um projeto Godot 4 (só o exportador foi testado).
- Valores provisórios a confirmar com a lore: alcance por classe de arma, preços de materiais por raridade, parâmetros do sangramento (5s, 10% do golpe/s), tag `dimensional` (BOSS_004/BOSS_005), raridade/qualidade dos itens oficiais.

## Última atualização
- 2026-12-17: pendências do combate resolvidas e suíte de integração.

## Defold (port Lua)
- `defold/`: projeto + módulos Lua; 192 cenários gerados do motor JS conferem em Lua 5.4 e LuaJIT.
- Pendente: abrir `defold/` no editor do Defold e rodar (`main/main.script`) — o editor não foi executado aqui.
- `godot/` mantido (pode ser removido se o Defold for definitivo).

## Protótipo web
- `web/aethelgard.html`: combate jogável em qualquer navegador (sem GPU), gerado por `npm run build-web`. Alternativa ao Defold, que não iniciou na GPU do usuário (RESULT_ADAPTER_UNSUPPORTED).
