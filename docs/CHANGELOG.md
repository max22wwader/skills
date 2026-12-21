# Histórico de alterações

Registrar versões, mudanças relevantes, correções e testes.
Não registrar credenciais ou informações secretas.

## 2026-12-21 (3D: mapa inteiro renderizado — rodada 19)

- Antes, a névoa fechava na borda dos chunks carregados (~60-90 m) e o corte do mundo aparecia como uma faixa atrás da vila; a câmera parava em 300 m.
- Anel de terreno distante (grade de baixa resolução, mesma altura e cor; buraco onde já há chunk detalhado), florestas distantes instanciadas pela mesma regra de densidade dos chunks (2 malhas, até 2000 árvores por perfil) e anel de água além do plano de ondas. Refeito quando os chunks de uma célula nova terminam de carregar.
- Névoa termina em 110/160/210/260 m (muito baixo/baixo/médio/alto); câmera até 560 m. Valores provisórios.
- HUD: em telas estreitas os 4 botões do topo ficam menores e não encostam no painel do Kael.
- Testes: 455 com Postgres, 0 falhas.

## 2026-12-21 (3D: casas com interior — rodada 18)

- Casas (`house` em `web3d/main3d.js`): empenas (prisma) fecham os vãos do telhado; paredes com espessura e vão de porta (1,6 m) com a folha aberta; janelas na frente e no fundo; piso de tábuas, cama com travesseiro, mesa com banco, barril e lareira com fogo encostada no fundo, sob a chaminé. Nas casas giradas, a porta saía no meio da casa: corrigido.
- Telhado, sótão e forro de cada casa ficam numa malha própria que some quando o Kael está dentro; em terceira pessoa a câmera sobe acima das paredes. Colisão pelas paredes (vão livre) e pelos móveis.
- Testes: 454 com Postgres, 0 falhas.

## 2026-12-21 (aprovação da fase narrativa)

- Usuário aprovou as origens de RELIC_002 (QUEST_029), RELIC_003 (QUEST_017) e RELIC_004 (QUEST_025) e as escolhas do QUEST_014. Notas de provisório trocadas por aprovado em `server/relicSources.js`, `data/quests.json` e docs; bundles regerados.

## 2026-12-21 (fase narrativa: QUEST_014, objetivos no servidor e dreno da maldição)

- `data/quests.json`: QUEST_014 com escolhas provisórias (A aceita a Maldição de Vhaelor e liga `aceitou_maldicao_vhaelor`; B recusa). `src/quests.js`: efeito `flag` nas escolhas. Pela rota `/quests/QUEST_014/choice`, a escolha A leva ao ENDING_003 e à RELIC_005 (com Solara hostil e espírito 35).
- `server/game.js`: o servidor conta mortes por monstro (`kills`), guarda a base ao aceitar a missão e recusa com 409 `objetivo_nao_cumprido` (campos `falta`, `tem`, `precisa`) objetivos de coleta sem o item e de abate sem as mortes. Os demais tipos seguem confirmados pelo cliente.
- Dreno da maldição no servidor (`tickCurses`) a cada requisição autenticada.
- Bundles regerados (Defold, Unity, Godot, 2D e 3D) por causa da mudança em `data/quests.json`.
- Testes: 453 com Postgres, 0 falhas (novo `tests/serverQuestRules.test.js`); `validate-data` ok.

## 2026-12-20 (3D: câmera 1ª/3ª pessoa, arma na mão, nado e arbustos — rodada 17)

- Câmera: tecla V ou botão do olho alterna 1ª e 3ª pessoa (escolha salva). Em 1ª pessoa a câmera fica nos olhos do Kael, na mesma direção da câmera de trás; corpo e capa somem.
- Arma na mão segue o equipamento: o cajado agora é o item "Cajado de Madeira Simples", equipado no início (saves antigos recebem uma vez, marcador `KIT:CAJADO`). Equipar outra arma devolve o cajado à bolsa e mostra a arma nova (adaga, espada, arco, martelo, lança ou tomo); sem arma, a mão fica vazia. Provisório: o cajado dá +18 de magia (dados do item), o que o enfeite antigo não dava.
- Drops de armas e equipamentos com modelo 3D (espada, adaga, cajado, arco, martelo, lança, tomo, elmo, peitoral, botas, capa, escudo, anel), maiores no chão.
- Nado: a lógica usa o nível desenhado da água (antes ficava 0,55 m abaixo e o Kael andava com água no peito). Nadando, ombros na linha d'água.
- Arbustos: em dobro e maiores (1,15 a 2,1x); a grama alta escondia os antigos.
- Testes: 446 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (3D: drops com forma própria, ruínas, árvores secas e grama cheia — rodada 16)

