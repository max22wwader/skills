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

## 3. Missões e reputação (FEITO em 2026-12-18)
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
- (cancelado) Remover godot/: o usuário usará o Godot (Web). defold/ fica em reserva.

## Backlog sugerido (colado pelo usuário em 2026-12-18; não iniciado, escopo a confirmar)
- (FEITO em 2026-12-18) Armas e cajados: ampliar `weapon_class` (staff, wand, axe, hammer, scythe, grimoire, shield) e `damage_type`; lista de 10 itens novos (cajados por elemento, grimório, machado, martelo, foice, adagas gêmeas) com requisitos e valores.
- (FEITO em 2026-12-18; efeitos de área/estado ainda descritivos) Magias: de 12 para 24 (SPELL_013 a SPELL_024, uma por escola, graus variados).
- FEITO: sistema de invocação e posição (ver CHANGELOG).
- FEITO: 7 escolas novas (matriz, 6 reações, 1 magia cada). Falta: categorias (invocação, encantamento, ilusão etc.), depois do salvamento.
- FEITO: categorias de magia (dados + filtro no web); faltam magias para Transmutação, Adivinhação, Runologia e Alquimia e regras próprias por categoria.
- FEITO: reações com `vfx`, propagação em área, armadura reduzida e puxão. Falta: intensidade/ícone de aura, objetos do cenário (água, árvores, fogueiras) como alvo de reação.
- FEITO (lógica): enciclopédia, persistência (storage), device/input/quality/loop, personagem/animação/câmera, ambiente/vento. PENDENTE (depende do Godot/dispositivos/arte): cenas e eventos no editor, animações em Blender/Krita, UI de toque, partículas/vfx visuais, áudio, exportação e teste real em Android/PC/navegador, regras de montaria/domação, construção modular, servidor online (fora de escopo atual), enchantments/focos (precisam de lore), magias das 4 categorias vazias (lore).
- FEITO: salvamento (src/save.js). Ports Lua de quests/reputation/save CANCELADOS (engine é Godot 4 Web). godot/, docs/GODOT.md e GEMINI_CONTEXT.md: NÃO remover (o usuário usará o Godot).
- FEITO: módulos de jogo e save no godot/aethelgard-core.js. Defold fica em reserva (nada será apagado sem confirmação).
- Enciclopédia alimentada pelo próprio banco, encantamentos, focos mágicos, salvamento com versão, abas de interface.
- Limpeza: NÃO remover godot/ nem docs/GODOT.md. GEMINI_CONTEXT.md: preencher ou remover só com confirmação.
Observação: são ideias de escopo grande; cada item exige confirmação de lore e balanceamento antes de virar PR.

- GDScript: portar save, quests, reputation, storage, encyclopedia; testar em Godot 4.

## Plano "Mundo vivo" (prompt de atualização do usuário) — alvo: web3d (navegador); nível máx. 10000 é decisão pendente
Já existe no motor: escolas/elementos/reações, progressão, sobrevivência (hp/mana/fôlego básicos), inventário, economia, ambiente/clima (src/environment.js), animação (src/animation.js), câmera, input, qualidade, save.
- Etapa 1 (feita): análise + backup (git). Etapa 2: movimentação (corrida/rolamento/escalada/inclinação) e física básica no web3d.
- Etapa 3: água (profundidade, natação, mergulho, fôlego, temperatura) + congelamento de lago com colisão progressiva.
- Etapa 4: grimório + magia livre (combinação de elementos, níveis Iniciante→Arquimago, limites de massa/duração/mana). Valores do usuário necessários.
- Etapa 5: construção mágica com colisão real (barreira, escada de gelo, ponte, pilares) + persistência no save.
- Etapa 6: 8 biomas, criaturas/NPCs com rotinas e ecologia. Etapa 7: combate/boss regionais, curva de XP até 10000 (precisa confirmar: hoje o nível máximo do projeto é outro), HUD de necessidades, mapa. Etapa 8: salvar mundo alterado, LOD/otimização, testes.
- Não prometer nada disso como pronto antes de rodar no navegador.

## Rodada 2 do 3D (prompts "mundo vivo reativo" e "mira/ambiente destrutível") — nome de exibição: Aetherion
Ordem proposta: (A) vento global + grama interativa (curva ao herói, shader) + flores/árvores por partes; (B) capa com tecido (ossos secundários/molas); (C) água: volume, natação, mergulho, fôlego; (D) mira inteligente (TargetingManager, Tab, indicador); (E) materiais (inflamável…) + fogo em árvore + coleta por partes; (F) animal com esqueleto/rig; (G) superfícies/passos/sons; (H) salvar alterações do ambiente. Cada etapa só é "pronta" após rodar no navegador. Referências visuais do usuário: imagens de grama/flores/folhas/capa/água/ervas.

## 5. Narrativa: RELIC_005 e QUEST_014 (FEITO em parte em 2026-12-21)
- FEITO: QUEST_014 ganhou escolhas (aprovadas pelo usuário em 2026-12-21). A: "Aceitar a Maldição de Vhaelor" liga `aceitou_maldicao_vhaelor` (ENDING_003 -> RELIC_005) e baixa o favor de DEITY_SOLARA; B: "Recusar a Maldição" sobe o favor. Efeito novo `flag` em `src/quests.js` (applyQuestChoice).
- FEITO: validação no servidor dos objetivos verificáveis: coleta (item no inventário do servidor) e abate (mortes contadas pelo servidor desde que a missão foi aceita). 13 de 63 objetivos (5 coleta, 8 abate).
- FEITO: dreno da maldição no servidor (RELIC_001: 1 Vitalidade/hora equipada; reforjada: metade), aplicado a cada requisição autenticada pelo relógio do servidor.
- PENDENTE: objetivos de NPC, exploração e região (7) e manuais (43) seguem confirmados pelo cliente. Para validar, o posicionamento do mundo (estruturas, NPCs, regiões) precisa ir do cliente para `src/`, e os objetivos manuais precisam de dados estruturados.
- FEITO (2026-12-21): origens de RELIC_002 (QUEST_029), RELIC_003 (QUEST_017) e RELIC_004 (QUEST_025) e textos das escolhas do QUEST_014 aprovados pelo usuário.

## 6. Renderização do mapa inteiro e casas por dentro (FEITO em 2026-12-21)
- FEITO (2026-12-21, rodada 19): mapa inteiro renderizado: anel de terreno distante com a mesma altura e cor (buraco nos chunks carregados), florestas distantes pela mesma densidade, água distante, câmera até 560 m e névoa terminando em 110/160/210/260 m por perfil (antes: borda dos chunks, ~60-90 m). Pendente: conferir FPS no celular.
- FEITO (2026-12-21, rodada 18): casas com empenas fechando o telhado, paredes com espessura, vão de porta com a folha aberta, piso, cama, mesa, banco, barril e lareira sob a chaminé; telhado some ao entrar e a câmera sobe. Pendente: porta que abre e fecha com animação, NPCs dentro das casas.
