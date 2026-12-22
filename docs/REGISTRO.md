# Registro do projeto

Gerado por `scripts/gerar-registro.py`. Não editar à mão.

## Padrão de altura

- Todos os monstros e o chefe: **24 px** (`MON_H`, `web2d/aetherion_soulknight.html`).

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

Zonas do mundo aberto (`NEW_W`, conferidas por `hubZone`): zona 1 = Vila/Floresta (lobo_floresta, cogu_esporo, goblin, cervo); zona 2 = Montanha (aranha_cristal, besouro_minerio, garg, lobo); zona 3 = Pântano (ra_toxica, sanguessuga só em água rasa, esqueleto_pantano, diabrete); zona 4 = Longe da vila (treant, besta, urso, javali).

| besouro_fogo | Besouro de Brasa | 30 | 52 | 7 | 1 | 24 px |
| slime_fogo | Slime de Magma | 24 | 40 | 6 | 1 | 24 px |
| tartaruga_fogo | Tartaruga de Cinza | 64 | 22 | 9 | 1 | 24 px |
| golem_fogo | Golem de Brasa | 90 | 18 | 10 | 1 | 24 px |
| boneco_gelo | Boneco de Neve Maldito | 26 | 30 | 6 | 1 | 24 px |
| caranguejo_gelo | Caranguejo de Gelo | 34 | 40 | 7 | 1 | 24 px |
| elemental_gelo | Elemental de Gelo | 30 | 36 | 6 | 1 | 24 px |
| esqueleto_gelo | Esqueleto Congelado | 30 | 34 | 6 | 1 | 24 px |
| golem_gelo | Golem de Gelo | 85 | 16 | 10 | 1 | 24 px |
| lobo_gelo | Lobo da Aurora | 30 | 66 | 6 | 1 | 24 px |
| slime_gelo | Slime Glacial | 24 | 36 | 6 | 1 | 24 px |
| yeti_gelo | Yeti | 80 | 24 | 9 | 1 | 24 px |
| rata | Rato de Esgoto | 16 | 60 | 5 | 1 | 24 px |
| cultista | Cultista de Cinzas | 26 | 34 | 6 | 1 | 24 px |
| golem | Golem de Fogo | 78 | 20 | 10 | 1 | 24 px |
| esqueleto | Esqueleto | 24 | 28 | 6 | 1 | 24 px |
| goblin | Goblin | 14 | 70 | 5 | 1 | 24 px |
| orc | Orc Furioso | 70 | 30 | 9 | 1 | 24 px |
| garg | Gargula | 60 | 34 | 9 | 1 | 24 px |
| morcego | Morcego da Caverna | 18 | 58 | 5 | 1 | 24 px |
| gosma | Gosma Arcana | 26 | 24 | 6 | 1 | 24 px |
| diabrete | Diabrete de Sombra | 18 | 44 | 5 | 1 | 24 px |
| treant | Espirito de Arvore | 90 | 18 | 10 | 1 | 24 px |
| javali | Javali | 40 | 46 | 7 | 1 | 24 px |
| lobo | Lobo | 22 | 72 | 6 | 1 | 24 px |
| urso | Urso | 100 | 24 | 10 | 1 | 24 px |
| cervo | Cervo | 20 | 66 | 7 | 0 | 24 px |
| besta | Besta das Sombras | 45 | 56 | 8 | 1 | 24 px |
| lobo_floresta | Lobo da Floresta | 22 | 72 | 6 | 1 | 24 px |
| cogu_esporo | Cogumelo Esporo | 20 | 18 | 5 | 1 | 24 px |
| ra_toxica | Rã Tóxica | 22 | 40 | 6 | 1 | 24 px |
| sanguessuga | Sanguessuga do Lodo | 20 | 34 | 6 | 1 | 24 px |
| aranha_cristal | Aranha de Cristal | 30 | 52 | 6 | 1 | 24 px |
| besouro_minerio | Besouro de Minério | 34 | 30 | 7 | 1 | 24 px |
| esqueleto_pantano | Esqueleto do Pântano | 24 | 28 | 6 | 1 | 24 px |
| boss | Ashen Weaver | 700 | 16 | 15 | 1 | 24 px |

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
| fogo | Cajado de Fogo | - | proj | 11 | - | .3 | fire | - | 0 | PROJETIL IGNEO | base |
| vento | Orbe de Vento | - | tornado | 4 | - | .85 | wind | - | 100 | TORNADO QUE EMPURRA | base |
| espada | Espada Longa Runica | - | melee | 19 | 36 | .5 | fire | - | 150 | ARCO DE CORTE FLAMEJANTE | base |
| gelo | Cajado de Gelo | - | shards | 8 | - | .55 | ice | - | 120 | CRISTAIS CONGELANTES | base |
| livro | Livro de Magia | - | book | 4 | - | .55 | elec | - | 140 | LEQUE DE PROJETEIS ARCANOS | base |

## Chefes por reino (`BOSSN`, `BELEM`)

Sprites (frame 0, sheet original 48×52; no jogo o chefe tem altura de 24 px): `docs/registro/prints/chefes/`.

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