- Drops: cada item que cai de monstro ou animal tem modelo 3D pela forma (presa, chifre, coração, olho, pele, carne, escama, pena, cauda, essência, ferradura, runa, pérola, cristal, cogumelo, madeira, erva, minério, poção, moeda) e cor pelo nome (vermelha, gelo, dourado, esmeralda, fogo...), com anel no chão na cor da raridade. Forma e cor em `src/inventoryUi.js` (`dropKind`, `dropLook`); a bolsa usa ícones novos pela mesma forma.
- Ruínas espalhadas (parede quebrada, coluna com tambor caído, arco com viga tombada) em ~30% dos chunks, com árvores secas por perto; árvores secas soltas nos campos; três árvores secas na ruína do início.
- Grama cheia: tufos variam a densidade sem clareiras (mínimo 70%), lâminas 1,7x mais largas, densidade maior (baixo 3,2 / médio 5 / alto 9 lâminas por m²), chão sob a grama em verde escuro.
- Fila: renderização uniforme no mapa inteiro e casas com telhado sem falhas e interior (docs/FILA.md, seção 6).
- Testes: 444 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (3D: resolução cheia volta a ser o padrão)

- Pedido do usuário após ver o pixel art no PC (pixels de 5 px e pontilhado forte, granulado): o padrão volta à renderização em resolução cheia. Pixel art fica no menu, desligado.
- Pixel art mais fino quando ligado: ~360 px no lado menor (antes 200), 16 níveis de cor (antes 10), pontilhado 0,45 (antes 0,85).
- Quem já escolheu no menu mantém a escolha (`prefs.pixel`).

## 2026-12-20 (3D: grama alta e trilha — rodada 15)

- Grama 1,25x a ~1,95x mais alta (tufos por ruído, mais alta na beira da trilha), 18% mais escura e com mais lâminas secas (palha). Opções novas e retrocompatíveis em `web3d/lib/foliage-grass.js`: `heightMul`, `tone`, `extraDry`.
- Trilha: pedrinhas achatadas no leito de terra e pedras maiores na beira (props do chunk, sem colisão).
- Testes: 442 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (3D: fogueira e chaminés com fumaça — rodada 14)

- Chaminés de pedra em 4 de cada 6 casas das vilas; estalagem e cabana (que já tinham chaminé) também soltam fumaça.
- Sistema de fumaça próprio (mistura normal; as partículas antigas são aditivas e só clareiam): sobe, abre, deriva com o vento, some no fim, recebe névoa e escurece à noite. Fogueira mais densa (7 nuvens/s) que chaminés (4/s); só emissores a até 80 m; menos fumaça nos perfis baixos; desligada com movimento reduzido.
- Testes: 441 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (3D: pixel art padrão e fratura 3D — rodada 13)

- Pixel art é o visual padrão: cena num render target de resolução baixa (pixel de 2 px no celular), passe final com tone mapping, sRGB, paleta de 10 níveis por canal e pontilhado Bayer 4x4; canvas ampliado sem suavizar. HUD continua nítida. Resolução dinâmica desligada nesse modo. Menu: "Visual pixel art" (desligar volta ao visual suave; escolha salva).
- Fratura 3D: monstros e fauna se partem em blocos com as cores do modelo (velocidade para fora, giro, gravidade, quique no terreno, encolhem no fim). InstancedMesh com até 320 blocos (1 draw call); menos blocos nos perfis baixos.
- three.js: bundle regenerado (0.160.0, esbuild do repo; reproduz o anterior byte a byte) com `WebGLRenderTarget` e `NearestFilter` exportados.
- Limite conhecido: partículas, estrelas e folhas (shaders sem chunks de cor) ficam um pouco mais claras no pixel art.
- Testes: 440 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (3D: Android, atmosfera da referência e iOS)

- Gamepad: `navigator.getGamepads()` protegido (`hasGamepadSafe`); antes, WebView/`content://` no Android lançava SecurityError e derrubava o jogo.
- Faixa de diagnóstico (build, WebGL, frames, último erro): só aparece com `?debug`, com erro capturado ou sem frames após 4 s. Confirmou no celular real que o travamento era cópia antiga do arquivo (build novo: 34 FPS).
- Rodada 12 (referência do usuário: vila nublada e enevoada): piso de céu cinza e de névoa sobre qualquer clima, sol mais suave sob o cinza, exposição 1,0. Rótulo do clima limpo passa a "Encoberto".
- iOS: HUD respeita `safe-area-inset-top`; página publicada como artefato (link https) porque o Safari do iPhone não roda HTML local.
- Testes: 439 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (reforja da RELIC_001 no servidor)

