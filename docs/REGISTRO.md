# Registro do projeto

Gerado por `scripts/gerar-registro.py`. Não editar à mão.

## Padrão de altura

- Monstros: **85 px na tela** (`MON_H`); chefe: **100 px na tela** (`BOSS_H`, `web2d/aetherion_soulknight.html`).

## Imagens

- Monstros e chefe (36 tipos, com HP e dano): `docs/registro/monstros.png`
- Pisos dos biomas de masmorra (6): `docs/registro/biomas_piso.png`
- Para regenerar as imagens: `node scripts/registro/fichas.js TMP && node scripts/registro/biomas.js TMP && python3 scripts/registro/rotular.py TMP`

## Biomas de masmorra (`BIOMES`)

| Bioma | Subtítulo | Monstros específicos (`mons`) |
|---|---|---|
| ENCOSTA DAS CINZAS | A TERRA AINDA QUEIMA | besouro_fogo,slime_fogo,tartaruga_fogo,golem_fogo,golem,cultista |
| VALE DOURADO | TRIGO MORTO E ECOS | goblin,lobo,lobo_floresta,javali,urso,cervo,cogu_esporo,treant |
| FERROPROFUNDO | O METAL RESPIRA | morcego,aranha_cristal,besouro_minerio,golem,garg,esqueleto,rata,orc |
| PANTANO DAS VOZES | SUSSURROS NA NEVOA | ra_toxica,esqueleto_pantano,gosma,cogu_esporo,rata,morcego |
| AURORA PARTIDA | O CEU RACHOU AO MEIO | boneco_gelo,caranguejo_gelo,elemental_gelo,esqueleto_gelo,golem_gelo,lobo_gelo,slime_gelo,yeti_gelo |
| CORACAO DE NYXALIA | A TRAMA SE ROMPE AQUI | besta,diabrete,cultista,gosma,garg,orc,esqueleto |

## Reinos (biomas jogáveis, `REALMS`)

| Bioma do reino | Monstros específicos (`mons`) |
|---|---|
| MONTANHAS GELADAS | boneco_gelo,caranguejo_gelo,elemental_gelo,esqueleto_gelo,golem_gelo,lobo_gelo,slime_gelo,yeti_gelo |
| SELVA PROFUNDA | lobo_floresta,cogu_esporo,javali,cervo,treant,goblin,urso,besta |
| DESERTO DE MALAKOR | esqueleto,cultista,orc,garg,golem_fogo,tartaruga_fogo,besouro_fogo |
| MASMORRA ABISSAL | golem,esqueleto,cultista,diabrete,morcego,aranha_cristal,besouro_minerio,garg,gosma |

Mundo aberto: cada monstro nasce só no próprio bioma (`MB_BIO`), nos pontos de cada chunk (`genChunks`); o cervo fica na floresta. Ver `docs/ROADMAP_VISUAL.md`, etapa 43.

