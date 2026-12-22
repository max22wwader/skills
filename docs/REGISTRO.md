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
| ENCOSTA DAS CINZAS | A TERRA AINDA QUEIMA | besouro_fogo,slime_fogo,tartaruga_fogo,golem_fogo |
| VALE DOURADO | TRIGO MORTO E ECOS | - |
| FERROPROFUNDO | O METAL RESPIRA | - |
| PANTANO DAS VOZES | SUSSURROS NA NEVOA | - |
| AURORA PARTIDA | O CEU RACHOU AO MEIO | boneco_gelo,caranguejo_gelo,elemental_gelo,esqueleto_gelo,golem_gelo,lobo_gelo,slime_gelo,yeti_gelo |
| CORACAO DE NYXALIA | A TRAMA SE ROMPE AQUI | - |

Zonas do mundo aberto (`NEW_W`): zona 1 = Vila/Floresta (lobo_floresta, cogu_esporo); zona 2 = Montanha (aranha_cristal, besouro_minerio); zona 3 = Pântano (ra_toxica, sanguessuga, esqueleto_pantano).

## Monstros e chefe (`ED`)

| Chave | Nome | HP | Velocidade | Raio | Dano | Altura |
|---|---|---|---|---|---|---|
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

Total de entradas em `ED`: 36. Dano de todos os monstros em `ED`: `dmg` (1, exceto cervo com 0).

## Histórico git (desde o primeiro commit)

- Commits: 138
- Arquivos: adicionados 160, modificados 1, removidos 0

### Últimos 30 commits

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
- `51f9685 2026-12-22 Criaturas: Esqueleto do Pantano (paleta musgo do esqueleto) no pantano`
- `1ab67c9 2026-12-22 Criaturas: ataques especiais (recuo do lobo, esporos, cuspe da ra)`
- `fdf7705 2026-12-22 Criaturas por bioma: lobo, cogumelo, rã, sanguessuga, aranha e besouro do sheet`
- `5d5a825 2026-12-22 Docs: item 4 do roadmap (biomas) marcado como feito`
- `c350a25 2026-12-22 Biomas: bordas de agua do sheet e agua turva no Pantano`
- `997c524 2026-12-22 Mundo aberto: cogumelo vermelho fora do canto do HUD`
- `d8f4f6a 2026-12-22 Biomas: arbusto, flores, cogumelos, cercas, barril e caixas do sheet`
- `a64574a 2026-12-22 Mundo aberto: barraca, bigorna e bau decorativos do sheet`
- `d1d73b6 2026-12-22 Mundo aberto: poco (com colisao) e placa do sheet`
- `0b6b632 2026-12-22 Biomas: fogueira e tocha animadas do sheet (DEC) na Mina`
- `c741fbf 2026-12-22 Biomas: toco e pedras menores do sheet como decoracao`
- `22f3fa2 2026-12-22 Biomas: arvores (carvalho, pinheiro) e pedra grande do sheet do autor`
- `16996f7 2026-12-22 Corrige escopo de ZT nos pisos de bioma (ReferenceError no hub)`
- `9eed0d8 2026-12-22 Biomas: pisos 16x16 do autor por zona (grama, terra, pedra, agua)`
- `5a6c219 2026-12-22 Monstros: morcego e gosma arcana com sheets de 8 estados`
- `fc6a58f 2026-12-22 Monstros: sheets de 8 estados para golem, goblin e esqueleto (monState)`
- `406d29b 2026-12-22 Livro de magia: remove sprite aberto 10x7 (sheet de 8 quadros e o unico disparo)`

## Pendências do registro

- Imagens individuais de cada monstro e bioma: incluídas em folha única; chefe e biomas de zona do mundo aberto sem imagem própria.
- Magias, menu inicial, tela de morte, prints e armas: não incluídos aqui; listar em etapa separada.
- Tamanhos de NPCs e personagens e padrões de dano por ataque: não incluídos aqui.