- Nova regra `reforgeRelic` em `server/game.js` e rota `POST /players/:id/relics/:relicId/reforge` (só RELIC_001 com RECIPE_003). Reusa `canCraft` de `src/crafting.js` sobre visão do inventário por contagem.
- Consome ITEM_CORACAO_DE_MITHRIL_FUNDIDO e ITEM_FRAGMENTO_DA_TRAMA_PARTIDA; a relíquia fica com o dono; grava `reforged.RELIC_001` (campo novo em `createPlayer`, inicializado em jogadores antigos).
- Testes: sucesso com reputação e ingredientes; recusas por ingrediente, reputação, relíquia ausente, reforja repetida, relíquia inexistente; sem token.
- Pendências: dreno pela metade ainda só no cliente; RELIC_005 segue sem missão que defina `aceitou_maldicao_vhaelor` (ligar a QUEST_014); origens de RELIC_002/003/004 são provisórias.
- Testes: 438 com Postgres, 0 falhas; `validate-data` ok.

## 2026-12-20 (origem das relíquias por missão e final)

- Novo `server/relicSources.js`: RELIC_001 em QUEST_008; RELIC_002, 003 e 004 em QUEST_029, QUEST_017 e QUEST_025 (escolha de design, a revisar); RELIC_005 no final ENDING_003. Sem drop por RNG.
- Rotas de missão no servidor (`start`, `objective`, `choice`) com o engine de `src/quests.js`. Concluir a missão-fonte concede a relíquia pela trava 1/1; se já tem dono, a missão conclui e a resposta traz o motivo.
- Rota `POST /players/:id/endings/claim` para o final. A antiga `/relics/claim` foi removida (era a porta de entrada que a origem precisava fechar).
- Reputação real agora entra em `canEquip` (RELIC_005 exige hostil com DEITY_SOLARA).
- Teste de reinício completo com relíquia via HTTP contra Postgres (`tests/serverPg.test.js`).
- `npm test` roda com `--test-concurrency=1`: os testes de Postgres compartilham o banco e travavam em paralelo.
- Testes: 435 com Postgres (430 + 5 pulados sem ele). Validação de dados ok.
- Limitações: objetivos de missão são confirmados pelo cliente; RELIC_005 não tem missão que defina a flag; reforja RECIPE_003 não implementada.

## 2026-12-20 (persistência em Postgres)

- Novo `server/pgStore.js`: Postgres via `DATABASE_URL` (driver `pg`). Tabelas `players` (JSONB, nome único sem diferença de caixa) e `relic_owners` (chave primária por relíquia). O servidor escolhe o banco no boot (`chooseStore`); sem `DATABASE_URL`, segue com o JSON.
- `server/store.js` ganhou a mesma interface assíncrona (`init`, `insertPlayer`, `savePlayer`, `claimRelic`, `releaseRelic`).
- Relíquia 1/1: checagem pura (`checkRelicClaim`), trava atômica no banco (`claimRelic`), entrega (`grantRelic`) e gravação. Falha de gravação desfaz o item e libera a trava.
- Falha de escrita responde 500 (nunca 200 falso). Nome duplicado em corrida: só um cadastro vence.
- CI com serviço `postgres:16` e `TEST_DATABASE_URL`.
- Testes: 430 com Postgres (426 + 4 pulados sem ele). Validado localmente com reinício do servidor contra Postgres 16.
- Pendente: origem real das relíquias (drop/missão), próxima etapa.
- Plano: `docs/superpowers/plans/2026-12-20-persistencia-postgres.md`.

## 2026-12-20 (fase do servidor Node.js)

- Novo `server/`: `index.js` (HTTP, `process.env.PORT`), `game.js` (regras autoritativas reutilizando `src/`), `store.js` (JSON com escrita atômica; recusa arquivo corrompido em vez de sobrescrever).
- Rotas: criar jogador (token guardado só como hash), estado próprio, mover, encontro, atacar, magia, equipar, vender, reivindicar relíquia.
- Anti-cheat: velocidade de movimento, alcance, recarga real, mana, posse antes de equipar/vender, relíquias 1/1 com trava global.
- `package.json`: `"start": "node server/index.js"`; `server-data/` no `.gitignore`.
- Testes: `tests/server.test.js` (11). Total 420 passando; `npm run validate-data` ok.
- Limitações: banco local sem persistência no Render; monstros só em memória; sem rate limit.

## 2026-12-20 (loop visual, rodada 11: espuma da água)

- Espuma em volta de pedras e estruturas da margem: obstáculos marcados com `shore` (pedras com base abaixo de WATER+1,2 e estruturas com base abaixo de WATER+1,5) geram um anel de ~1,2 m na mesma textura de espuma.
- Espuma pulsa em fase com a crista das ondas (mesma fase do vertex shader), sem partículas nem geometria extra.
- Espuma um pouco mais forte e mais clara. Ainda sutil de longe; o ajuste final fica para o celular.
- Limitação: a textura cobre 128 m ao redor do jogador e só considera obstáculos dos chunks carregados.
- Testes: 409 passando. Captura em PC sem erros de console (pedra da margem no mapa).