| besouro_fogo | Besouro de Brasa | 30 | 52 | 7 | 1 | 85 px na tela |
| slime_fogo | Slime de Magma | 24 | 40 | 6 | 1 | 85 px na tela |
| tartaruga_fogo | Tartaruga de Cinza | 64 | 22 | 9 | 1 | 85 px na tela |
| golem_fogo | Golem de Brasa | 90 | 18 | 10 | 1 | 85 px na tela |
| boneco_gelo | Boneco de Neve Maldito | 26 | 30 | 6 | 1 | 85 px na tela |
| caranguejo_gelo | Caranguejo de Gelo | 34 | 40 | 7 | 1 | 85 px na tela |
| elemental_gelo | Elemental de Gelo | 30 | 36 | 6 | 1 | 85 px na tela |
| esqueleto_gelo | Esqueleto Congelado | 30 | 34 | 6 | 1 | 85 px na tela |
| golem_gelo | Golem de Gelo | 85 | 16 | 10 | 1 | 85 px na tela |
| lobo_gelo | Lobo da Aurora | 30 | 66 | 6 | 1 | 85 px na tela |
| slime_gelo | Slime Glacial | 24 | 36 | 6 | 1 | 85 px na tela |
| yeti_gelo | Yeti | 80 | 24 | 9 | 1 | 85 px na tela |
| rata | Rato de Esgoto | 16 | 60 | 5 | 1 | 85 px na tela |
| cultista | Cultista de Cinzas | 26 | 34 | 6 | 1 | 85 px na tela |
| golem | Golem de Fogo | 78 | 20 | 10 | 1 | 85 px na tela |
| esqueleto | Esqueleto | 24 | 28 | 6 | 1 | 85 px na tela |
| goblin | Goblin | 14 | 70 | 5 | 1 | 85 px na tela |
| orc | Orc Furioso | 70 | 30 | 9 | 1 | 85 px na tela |
| garg | Gargula | 60 | 34 | 9 | 1 | 85 px na tela |
| morcego | Morcego da Caverna | 18 | 58 | 5 | 1 | 85 px na tela |
| gosma | Gosma Arcana | 26 | 24 | 6 | 1 | 85 px na tela |
| diabrete | Diabrete de Sombra | 18 | 44 | 5 | 1 | 85 px na tela |
| treant | Espirito de Arvore | 90 | 18 | 10 | 1 | 85 px na tela |
| javali | Javali | 40 | 46 | 7 | 1 | 85 px na tela |
| lobo | Lobo | 22 | 72 | 6 | 1 | 85 px na tela |
| urso | Urso | 100 | 24 | 10 | 1 | 85 px na tela |
| cervo | Cervo | 20 | 66 | 7 | 0 | 85 px na tela |
| besta | Besta das Sombras | 45 | 56 | 8 | 1 | 85 px na tela |
| lobo_floresta | Lobo da Floresta | 22 | 72 | 6 | 1 | 85 px na tela |
| cogu_esporo | Cogumelo Esporo | 20 | 18 | 5 | 1 | 85 px na tela |
| ra_toxica | Rã Tóxica | 22 | 40 | 6 | 1 | 85 px na tela |
| sanguessuga | Sanguessuga do Lodo | 20 | 34 | 6 | 1 | 85 px na tela |
| aranha_cristal | Aranha de Cristal | 30 | 52 | 6 | 1 | 85 px na tela |
| besouro_minerio | Besouro de Minério | 34 | 30 | 7 | 1 | 85 px na tela |
| esqueleto_pantano | Esqueleto do Pântano | 24 | 28 | 6 | 1 | 85 px na tela |
| boss | Ashen Weaver | 700 | 16 | 15 | 1 | 80 px na tela |

## Magias (`SPELLS`)

Prints individuais: `docs/registro/prints/magias/`. Mosaico: `docs/registro/magias.png`.

| Ordem | Chave | Nome | Elemento | Custo (energia) | Recarga (s) | Descrição |
|---|---|---|---|---|---|---|
| 0 | lanca | Lanca Solar | FOGO | 10 | 3 | LANCA PERFURANTE QUE EXPLODE |
| 1 | mare | Mare Cortante | AGUA | 12 | 4 | ONDA QUE EMPURRA E MOLHA (F) |
| 2 | geada | Prisao de Geada | GELO | 14 | 7 | CONGELA INIMIGOS EM AREA |
| 3 | rel | Relampago em Cadeia | RAIO | 18 | 6 | RAIO QUE SALTA ENTRE ALVOS (R) |
| 4 | obsid | Muralha de Obsidiana | TERRA | 12 | 9 | MURO QUE BLOQUEIA TIROS |
| 5 | vacuo | Corte de Vacuo | AR | 8 | 2.5 | LAMINA DE AR QUE ATRAVESSA |
| 6 | raizes | Raizes Prisioneiras | NATUREZA | 13 | 8 | PRENDE E FERE INIMIGOS |
| 7 | aurora | Pulso de Aurora | LUZ | 16 | 9 | PULSO DE LUZ: CURA E REPELE |
| 8 | vortice | Vortice do Crepusculo | TREVAS | 22 | 10 | PUXA INIMIGOS PARA O CENTRO |
| 9 | sombra | Convocar Sombra | ESPIRITO | 28 | 14 | ALIADO SOMBRIO LUTA POR VOCE |
| 10 | fenda | Fenda Dimensional | ARCANO | 36 | 12 | TELEPORTE COM ONDA ARCANA |
| 11 | pacto | Pacto Carmesim | SANGUE | 0 | 16 | SACRIFICA 1 VIDA: DANO X1.6 (8S) |

