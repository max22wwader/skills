# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado (`npm run validate-data`).
- Combate: elementos, maestria, reações e status, cura, equipamentos e relíquias com maldições, sangramento, alcance (`src/combat.js`, `statuses.js`, `equipment.js`).
- Inventário, receitas, reforja do Dorn e consumíveis (`src/crafting.js`).
- Testes (`npm test`, 60) e CI no GitHub Actions.

## Problemas
- Nenhum confirmado.

## Pendências
- Importação do banco na engine (Unity/Godot): exige definir a engine.
- Valores provisórios a confirmar com a lore: alcance por classe de arma, preços de materiais por raridade, parâmetros do sangramento (5s, 10% do golpe/s), tag `dimensional` (BOSS_004/BOSS_005), raridade/qualidade dos itens oficiais.

## Última atualização
- 2026-12-17: pendências do combate resolvidas e suíte de integração.