## 2026-12-20 (loop visual, rodada 10: água)

- Água com material próprio (`ShaderMaterial` em `web3d/main3d.js`): ondas suaves no vertex shader (malha 150×150), Fresnel, reflexo do céu e brilho do sol.
- Espuma na margem: textura 64×64 (2 m por célula) com a altura do terreno ao redor do jogador, atualizada a cada passo de 8 m. Faixa estreita junto à linha d'água; ainda fraca na margem de areia (ajustar no celular).
- Cor profunda segue o céu; cor rasa mais clara; intensidade acompanha a luz do dia e da noite.
- `web3d/vendor/three-entry.js` e `three.min.js` regenerados (three r160) para exportar `DataTexture`, `LinearFilter`, `ClampToEdgeWrapping`, `RGBAFormat`, `UniformsLib` e `Vector2`.
- Investigação do teste intermitente de `tests/web.test.js` (1921070): sem causa confirmada, registrada em `docs/STATUS.md`. Nenhuma alteração de código.
- Testes: teste novo de regressão da água em `tests/web3d.test.js`. Captura do PC sem erros de console.

## 2026-12-20 (loop visual, rodada 9: estruturas em blocos)

- Casas: cumeeira de telha e vigas de madeira nas fachadas longas (`house` em `web3d/main3d.js`).
- Ruínas: coluna caída, musgo nas bases e laje rachada.
- Estandarte de tecido ao lado do acampamento: poste de madeira e pano de cor de ferrugem com losango de brasa; balança com o vento da capa (`capeW`). Tem colisor.
- Torii não foi incluído: o artbook não tem esse estilo. Estruturas continuam em blocos (não InstancedMesh; cada estrutura já é uma malha única).
- Testes: 407 passando. Captura em PC sem erros de console.

## 2026-12-20 (loop visual, rodada 8: Kael com detalhes do turnaround)

- Cabelo castanho-escuro (`#3b312c`, artbook) com mechas bagunçadas; gola carvão; botas de couro marrom; fissuras emissivas nas ombreiras de aço.
- Respiração contínua no idle (peito sobe e desce, `poseKael`).
- Pendentes do Kael: silhueta ainda em blocos (não virou low-poly de verdade), pele mantida (`#dcab84`, o artbook pede `#b58a6a`), capa sem pontas rasgadas novas.
- Testes: 406 passando. Captura em PC sem erros de console.

## 2026-12-20 (loop visual, rodada 7: luz da fogueira e cintilação da tocha)

- Luz pontual quente `#ff7b29` na fogueira do acampamento (`campLight` em `web3d/main3d.js`): intensidade e alcance oscilam em tempo real e crescem à noite. Só no perfil alto e sem sombra projetada.
- Cajado do Kael: cintilação extra na luz (frequências rápidas somadas à pulsação existente). A cor continua seguindo o elemento da última magia.
- Testes: 405 passando. Captura noturna sem erros de console.

## 2026-12-20 (loop visual, rodada 6: sombras de contato)

- Manchas de contato (`contactShadow` em `web3d/main3d.js`) sob a base do acampamento, a brasa da fogueira, a tenda e a tora.
- Sombra dos pés do Kael sempre visível (mais leve quando há sombra projetada).
- Pendentes: luz da fogueira e da tocha, névoa mais fria no médio plano, modelos low-poly (Kael, árvores, barraca).

## 2026-12-20 (loop visual, rodada 5: grama em tufos orgânicos)

- Densidade da grama modulada por ruído (`grassClump` em `web3d/main3d.js`): manchas densas e clareiras no lugar de fileiras. A densidade média caiu um pouco.
- Pendentes: sombras de contato, luz da fogueira e da tocha, névoa mais fria no médio plano, modelos low-poly (Kael, árvores, barraca).

## 2026-12-20 (loop visual, rodada 4: grama dessaturada)

- Cores da grama (`web3d/lib/foliage-grass.js`, todos os biomas) dessaturadas em 45%, mantendo o gradiente base->ponta. Pontas de verde-limão viram oliva-sálvia.
- Pendentes: distribuição em fileiras (grade), sombras de contato, luz da fogueira e da tocha, névoa mais fria no médio plano, modelos low-poly (Kael, árvores, barraca).

## 2026-12-19 (loop visual, rodada 3: mundo dessaturado)

- Terreno (grama e terra) dessaturado em 30%; estruturas dessaturadas em 35% via `bake(parts, desat)`. Criaturas e NPCs não mudaram.
- Parcial: as lâminas de grama (`src/vegetationAnim` e `web3d/lib`) têm cor própria e ainda estão verdes. Ajuste separado.

## 2026-12-19 (loop visual, rodada 2: névoa fria no ciclo inteiro)