## Armas (`W2` e `WD_`)

Armas listadas no código: 21 (origem `W2` ou `base`, esta última de `WD_`). Capturas em uso: `docs/registro/prints/armas/` e mosaico `docs/registro/armas.png`.

| Chave | Nome | Categoria | Tipo | Dano | Alcance | Recarga (s) | Elemento | Raridade | Preço | Descrição | Origem |
|---|---|---|---|---|---|---|---|---|---|---|---|
| adaga | Adaga Silente | adaga | melee | 7 | 22 | .22 | phys | 0 | 80 | GOLPES RAPIDOS | W2 |
| lanca | Lanca de Guarda | lanca | melee | 16 | 50 | .5 | phys | 1 | 130 | ESTOCADA LONGA | W2 |
| machado | Machado de Batalha | machado | melee | 27 | 30 | .8 | phys | 2 | 200 | ARCO AMPLO + ONDA | W2 |
| arco | Arco Curto | arco | arrow | 11 | - | .42 | phys | 1 | 140 | FLECHA PERFURANTE | W2 |
| raio | Cajado Tempestade | cajado | chain | 9 | - | .7 | elec | 2 | 220 | RAIO EM CADEIA | W2 |
| veneno | Cajado Peconhento | cajado | venom | 6 | - | .6 | poison | 1 | 170 | NUVEM DE VENENO | W2 |
| arcano | Cajado Arcano | magica | orb | 14 | - | .8 | arcane | 2 | 240 | ORBE QUE EXPLODE | W2 |
| arcabuz | Arcabuz Rubro | fogo | bullet | 22 | - | .6 | phys | 2 | 260 | TIRO POTENTE | W2 |
| arco_glacial | Arco Glacial | arco | arrow | 16 | - | .4 | ice | 3 | - | FLECHA GELADA DO REINO DE GELO | W2 |
| lanca_cipo | Lanca de Cipo | lanca | melee | 20 | 52 | .45 | poison | 3 | - | ESTOCADA PEÇONHENTA | W2 |
| machado_areia | Machado de Malakor | machado | melee | 32 | 32 | .75 | phys | 3 | - | ONDA DE AREIA | W2 |
| cajado_sombrio | Cajado Sombrio | cajado | dark | 13 | - | .55 | dark | 3 | - | ABSORVE ENERGIA | W2 |
| tocha_solar | Tocha Solar | especial | melee | 16 | 34 | .3 | fire | 4 | - | EVOLUCAO DA TOCHA | W2 |
| espada_aurora | Lamina da Aurora | especial | melee | 30 | 42 | .42 | fire | 4 | - | EVOLUCAO DA ESPADA | W2 |
| coracao | Coracao de Nyxalia | especial | orb | 20 | - | .5 | arcane | 5 | - | ARMA UNICA DA TRAMA | W2 |
| tocha | Tocha Elemental | - | melee | 10 | 26 | .34 | fire | - | 0 | CORPO A CORPO + BRASA | base |
| fogo | Espada de Fogo | - | melee | 11 | 34 | .3 | fire | - | 0 | ATAQUE CORPO A CORPO | base |
| vento | Orbe de Vento | - | tornado | 4 | - | .85 | wind | - | 100 | TORNADO QUE EMPURRA | base |
| espada | Espada Longa Runica | - | melee | 19 | 36 | .5 | fire | - | 150 | ARCO DE CORTE FLAMEJANTE | base |
| gelo | Cajado de Gelo | - | shards | 8 | - | .55 | ice | - | 120 | CRISTAIS CONGELANTES | base |
| livro | Livro de Magia | - | book | 4 | - | .55 | elec | - | 140 | LEQUE DE PROJETEIS ARCANOS | base |

## Chefes por reino (`BOSSN`, `BELEM`)

Sprites (frame 0, sheet original 48×52; no jogo o chefe tem 100 px de altura na tela): `docs/registro/prints/chefes/`.