- Commits: 155
- Arquivos: adicionados 214, modificados 1, removidos 0

### Últimos 30 commits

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
- `06289ca 2026-12-22 Rã Tóxica: cooldown do cuspe usa spCd (nao bloqueia dano)`
- `e32a5d1 2026-12-22 Registro: imagens de monstros (36) e pisos de bioma, tabela de biomas`
- `a29f139 2026-12-22 Docs: registro gerado por script (monstros, altura, historico git)`
- `419b941 2026-12-22 Desempenho: sway agrupa linhas com mesmo deslocamento (pixel identico)`
- `267c1c5 2026-12-22 Docs: medicao de desempenho emulada no celular (item 8)`
- `9661bf4 2026-12-22 Baus de loot: sheet dedicada de 4 estados (18x16) com abertura animada`
- `462cbc1 2026-12-22 Hub: fogueira usa a sheet animada (4 quadros)`
- `e6711c2 2026-12-22 Monstros: quadro de morte (7) no efeito de desaparecimento, na altura unica`
- `4e3c6e6 2026-12-22 Chefe entra na altura unica de 24 px dos monstros`
- `38ea2f1 2026-12-22 Monstros com altura unica de 24 px (chefe mantem escala)`
- `3ce65d7 2026-12-22 Docs: padrao de tamanho dos sprites por classe (1:1, sem escala fracionaria)`
- `30f1d2b 2026-12-22 Docs: item 8 do roadmap (desempenho medido) marcado como parcial`
- `549e371 2026-12-22 Docs: item 7 do roadmap (ambiente vivo) auditado, parcial: animais visuais pendentes`
- `ede21e4 2026-12-22 Docs: item 6 do roadmap (efeitos de combate) verificado e marcado como feito`
- `2683308 2026-12-22 Criaturas: sanguessuga restrita a agua rasa (borda de agua)`

## Chefe Ashen Weaver (trama, sala de chefe da Jornada)

Código: `updBoss`, `BPAT`, `bossShot`, `bossWave`, `hz fire` e `boom` em `updFx`. Chefe com 700 PV. Contato: dano 1 (chefe não causa dano de contato durante a introdução).

### Fases

| Fase | Limite de PV | Padrões possíveis | Velocidade | Ao entrar |
|---|---|---|---|---|
| 1 | acima de 50% | correntes, ondas, chamas, rajada | ×1,00 | - |
| 2 | 50% a 25% | + espiral e salto | ×1,28 | onda de 100 px/s, 2 cultistas |
| 3 (fúria) | abaixo de 25% | correntes, ondas, chamas, espiral, salto, rajada | ×1,56 | onda de 100 px/s com dano 2, 1 cultista |

### Ataques

| Padrão | Efeito | Dano | Quantidade por fase (1/2/3) | Cadência / duração |
|---|---|---|---|---|
| correntes (`chains`) | braços giram em volta do chefe, alcance até 160 px; na fase 2+ lançam lanças | 1 por contato com o braço; lança 1 | braços 3/4/5; lanças só na fase 2+ | lanças a cada 0,55 s; braços 4,2 s de duração |
| ondas (`waves`) | ondas de anel com uma abertura de passagem | 1 (fase 1-2); 2 (fúria) | 3/4/5 ondas | intervalo 0,95 s ÷ (1 + 0,15 × fase); velocidade 85/95/105 px/s; abertura de 1,15 rad (fase 1-2) ou 0,9 rad (fúria) |
| chamas (`flames`) | marca 3/5/7 pontos (o primeiro sobre o jogador); ao explodir, zona de fogo | explosão 2 em raio 24 px; fogo 1 a cada 0,7 s por 2,6 s, raio 18 px | 3/5/7 explosões | telegrafia de 0,9 s + 0,12 s por marca |
| espiral (`spiral`) | tiros em espiral girando | 1 por tiro | 2 tiros por disparo (fase 2), 3 (fúria) | disparo a cada 0,07 s; 3 s de duração |
| rajada (`burst`) | anel de tiros violetas | 1 por tiro | 14/16/18 tiros | disparo a cada 0,6 s; 1,9 s de duração |
| salto (`leap`) | pousa sobre a posição do jogador e cria onda | pouso 2 em raio 33 px; onda 1 (fase 2) ou 2 (fúria) | 1 pouso | telegrafia de 1,05 s; voo de 1,15 s; duração 1,3 s |

Observações: ataques nunca se repetem em sequência (o último padrão sai do sorteio). Invencibilidade de 0,9 s após cada dano recebido. A armadura absorve dano antes da vida.

## Pendências do registro
- Imagens individuais de cada monstro e bioma: incluídas em folha única; chefe e biomas de zona do mundo aberto sem imagem própria.
- Padrões de dano por ataque dos monstros: `docs/registro/DANOS.md` (gerado por `scripts/registro/danos.js`). Chefe fora dessa tabela.

## Tamanhos

Tamanhos reais de jogador, NPCs e monstros: `docs/registro/TAMANHOS.md` (gerado por `scripts/registro/tamanhos.js`).