- Horizonte diurno passa a azul-acinzentado (`#b9c8d6`); noturno `#24344f`; entardecer `#d08f78` (mais dessaturado). A névoa segue o horizonte.
- Resolvido: névoa fria (item 3 do laudo). Pendentes: barra da capa (parcial), relevo e cor do mundo, água e grama, estruturas em blocos.

## 2026-12-19 (loop visual, rodada 1: veios rúnicos na capa)

- Capa do Kael com faixas emissivas laranja (cor de runas) na barra inferior, na face de fora. Parcial: são faixas retas, sem os veios ramificados do artbook.
- Pendente (rodada 2): névoa fria e cor do céu. Depende de decisão sobre a paleta do ciclo dia/entardecer, porque o horizonte e a névoa vêm de `SK` em `web3d/main3d.js`.

## 2026-12-19 (tumba de Anúbis: tamanho do JSON)

- Tamanho visual da tumba passa a ser 44 × 44 × 18 m, igual a `data/structures.json` (antes limitado a 24 × 24 × 10). As 20 estruturas continuam posicionadas (verificado no navegador).
- Pendente: interior explorável (corredores, câmaras, salão final), colisão interna e enigma.

## 2026-12-19 (fase 5 do polimento: conjuração em 3 etapas)

- Conjuração em três etapas, dentro dos 0,5 s do estado `cast`: formação (50%, braços erguidos e cristal crescendo com círculo de runas no chão), lançamento (30%, braços para a frente e onda de pressão no chão) e resíduo (20%, aura de faíscas e cristal dissipando).
- Funções: `castFx` e `castPulse` em `web3d/main3d.js`; teste em `tests/web3d.test.js`.
- Testes: `npm test` com 397 passando.

## 2026-12-19 (fase 4 do polimento: mecânicas de terreno)

- Novo `src/terrainMoves.js` (puro, testado em `tests/terrainMoves.test.js`): nado em água funda (Kael abaixo da superfície, velocidade ×0,5), escalada em parede íngreme (gasta estamina, 14 por subida) e deslize em declive forte (acelera e freia sozinho). Valores provisórios, a ajustar em teste de jogo.
- `web3d/main3d.js`: poses próprias para nado, escalada e deslize (`poseTerrain`); sem alterar `src/animation.js`.
- Referências usadas: BotW (escalada com roda de estamina que força a queda ao zerar; cortada a ideia de recuperar estamina subindo), ver destructoid.com, gamesradar.com e mynintendonews.com; Ghost of Yotei cortou escalada (pushsquare.com).
- Testes: `npm test` com 396 passando.