| Reino | Chefe | Elemento | Sprite |
|---|---|---|---|
| gelo | RAINHA DO GELO RACHADO | ice | `docs/registro/prints/chefes/chefe_gelo.png` |
| selva | MATRIARCA DAS RAIZES | poison | `docs/registro/prints/chefes/chefe_selva.png` |
| deserto | COLOSSO DE MALAKOR | fire | `docs/registro/prints/chefes/chefe_deserto.png` |
| masmorra | DEVORADOR DE GEODAS | dark | `docs/registro/prints/chefes/chefe_masmorra.png` |
| trama | ASHEN WEAVER | fire | `docs/registro/prints/chefes/chefe_trama.png` |

## Prints

- Menu inicial: `docs/registro/prints/menu_inicial.png`
- Tela de morte: `docs/registro/prints/tela_morte.png`


Total de entradas em `ED`: 36. Dano de todos os monstros em `ED`: `dmg` (1, exceto cervo com 0).

## Histórico git (desde o primeiro commit)

- Commits: 170
- Arquivos: adicionados 231, modificados 1, removidos 0

### Últimos 30 commits

- `fe68a69 2026-12-23 Expansão Etapa 8: save em IndexedDB com migração do localStorage, checklist dos 17 itens e pacote de publicação`
- `b4469bb 2026-12-23 Expansão Etapa 7: animais em curral (galinha, vaca, ovelha), alimentação, produção, reprodução e teste`
- `005cfe6 2026-12-23 Expansão Etapa 6: fazenda (enxada, regador, foice, plantio, crescimento, colheita) e cercas com detecção de curral`
- `f48116a 2026-12-23 Expansão Etapa 5: picareta (mineração no mundo aberto), frutas e teste`
- `3a5b0b3 2026-12-23 Expansão Etapa 4: mundo aberto 15x (440x270), área original intacta, testes de regressão e alcance`
- `9f17cec 2026-12-23 Expansão Etapa 3: instâncias encadeadas (mina profunda) com pilha de retorno e teste`
- `7b1c7cf 2026-12-23 Expansão Etapa 1-2: mão exclusiva da ferramenta (arma guardada ao trocar ou atacar), lista de artes e docs`
- `2947fa4 2026-12-22 Registro: regenera REGISTRO.md com os commits de revisão do chefe, DANOS e cuspe`
- `17bcf94 2026-12-22 Registro: cdmg das investidas conferido no jogo e regra de atordoado no DANOS.md`
- `0f04cff 2026-12-22 Registro: cuspe da Rã Tóxica revisado no jogo (alcance 130 px, telegrafia 0,45 s, recarga 2,2–3 s)`
- `9ef64a6 2026-12-22 Registro: DANOS.md revisado no jogo (raízes do treant, alcance e recarga das IAs próprias) e teste de comportamento`
- `30cfeb2 2026-12-22 Registro: raio real do pouso do salto (33 px com o jogador) e teste de medição de raios`
- `13b33c8 2026-12-22 Registro: revisão do chefe no jogo (cadências efetivas por fase, voo do salto) e teste de comportamento`
- `9582e0b 2026-12-22 Registro: fases e ataques do Ashen Weaver lidos do código (chefe.js)`
- `a04a1b7 2026-12-22 Registro: ataques e fases do chefe Ashen Weaver`
- `fad1b94 2026-12-22 Registro: padrões de dano por ataque dos monstros (lidos do código)`
- `cb1ba70 2026-12-22 Registro: inclui as 6 armas base de WD_ na tabela de armas`
- `8bc81da 2026-12-22 Registro: capturas das armas em uso (golpe) e mosaico`
- `dc45ec4 2026-12-22 Registro: atualiza pendências e liga a seção de tamanhos`
- `5e0b8b8 2026-12-22 Registro: tamanhos reais de jogador, NPCs e monstros (medidos no jogo)`
- `40964b2 2026-12-22 Registro: magias, armas, chefes por reino e prints (menu, morte, magias, chefes), com scripts de captura`
- `3165173 2026-12-22 Chefes de reino: elemento do Deserto vira fogo e paleta de brasa (BOSSC), demais batem com o tema`
- `0786bb8 2026-12-22 Reinos: listas de monstros por bioma para gelo, selva, deserto e masmorra; registro com tabela de reinos`
- `7e682b0 2026-12-22 Spawns por bioma: cada bioma da Jornada sorteia so da sua lista; mundo aberto com zona conferida por hubZone; registro regenerado`
- `49623f3 2026-12-22 Docs: sheets de magia, golem de gelo e Lote C no ASSETS, ROADMAP e REGISTRO`
- `631b515 2026-12-22 Relampago e pulso de aurora: folhas de 8 quadros (73.png, 74.png) com fallback procedural`
- `74c2918 2026-12-22 Prisao de geada: folha de 8 quadros (72.png) com desenho procedural como reserva`
- `24e2db8 2026-12-22 Vortice arcano: folha de 8 quadros (70.png) no lugar do desenho procedural`
- `ff80e94 2026-12-22 Golem de gelo: sprite de 8 quadros (24 px, padrao de altura unica)`
- `9449f21 2026-12-22 Monstros novos: IA reaproveitada (14 tipos de fogo, gelo, caverna e pantano)`

