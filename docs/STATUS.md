# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado (`npm run validate-data`).
- Combate: elementos, maestria, reações e status, cura, equipamentos e relíquias com maldições, sangramento, alcance (`src/combat.js`, `statuses.js`, `equipment.js`).
- Inventário, receitas, reforja do Dorn e consumíveis (`src/crafting.js`).
- Inventário (slots, pilhas, peso) e economia (cobre, compra/venda com NPC, taxa de leilão) em `src/inventory.js` e `src/economy.js`. Independentes de `crafting.js`, que mantém seu inventário simples.
- Progressão (níveis 1-100, 8 faixas, 10 atributos) e sobrevivência (stamina, fome, sede, temperatura, oxigênio, penalidades) em `src/progression.js` e `src/survival.js`.
- Missões e reputação em `src/quests.js` e `src/reputation.js`: 19 missões com estados, objetivos, escolhas (bênçãos, reputação de facções e divindades, estado de monstros, ganchos) e os 4 finais.
- Escolas novas: 20 elementos; matriz e 6 reações novas DEFINIDAS pelo usuário (2026-12-18); armadura reduzida e puxão ainda não entram no cálculo; 7 magias (SPELL_025 a SPELL_031) com valores provisórios; categorias (invocação, encantamento, ilusão, runologia, alquimia etc.) NÃO iniciadas.
- Categorias de magia (PROVISÓRIO): Evocação, Invocação, Encantamento, Ilusão, Transmutação, Adivinhação, Runologia, Alquimia, Proteção, Restauração e Deslocamento (acrescentada por mim). Classificação das 31 magias é minha; Transmutação, Adivinhação, Runologia e Alquimia ainda não têm magias. A categoria é só organização (sem regra de combate).
- Reações com vfx (PROVISÓRIO): propagação 50% do dano, puxão 2 m, raio 5 m para Tempestade/Ressonância/Colapso (Descarga mantém 6 m); cores, partículas e rótulos dos vfx são minhas sugestões. Silêncio do Dreno Dimensional ainda só registrado. O web não tem vários inimigos, então a propagação só aparece no motor/Godot.
- Camada multiplataforma: lógica pura pronta e testada em Node (device, input, quality, loop, character, animation, camera, environment); TODOS os valores (velocidades, distâncias, clima, perfis, limiares de FPS) são PROVISÓRIOS. NÃO verificado: execução em celular/PC/navegadores reais, exportações do Godot, animações (Blender/Krita) e interface de toque; nenhuma plataforma pode ser declarada suportada ainda.
- Enciclopédia/salvamento: web usa localStorage (fallback em memória); descoberta por criatura vista, magia e elemento usados.
- Engine: GODOT 4 com exportação Web (decisão do usuário em 2026-12-18; GDevelop abandonado, pasta godot/ preservada e NÃO apagar); o motor roda por JavaScriptBridge (godot/WEB.md; AethelgardCore.gd NÃO testado no Godot); `godot/aethelgard-core.js` inclui o motor inteiro (combate, progressão, sobrevivência, inventário, economia, missões, reputação, save). Falta: montar a cena/telas no próprio Godot (feito no editor, fora deste repositório).
- Salvamento: src/save.js, versão 1.
- Magias: 24 (SPELL_013 a SPELL_024 novas, ao menos 2 por escola). Efeitos EXECUTADOS no combate: dano, cura em área (`heal_allies`) e remoção de maldição/veneno (`cleanse`), dano contínuo com duração (`dot` + `dps_percent_of_hit`, Olho do Furacão: 10% do golpe por segundo por 6s), `lifesteal` sobre o dano efetivo (Dreno Vital), bônus contra aura (`bonus_vs_aura`, Tempestade de Raios +25% em alvo molhado, conferido antes do elemento consumir a aura) e `bonus_vs_tags` (Julgamento de Solara +25% vs undead/demon). Efeitos só DESCRITIVOS, como já eram nas 12 originais: estados (queimadura, lentidão, atordoamento, furtividade, molhado), empurrão, puxão, perfuração, dano em área, teletransporte e invocação. **Posição/invocação (novo, valores PROVISÓRIOS):** teletransporte (Passo das Sombras: 1,5 m atrás do alvo + furtividade 3 s; Fenda Dimensional: destino até 10 m, padrão recuo de 5 m), invocação (Convocar Sombra: exige criatura derrotada, 40% de HP/ataque dela, 1 ativa, 45 s; Legião do Abismo: 2 sombras, 25% do HP do herói, ataque 50% da magia, elemento Espírito, 35 s; ambas atacam a cada 2 s e o monstro escolhe dono ou sombra com chance igual) e dano em área (raio 4 m em torno do alvo, só inimigos com posição, sem reações). Furtividade quebra ao causar dano e não dá bônus (sem lore). Sem `pos` os efeitos de posição são ignorados (`sem_posicao`).
- Armas: 10 itens novos (4 cajados, varinha, grimório, machado, martelo, foice, adagas gêmeas), `damage_type` em todas as armas (`slashing`, `piercing`, `blunt`, `magic`), 7 classes novas em `weapon_classes`. O tipo de dano da arma agora usa `weak_to_damage_types` (x1.5) e `resistant_to_damage_types` (x0.5) dos monstros; martelo tem +20% contra alvo congelado ou de Terra (`special.damage_bonus_vs`). Validador exige slot, stats e `damage_type` nas armas.
- Port Lua de inventário e economia (`defold/aethelgard/inventory.lua`, `economy.lua`), conferido por cenários de paridade JS/Lua; progressão e sobrevivência também portadas (`progression.lua`, `survival.lua`). Total: 763 cenários.
- Exportador para engines: `npm run export-bundle` (Godot 4, `docs/GODOT.md`).
- Testes (`npm test`, 146) e CI no GitHub Actions.