## 2026-12-19 (fase 3 do polimento: Kael 3D)
- Paleta do Kael 3D alinhada ao artbook: capa carvão (#2b2a30 e #1d1c21), aço (#9aa0a8, #6f7178), couro marrom (#5a3a24). Runas laranja (#ff6a1f) mantidas.
- Teste novo em tests/web3d.test.js. Modelo, animação e carregamento de .glb não foram alterados.

## 2026-12-19 (fase 2 do polimento: HUD)
- Painel de Kael com retrato em SVG (sem imagem externa) e barras à direita; ids das barras preservados.
- Dica de controles de teclado no canto inferior esquerdo (oculta em telas de toque).
- Teste novo em tests/web3d.test.js. Missão acompanhada e minimapa com bússola já existiam e não foram alterados.
- Pendentes desta série: refinamento visual do Kael 3D (fase 3), animações de movimento (fase 4) e conjuração em 3 estágios (fase 5).

## 2026-12-19 (correção: celular sem WebGL2 e painel do mapa)
- Causa da tela vazia no celular: criaturas esqueletadas (SkinnedMesh) compilam um shader com `textureSize`, que não existe no WebGL1. Sem WebGL2, `crAssign` (web3d/main3d.js) passa a usar o limite zero: as criaturas ficam como malhas low-poly, sem esqueleto. Sem erros de shader; testado com WebGL2 bloqueado no Pixel 5 (emulado).
- three.min.js: a versão r160 (introduzida na fase 4b, antes era r187) foi mantida; o build atual é o testado. A mudança de versão não estava descrita no commit anterior.
- Painel de detalhes do mapa: `.mapdet` e `.mapfilt` não encolhem mais em flex (o texto de fauna/drops invadia os filtros).
- Teste novo em tests/web3d.test.js cobre as duas correções.

## 2026-12-19 (fase 4b: Kael e tela de personagem)
- Atributos oficiais no protótipo: `endurance`/`charisma` trocados por `resistance`/`perception` em web/aethelgard.html e web/main.js (alinhado a src/progression.js). Teste em tests/web.test.js. Golden (scripts/gen-golden.js) ainda usa os nomes antigos: pendente, exige regerar paridade Lua/Godot/Unity.
- Kael 3D: carregamento opcional de .glb (botão "Carregar .glb" no painel Personagem; "Usar blocos" volta ao procedural). Validação em src/kaelModel.js (extensão, glTF 2.0, tamanho ≤ 25 MB, tamanho declarado) antes do GLTFLoader. O .glb troca só o corpo: capa, pose e animações continuam no modelo de blocos. Não guardado no save (reabrir a página volta ao procedural).
- Bundle do three (web3d/vendor): GLTFLoader e Box3 adicionados (≈ +9 KB). Versão de origem: three 0.160.1 (npm), para o build do esbuild.
- Painel Personagem: placeholder substituído por status real do modelo. Nível, XP, 10 atributos, equipamento e resumo de combate já existiam e foram mantidos.
- Testes: tests/kaelModel.test.js (7); web3d/web.test.js ajustados. npm test: 385 passando. Verificado no Chromium: .glb válido carrega, inválido é recusado com mensagem, sem erro de JS.
- Pendente da fase 4b: refinamento visual do Kael (ombreiras, runas e animações de conjuração) não foi feito nesta passagem; é trabalho de arte separado.

## 2026-12-19
- 3D, etapa 1 da UI: inventário grande (tecla I/Bolsa) com 11 abas por categoria, grade com ícones SVG, raridade, selo de equipado, tooltip, painel de detalhes/comparação e ações (equipar/desequipar, usar, separar, combinar, organizar, descartar com confirmação); layout próprio no celular (abas roláveis, folha inferior, fechar 48 px). Regras puras em `src/inventoryUi.js` (+ `tests/inventoryUi.test.js`); o equipamento do herói (`hero.equipment`) alimenta o combate via `src/equipment.js` e vai no save (`equipment`, compatível com saves antigos). Painel Personagem (slots + totais; modelo 3D = placeholder). Menu de pausa novo (Continuar, Mapa, Inventário, Personagem, Grimório, Missões, Configurações, Salvar/Carregar, Voltar ao menu principal com confirmação e tela de título provisória). Provisório: kit inicial com Faca Enferrujada; velocidade de itens só exibida; sem áudio/volume; categoria derivada por regra (ver cabeçalho de src/inventoryUi.js).

## 2026-12-18
- Mundo vivo (dados): fauna.json, npcs.json, structures.json (estruturas + construções mágicas) e QUEST_020-029 (secundárias), tudo `provisional`; dataLoader com referências cruzadas; export-bundle grava também a cópia da Unity e as novas tabelas; tests/world-data.test.js (254 testes).
- Engine voltou a ser Godot 4 (Web), por decisão do usuário: gdevelop/ movida para godot/ (`aethelgard-core.js`, `WEB.md`), `npm run build-godot`, tests/godot.test.js, novo godot/AethelgardCore.gd (autoload via JavaScriptBridge; AethelgardDB.gd intocado). Nada do Godot foi apagado.
- Camada multiplataforma (módulos puros, passo fixo, testados): device.js (celular/tablet/desktop, entradas, capacidade), input.js (comandos comuns, rebind sem conflito, joystick virtual), quality.js (perfis baixo/médio/alto, automático com histerese, manual), loop.js (passo fixo independente de FPS, pausa), character.js (aceleração, terreno, colisão, pulo), animation.js (máquina de estados), camera.js (modos, colisão, tremor com screen_shake, reduzir movimento), environment.js (dia/noite, clima determinístico, vento compartilhado, dica diegética).
- Enciclopédia (src/encyclopedia.js, 161 entradas do banco, descoberta, busca sem acento) e persistência (src/storage.js: adaptador, cópia de segurança, recuperação, exportar/importar). `save` ganhou `discovered` e limites de sobrevivência. Web: aba Enciclopédia e Salvar/Carregar/Exportar/Importar (localStorage). Godot core inclui tudo. Revisão de código (5 achados corrigidos). 241 testes.
- Reações com vfx e propagação em área: `vfx` ({color, particle, label, screen_shake}) em todas as 14 reações e `color`/`aura_name` em todos os 20 elementos (validador exige). `propagateReaction` em combat.js/combat.lua: vizinhos com `pos` dentro de `radius_m` recebem 50% do dano do golpe, o efeito da reação, aura de Fogo (Tempestade de Chamas, raio 5 m) e, no Colapso Estelar, puxão de até 2 m; Ressonância Estilhaçante agora reduz 25% da defesa de verdade (`armorShredMultiplier`). `area_shock` respeita o raio quando há posição. Retorno de castSpell/physicalAttack ganha `propagated`. tests/reactions.test.js; Lua 924 cenários; web mostra a reação na cor do vfx e treme conforme `screen_shake`.
- Categorias de magia: `categories` (11) e `category` em todas as 31 magias em data/spells.json; validador exige categoria existente; bundle e Godot expõem `spell_categories`. Web: filtro por categoria (grimório) e, no celular, painel do inimigo antes das ações, alvos de toque de 44 px. tests/categories.test.js (172 testes).
- godot/aethelgard-core.js agora inclui progressão, sobrevivência, inventário, economia, reputação, missões e salvamento (todas as tabelas do banco). Teste de ida e volta de save dentro do arquivo isolado.
- Escolas novas definidas pelo usuário: matriz (linhas só como atacante) para as 7 escolas e 6 reações (REACT_009 a 014; total 14). Executados: Estase Absoluta (congela), Alinhamento Cósmico (purifica), Pesadelo Profundo (cega) e Dreno Dimensional (silêncio registrado + queima 15% da mana quando o alvo tem mana); Ressonância (redução de armadura 25%) e Colapso (puxão) ficam registrados como estado/efeito, ainda sem aplicar no cálculo. Lua em paridade (896 cenários).
- src/save.js + tests/save.test.js: salvamento com `schema_version`, validação, padrões para campos ausentes, descarte de itens/missões inexistentes e reajuste de tempos das invocações/recargas.
- Alvo de engine mudou de Defold para Godot (decisão do usuário): `npm run build-godot` gera godot/aethelgard-core.js; tests/godot.test.js. Ports Lua de quests, reputation e save NÃO serão feitos; defold/ fica como reserva.
- Escolas novas: 7 elementos (Sonora, Temporal, Gravitacional, Cristalina, Sonhos, Vazio, Astral) em data/elements.json, NEUTROS (sem matriz nem reações) e 7 magias (SPELL_025 a SPELL_031, uma por escola, só dano/dano contínuo/área executados; atordoar, lentidão e puxar são descritivos). Cores novas no web. Testes: 158; Lua: 872 cenários.
- Posição e invocação: src/position.js (posição 2D, atrás do alvo 1,5 m, piscar até 10 m), src/summons.js (sombras com tempo de vida, ataque a cada 2 s, dono ou sombra como alvo do monstro), furtividade em statuses.js (quebra ao causar dano). `castSpell` executa teletransporte (SPELL_011/021), furtividade, invocação (SPELL_010/022) e dano em área (`radius` 4 m nos `damage_aoe`, só inimigos com `pos`). Web: sombras como chips, monstro ignora herói furtivo. tests/position.test.js e tests/summons.test.js; port Lua.
- data/spells.json: 12 magias novas (SPELL_013 a SPELL_024). combat.js e combat.lua: `lifesteal`, `bonus_vs_aura`, `bonus_vs_tags`. tests/spells.test.js; gen-golden com cenários lifesteal/wetbonus/tags (763 no total).
- data/items.json e relics.json: `damage_type` em todas as armas, `damage_types` e 7 classes novas em `weapon_classes`, 10 armas/cajados novos. combat.js/equipment.js (e Lua): resistência e fraqueza por tipo de dano, `special.damage_bonus_vs`. dataLoader exige slot, stats e `damage_type` nas armas. tests/weapons.test.js.
- src/reputation.js e src/quests.js (módulo 3) + testes. Valores aprovados: atributo inicial 5; `ITEM_AGUA_PURIFICADA` restaura 45% de sede (crafting.useItem e crafting.lua tratam `thirst_restore_percent` em `hydration`).
- src/progression.js e src/survival.js (módulo 2) + tests/progression.test.js e tests/survival.test.js. Resultado de `tickSurvival` independe do tamanho do passo (integra em passos de 1 s).
- defold/aethelgard/inventory.lua e economy.lua; bundle ganhou `meta.services`; gen-golden e run.lua com cenários `eco` (345 no total).
- src/inventory.js e src/economy.js: inventário com slots, pilhas e peso (tudo ou nada), relíquias únicas; economia em cobre, compra/venda com NPC e taxa de leilão 5%/2%. tests/inventory.test.js e tests/economy.test.js.
- web/: UI redesenhada (cinzas e brasas), tests/web.test.js, skill `.claude/skills/aethelgard-dev`, `docs/FILA.md`.

## 2026-12-17
- data/: Lote 1 alinhado ao Compêndio Mestre v1.0 (13 elementos, 8 reações, itens e 5 relíquias oficiais).
- data/: Lote 2 adicionado (`spells.json`: 7 graus + 12 escolas; `monsters.json`: 10 MOB + 4 BOSS). Materiais de drop adicionados a `items.json`.
- data/: Lote 3 (`recipes.json`, `factions.json`, `quests.json`); Lote 2 fechado (respawn, regiões, drops min/max, Colosso de Ysmara).
- data/: revisão final de consistência (BOSS_005 Vhaelor, DEITY_VHAELOR, reputação mínima dos benefícios, carne unificada, drops de Oni/Boitatá, descrições de poções, QUEST_019 -12% mana).
- src/dataLoader.js, scripts/validate-data.js, tests/ e package.json: carregador (Map por ID) e validador de IDs/referências cruzadas (`npm run validate-data`, `npm test`). CLAUDE.md renomeado para Aethelgard.
- src/combat.js: protótipo de combate (multiplicador elemental, graus de maestria, custo/recarga, reações em janela de 5s) + tests/combat.test.js. Constantes de dano e reação marcadas como provisórias.
- elements.json v1.2: valores definitivos das 8 reações, janela de 5s e parâmetros de combate (crítico 10%/1.5x, defesa x0.5). combat.js: fórmula oficial, crítico com rng injetável, ataque físico e zonas fracas do Colosso de Ysmara.
- src/statuses.js: efeitos de status das 8 reações (congelar/estilhaço, lentidão, cegueira, regeneração, purificação, corrupção, choque em área, empurrão) integrados ao combat.js; tests/statuses.test.js.
- data: `tags` em 4 monstros (undead/demon/spirit) e `base_power` nas 12 magias; Purificação Divina +25% vs undead/demon (`bonus_vs_tags`); combat.js soma base_power ao magic; validador checa base_power e tags.
- combat.js: cura (Pulso de Aurora) em conjurador e aliados, limitada ao HP máximo, com remoção de maldições.
- src/equipment.js: equipamentos e relíquias no combate (requisitos, ATQ/DEF/resistências, redução de mana, bônus de dano, maldições: dreno de Vitalidade, bloqueio de magia ao morrer, penalidades de ambiente/hidratação, velocidade/stamina, bloqueio de bênçãos). Integrado a combat.js; tests/equipment.test.js.
- Reaplicado o PR #9 (revertido em #10): cura, equipamentos e relíquias.
- Pendências resolvidas: tag `dimensional` (Lâmina +25%), alcance por classe de arma (Arco +40%), sangramento da Katana, reforja do Dorn (`src/crafting.js`: inventário, receitas, taxa, reputação, consumíveis), preços de materiais por raridade, elementos neutros por design.
- Testes: tests/pendencies.test.js e tests/integration.test.js (varredura de todas as magias x monstros, reações, relíquias, equipamentos, receitas, consumíveis); CI em .github/workflows/ci.yml (validate-data + npm test).
- Importação na engine: escolhida Godot 4. `npm run export-bundle` gera dist/aethelgard-db.json (indexado por ID); godot/AethelgardDB.gd (autoload) e docs/GODOT.md. Exportador testado; GDScript não executado no Godot.

## Defold
- Port Lua do motor (`defold/aethelgard/`), projeto Defold, bundle em `defold/custom/`.
- `scripts/gen-golden.js` + `defold/tests/run.lua`: equivalência JS ↔ Lua; `tests/defold.test.js`; CI instala luajit.
- `canEquip` reporta o 1º atributo faltante em ordem alfabética (determinístico).

## Web
- `scripts/build-web.js`, `web/`: HTML único com banco + src/ + interface.

## Port GDScript
- `godot/engine/` (12 módulos) com paridade vs golden JS em Godot 3.5.2 (1114 cenários); `scripts/test-gdscript.sh`. Godot 4 não testado; faltam save/quests/reputation/storage/encyclopedia.

## Nível máximo 10000 e XP de monstro reduzido
- `MAX_LEVEL` 100 → 10000 (JS, Lua, GDScript, C#, save); 4 faixas novas acima de 100 (nomes provisórios: Ascendente, Celestial, Primordial, Arquimago). XP por nível segue 100 x nível (aprovado).
- `monsterXp(nível, raridade, nível do herói)`: nível do monstro x multiplicador de raridade (comum 1 … chefe_final 25, provisório); -10% por nível do herói acima de nível+5 (mín. 5%), +10% por nível do monstro acima (máx. 150%). Equivale a ~100 monstros comuns do mesmo nível por nível. Paridade golden: JS/Lua/GDScript/C#.

## Mira, materiais, água, superfícies e vento (lógica pura)
- `src/targeting.js` (TargetingManager: alcance, FOV, linha de visão, prioridade, troca por ângulo, perda com tempo, interceptação de projétil), `src/materials.js` (materiais + EnvironmentalReactionManager: fogo/água/gelo/terra/vento/relâmpago/natureza, propagação, queda de dependentes, drops de `data/items.json`), `src/water.js` (volumes, estados de nado, fôlego, congelamento de lago), `src/surfaces.js` (8 superfícies), `src/wind.js` (WindManager determinístico + amostradores).
- Valores numéricos provisórios ficam em constantes no topo de cada módulo; testes em `tests/{targeting,materials,water,surfaces,wind}.test.js`.