## Chefe Ashen Weaver (trama)

Fases e ataques do chefe: `docs/registro/CHEFE.md` (gerado por `scripts/registro/chefe.js`, lido do código).

## Pendências do registro
- Imagens individuais de cada monstro e bioma: incluídas em folha única; chefe e biomas de zona do mundo aberto sem imagem própria.
- Padrões de dano por ataque dos monstros: `docs/registro/DANOS.md` (gerado por `scripts/registro/danos.js`). Chefe fora dessa tabela.

- Expansão (Etapa 2): mão exclusiva da ferramenta, testada com `scripts/registro/etapa2_teste.js`.
- Expansão (Etapa 3): instâncias encadeadas (mina → mina profunda) com pilha de retorno, testada com `scripts/registro/etapa3_teste.js`.
- Expansão (Etapa 4): mundo aberto 15x (440x270), área original intacta, testada com `scripts/registro/etapa4_teste.js`.
- Expansão (Etapa 5): picareta (tecla Y) e frutas no mundo aberto, testadas com `scripts/registro/etapa5_teste.js`.
- Expansão (Etapa 6): fazenda (U/O/H, E) e cercas (B), testadas com `scripts/registro/etapa6_teste.js`.
- Expansão (Etapa 7): animais em curral (galinha, vaca, ovelha), testados com `scripts/registro/etapa7_teste.js`.
- Expansão (Etapa 8): checklist dos 17 itens em `scripts/registro/etapa8_checklist.sh`; save em IndexedDB com migração do localStorage (`etapa8_teste.js`).
## Tamanhos

Tamanhos reais de jogador, NPCs e monstros: `docs/registro/TAMANHOS.md` (gerado por `scripts/registro/tamanhos.js`).

- Monstros por bioma: 60 criaturas da arte do autor, chefes com a mesma arte e painel do menu 10% menor, testados com `scripts/registro/etapa41_monstros_biomas_teste.js`.
- Zoom do mundo em 0,70 (`ZOOM`), HUD intacto, testado com `scripts/registro/etapa42_zoom_teste.js`.
- Arte nova dos 6 jogáveis e dos NPCs da Vila e da Safe Zone, testada com `scripts/registro/etapa45_personagens_teste.js`.
- Arte das profissões nos 15 moradores das três vilas e nos 3 professores; arma de monstro comum cai com 10% de chance (era 25%). Testes: etapas 44 e 45.
- Casas das três vilas (uma por morador), construções da Vila de Aetherion e prédios das escolas, testados com `scripts/registro/etapa46_casas_vilas_teste.js`.
- Dano, câmera, recuo e vida baixa, testados em `scripts/registro/etapa47_dano_camera_teste.js`.
- 36 poderes de classe, barra de poderes e avisos no solo, testados com `scripts/registro/etapa48_poderes_teste.js`.
- Arte dos 36 poderes (ícones, efeitos e animações feitos com os desenhos do autor), avisos por tipo, dica e prévia na barra, testados com `scripts/registro/etapa49_arte_poderes_teste.js`. Fichas em `docs/PODERES.md`.
- Etapa 47: a contagem de partículas do golpe deixou de incluir o vento do cenário, que a fazia falhar ao acaso.
