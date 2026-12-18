# Fila de trabalho (a executar depois, um PR por módulo)

Regra: só começar um item quando o usuário pedir. Cada módulo segue o padrão de `src/equipment.js` e `src/crafting.js`, com testes e atualização de `docs/STATUS.md` e `docs/CHANGELOG.md`.

## 1. Inventário e economia (FEITO em 2026-12-18)
- `src/inventory.js`: slots, pilhas (`stackable`, `max_stack`), peso com valor padrão seguro para item sem peso, relíquias `unique_per_server` sem empilhar. Funções: `createInventory`, `addItem`, `removeItem`, `hasItem`, `getTotalWeight`, `getItemCount`.
- `src/economy.js`: tudo em Cobre (100 C = 1 P, 10.000 C = 1 O), `toCopper`, `formatCurrency`, `buyFromNpc`, `sellToNpc`, `calculateAuctionTax` (5%, ou 2% com reputação `honrado` em `FACTION_MERCHANTS`). Sem saldo, sem espaço ou sem o item: operação recusada.
- Testes: `tests/inventory.test.js`, `tests/economy.test.js`.

## 2. Progressão e sobrevivência (FEITO em 2026-12-18)
- `src/progression.js`: níveis 1 a 100 em 8 faixas (Iniciante 1-10, Aprendiz 11-20, Experiente 21-35, Veterano 36-50, Especialista 51-65, Mestre 66-80, Lendário 81-95, Mítico 96-100), 10 atributos primários. Funções: `addXp`, `allocateAttributePoint`, `getLevelTier`.
- `src/survival.js`: hp, mana, stamina, hunger, thirst, temperature, oxygen (0 a 100). Funções: `tickSurvival`, `consumeFoodOrPotion`, penalidades por fome/sede zerada.
- Testes: `tests/progression.test.js`, `tests/survival.test.js`.

## 3. Missões e reputação
- `src/reputation.js`: 7 níveis (`inimigo_publico`, `desconhecido`, `visitante`, `conhecido`, `respeitado`, `honrado`, `heroi`). Funções: `createReputationState`, `changeReputation`, `canAccessBenefit`.
- `src/quests.js`: estados `locked/available/active/completed`. Funções: `startQuest`, `completeObjective`, `applyQuestChoice`, `evaluateEnding` (4 finais de `data/quests.json`).
- Testes: `tests/quests.test.js`, `tests/reputation.test.js`.

## 4. Integração com a engine
O plano original falava em `dist/aethelgard-db.json` e em criar `defold/aethelgard_db.lua`. No repositório isso já existe com outros nomes:
- bundle: `defold/custom/aethelgard-db.json` (gerado por `npm run export-defold`);
- módulo Lua: `defold/aethelgard/db.lua`.
Inventário e economia já foram portados para Lua. Falta portar progressão e sobrevivência (e depois missões/reputação) se o Defold voltar a ser usado. A GPU do usuário não roda o Defold; o protótipo atual é o `web/aethelgard.html`.

## Pontos a confirmar antes do módulo 1
- Os campos `weight`, `stackable` e `max_stack` existem nos JSONs? Se não, definir valores padrão e registrar em `docs/STATUS.md`.
- A taxa de leilão (5% / 2%) e os preços vêm de qual arquivo? Confirmar com o lore.
- Remover `godot/` e `defold/` depois que o usuário confirmar o caminho web.