## Problemas
- Nenhum confirmado.

## Pendências
- Godot: testar `godot/AethelgardDB.gd` dentro de um projeto Godot 4 (só o exportador foi testado).
- Provisórios do módulo inventário/economia: os JSONs não têm `weight` nem `max_stack`; padrão peso 1 e pilha 99; só 4 de 67 itens são `stackable`; NPC vende por `value_copper` e compra por 50%; `merchantRep` ainda não altera preços; taxa de leilão arredondada para cima.
- Provisórios das magias novas: valores de custo/recarga/poder/grau vêm do plano do usuário; durações (queimadura 6s, lentidão 4s, atordoamento 1,5s, dano contínuo 6s, furtividade 3s), o +25% de Tempestade de Raios e do Julgamento, `max_active` 2 e as descrições são meus; magias de área ainda atingem só o alvo principal.
- Provisórios das armas novas: qualidade dos 10 itens (comum=normal, incomum/raro=boa, épico=excelente); alcance das classes novas (cajado 2.0, varinha 1.5, machado 1.8, martelo 1.8, foice 2.5, grimório 1.0, escudo 1.0 m; `shield` ainda sem item); descrições são minhas; `ITEM_FACA_DE_CACA_SIMPLES` não tinha atributos e ganhou ataque 10 e valor 15 C; `cold_metal` em MOB_003 (`weak_to_damage_types`) não é um dos 4 tipos de dano: o validador o aceita, mas nenhuma arma o usa ainda (a fraqueza não dispara); ataque básico de cajado/varinha usa o stat `attack` (o poder `magic` entra nas magias); o grimório vai em `off_hand` e não aparece no seletor de arma da versão web.
- Provisórios do módulo 3 (confirmar com a lore): nível inicial de reputação 'desconhecido'; 'up'/'down' = ±1 nível; favor divino é inteiro (0 neutro, 'hostil' se < 0); desbloqueio: principais em ordem dentro do ato e o ato N só abre com o ato N-1 concluído; missão com escolha só conclui com objetivos e escolha; regras dos finais: 001 = favor ≥ 2 com Ysmara e Nyxalia; 002 = favor ≥ 2 com Malakor + Assassinos ≥ respeitado + flag `trama_destruida`; 003 = flag `aceitou_maldicao_vhaelor`; 004 = nenhum favor ≥ 1 + Ordem das Cinzas ≥ respeitado; prioridade 003 > 002 > 001 > 004. As decisões `trama_destruida` e `aceitou_maldicao_vhaelor` ainda não têm missão própria nos dados.
- Valores aprovados pelo usuário (2026-12-18): XP 100 x nível, 3 pontos por nível, atributo inicial 5, barras de fome/sede como saciedade e taxas atuais. `ITEM_AGUA_PURIFICADA` agora restaura 45% de sede (`ITEM_CANTIL_DE_AGUA` não foi criado: não existe na lore).
- Provisórios do módulo 2: XP por nível = 100 x nível, 3 pontos de atributo por nível, atributo inicial 5; todas as taxas de fome, sede, temperatura, oxigênio, stamina e regeneração (`RATES` em `src/survival.js`); barras de fome/sede são saciedade (100 = cheio); água purificada restaura sede (45%); hidratação ausente conta como cheia (1), como em `equipment.js`.
- Valores provisórios a confirmar com a lore: alcance por classe de arma, preços de materiais por raridade, parâmetros do sangramento (5s, 10% do golpe/s), tag `dimensional` (BOSS_004/BOSS_005), raridade/qualidade dos itens oficiais.

## Última atualização
- 2026-12-18: módulos 1 e 2 da fila, port Lua de inventário/economia, UI web redesenhada, testes da UI (101 testes).

## Defold (port Lua)
- `defold/`: projeto + módulos Lua; 192 cenários gerados do motor JS conferem em Lua 5.4 e LuaJIT.
- Pendente: abrir `defold/` no editor do Defold e rodar (`main/main.script`) — o editor não foi executado aqui.
- `godot/` mantido (pode ser removido se o Defold for definitivo).

## Protótipo web
- `web/aethelgard.html`: combate jogável em qualquer navegador (sem GPU), gerado por `npm run build-web`. Alternativa ao Defold, que não iniciou na GPU do usuário (RESULT_ADAPTER_UNSUPPORTED).

- Nível máximo 10000 (decisão do usuário, 2026-12-18). Provisório: multiplicadores de XP por raridade, faixas 101-10000, 3 pontos de atributo por nível (30 mil pontos no máximo).
- Mundo vivo (dados PROVISÓRIOS, 2026-12-18): `data/fauna.json` (25 animais, 11 biomas), `data/npcs.json` (20 NPCs com rotina, diálogo e loja), `data/structures.json` (20 estruturas e 8 construções mágicas com limites de massa/duração/mana/grau) e 10 missões secundárias novas (QUEST_020 a 029, atos 2-3, nível 16-100). Tudo marcado `provisional: true`, validado em `src/dataLoader.js` (`validateWorld`) e testado em `tests/world-data.test.js`; ainda NÃO consumido pelo motor/protótipos (só no bundle e em `Aethelgard.data.maps` do Godot). Inexistente: XP no protótipo 3D. Há 29 missões (14 principais, 15 secundárias) e drops de itens por monstro (chance/min/max) no `data/monsters.json`.
