# Auditoria dos assets: pasta "Pngs aetherion"

130 arquivos, todos abertos e vistos. Linhas de código citadas: `web2d/aetherion_soulknight.html` no commit `9b360fa` (mudam depois da troca do arsenal; procure pelo nome da função).

Numeração: linhas, colunas e quadros contam de 1; casas contam de 0 a 5 (esquerda para a direita, de cima para baixo), como nos scripts.

## Resumo

| Status | Arquivos |
|---|---:|
| Já utilizado | 46 |
| Integrado nesta missão | 32 |
| Duplicado | 1 |
| Obsoleto | 1 |
| Corrompido | 0 |
| Necessita de criação complementar | 2 |
| NÃO UTILIZADO | 48 |
| **Total** | **130** |

| Pasta | Já utilizado | Integrado nesta missão | Duplicado | Obsoleto | Necessita de criação complementar | NÃO UTILIZADO | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| Armas | 0 | 15 | 0 | 0 | 0 | 0 | 15 |
| Biomas | 22 | 11 | 0 | 0 | 1 | 11 | 45 |
| Npcs | 24 | 6 | 1 | 1 | 1 | 37 | 70 |

Como ler os status:
- **Já utilizado**: a arte é desenhada pelo jogo. Quando só parte da folha é usada, a coluna Destino diz o que sobra.
- **Integrado nesta missão**: `Armas`, chefes e armas de personagem, atribuídos por definição da missão. Esta auditoria não testou essa integração, que é feita em paralelo.
- **Necessita de criação complementar**: arte válida que só falta recortar do fundo opaco.

## Avisos

1. **Armas de Kael e do Caminhante parecem trocadas nas pastas.** `Kael Varnen arma` traz uma lâmina curta de cabo enfaixado; `Caminhante do vazio arma` traz uma espada longa rúnica. Na folha `Armas/1f6db551`, a espada obscura e a adaga curva do vazio são outros desenhos. Para "Kael = Espada Obscura" e "Caminhante = Adaga do Vazio", siga o desenho, não o nome da pasta.
2. **As folhas de Tecedor, Portador e Vigia mostram livro, espada e lança**, não cajados. Os cajados de fogo e de gelo existem em `Armas/Cajados` (linhas 3 e 4). Não há cajado de quatro elementos nessa folha; o mais próximo é o cajado que o Tecedor segura em `Jogaveis`, linha 1.
3. **Elenco sem arma (`a7fcb33d`)**: além do fundo preto, sobra halo escuro em volta dos brilhos das mãos. Os quadros parados e de caminhada saem limpos.

## Duplicados e quase iguais

- Cópia exata (md5): `Npcs/Personagens jogaveis/309d5a4b…webp` = `Portador da brasa arma/309d5a4b… (1).webp`. Única em 130.
- Casas quase iguais (semelhança de 0 a 1): Conselheiros 0 = Líderes 0 (0,999); Caçadores 2 = Lenhadores 2 (0,998); Conselheiros 1 = Líderes 4 (0,979); Conselheiros 2 = Líderes 5 (0,975); Conselheiros 5 = Líderes 5 (0,961). Conselheiros 3 e Líderes 3 também são a mesma casa a olho, com adereços diferentes. Não use os pares na mesma vila.
- `Jogaveis` e `a7fcb33d` são o mesmo elenco, com e sem arma: complementares, não duplicados.
- As duas folhas de interior da floresta (`479e95eb` e `f60f2819`) têm o mesmo tema e peças diferentes.
- Outras folhas inteiras com semelhança alta (até 0,96, como pisos de Floresta e Selva) têm só a mesma diagramação; o conteúdo difere.

## Tabela completa

### Armas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | `Armas/1f6db551-b8aa-4ca3-8001-4330dfd2cca0.webp` | 6 armas grandes, uma por classe: livro elemental, espada de brasa, lança de gelo, espada obscura (asas de morcego), cetro da aurora, adaga curva do vazio | arma | 1344x756 | WEBP RGBA | 68% vazia | 6 peças soltas | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 2 | `Armas/Adagas/cc1d5d66-74d4-4b65-bd38-cc29321249c8.webp` | Adagas: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 75% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 3 | `Armas/Arcos/9c740964-3317-4ac3-89d6-e47bbea7a47c.webp` | Arcos: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 77% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 4 | `Armas/Bestas/c7677d43-8b01-4cb9-8fa3-10e5e98c21c0.webp` | Bestas: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 63% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 5 | `Armas/Cajados/02b5993a-6e50-4813-b6d0-072ffd7acfd8.webp` | Cajados (linhas: madeira, natureza, fogo, gelo, arcano, luz), cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 66% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 6 | `Armas/Cetros/16d22b50-a72a-4aa6-943a-0451d76ca57c.webp` | Cetros: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 65% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 7 | `Armas/Escudos/3f939594-ad13-48de-bf7a-6b1e4e9cbf1e.webp` | Escudos: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 61% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 8 | `Armas/Espadas/96e796b4-e8ce-4945-9cfe-669e1458d21b.webp` | Espadas: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 72% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 9 | `Armas/EspadΣes/2354f520-94c6-4992-a0e0-50d7a184bf6c.webp` | Espadões: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 70% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 10 | `Armas/Foices/b7029e7d-cfc4-444a-9533-154d6cd4b8fe.webp` | Foices: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 69% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 11 | `Armas/Grimórios/802f6fa5-703e-4993-84a0-7eb713979ca9.webp` | Grimórios: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 47% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`); 3 células também já usadas em `fatiar_poderes.py` (G) | Integrado nesta missão |
| 12 | `Armas/Lanças/9287c502-9d23-4f44-bd2c-c10c59f18631.webp` | Lanças: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 77% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 13 | `Armas/Machados duplos/cf62a137-96d9-4f23-825f-c7f7422e44e0.webp` | Machados duplos: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 65% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 14 | `Armas/Machados/8bbec31f-d09a-4a83-86bf-486d4b29df9e.webp` | Machados: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 70% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |
| 15 | `Armas/Martelos/84658d07-21c0-482a-b1b2-dda6445f4e6a.webp` | Martelos: 6 tipos, cada um com 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 69% vazia | 8 col x 6 lin | arsenal novo (`WD_`, `ARMAS_ARTE`) | Integrado nesta missão |

### Biomas/Casas dos biomas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 16 | `Biomas/Casas dos biomas/Gemini_Generated_Image_64192c21d04eada5.png` | 25 casas (ferreiro, professor de magia, minerador, fazendeiro, treinamento x floresta, neve, vulcânica, pântano, deserto) + faixa de objetos de vila (baús, bigorna, boneco, vagonetes, placas, poço, fonte) | casas | 2688x1512 | PNG RGBA | 60% vazia | 5 col x 5 lin + faixa | nenhum | NÃO UTILIZADO |

### Biomas/Cavernas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 17 | `Biomas/Cavernas/Gemini_Generated_Image_22eb32f0b9e57a5b.png` | Caverna: 8 pisos, 8 paredes, estalagmites, cristais, cogumelos, ponte, lago, escada, acampamento, tochas, escoras, baú | cenário | 2688x1512 | PNG RGBA | 44% vazia | 8 col x 4 lin, com títulos | nenhum | NÃO UTILIZADO |
| 18 | `Biomas/Cavernas/Gemini_Generated_Image_e5fe08a008935cd5 (1).png` | Caverna: 12 cenas grandes (entrada natural, pilares, estalactites, fenda, lago, cristais, gelo, acampamento, pontes, altares) | cenário | 2688x1512 | PNG RGBA | 48% vazia | 4 col x 3 lin | nenhum | NÃO UTILIZADO |

### Biomas/Deserto

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 19 | `Biomas/Deserto/Boss/f5fa030c-dfa5-4c9e-be2b-7c15c13568c3.webp` | Chefe: verme de areia | chefe | 1344x756 | WEBP RGBA | 58% vazia | 8 col x 7 lin + efeitos | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 20 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_568c933af72d950b.png` | Interior do deserto: pisos, tapetes, paredes, arcos, portas, escadas, mobília, baús, lanternas | interior | 2688x1512 | PNG RGBA | 57% vazia | peças soltas em faixas | nenhum | NÃO UTILIZADO |
| 21 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_81b18b59a0c6e40d.png` | 12 construções do deserto: casa, tecelão, ferreiro, armazém, bazar, estábulo, torre, templo, poço de oásis, pórtico, estação, cisterna, cercas | casas | 2688x1512 | PNG RGBA | 61% vazia | 4 col x 3 lin | nenhum | NÃO UTILIZADO |
| 22 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_a8b2ac42664c7e22.png` | 12 casas do deserto: adobe, tenda nômade, casa na rocha, coletor, aldeão, pátio, artesão, oásis, 2 andares, armazém, fortificada, variantes | casas | 2688x1512 | PNG RGBA | 62% vazia | 4 col x 3 lin | nenhum | NÃO UTILIZADO |
| 23 | `Biomas/Deserto/Monstros/b1ab8e93-fe79-40d4-8ebf-43d77c347e6d.webp` | 5 monstros: escorpiao, verme areia, besouro dourado, cascavel, elemental areia | monstros | 1344x756 | WEBP RGBA | 72% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): escorpiao 5, 8; verme areia 1, 9, 10; besouro dourado 7, 8, 9; cascavel 7, 8 | Já utilizado |
| 24 | `Biomas/Deserto/Pisos e detalhes/235d613e-328a-4dff-bdbc-fe05689ff5bb.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 58% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 14 peças recortadas e nunca sorteadas (a3 b1 b2 b3 d2 d3 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, vaso, cesta, pepitas de ouro), bloco grande e transições de piso | Já utilizado |

### Biomas/Encantada

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 25 | `Biomas/Encantada/Boss/0058f25c-a791-4486-8b0d-59f5e1c44c27.webp` | Chefe: serafim de cristal | chefe | 1344x756 | WEBP RGBA | 46% vazia | 8 col x 6 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 26 | `Biomas/Encantada/Monstros/254c0a9e-6737-4c7b-a0e7-ad539ba41c2a.webp` | 6 monstros: fada sombria, fada flor, golem runico, raposa mistica, cristal arcano, treant encantado | monstros | 1344x756 | WEBP RGBA | 63% vazia | 10 col x 6 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): fada sombria 8; fada flor 7, 8; golem runico 2, 3; raposa mistica 9; cristal arcano 8; treant encantado 5, 8 | Já utilizado |
| 27 | `Biomas/Encantada/Pisos e detalhes/cd2cac6d-a90d-4c9a-81aa-c19a3e319b54.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 56% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 15 peças recortadas e nunca sorteadas (a1 a2 a3 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, cesta, poções, cristais), bloco grande e transições de piso | Já utilizado |

### Biomas/Floresta

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 28 | `Biomas/Floresta/Boss/05e203b4-5cf8-4f92-9292-8d86a552f617.webp` | Chefe: ent | chefe | 1344x756 | WEBP RGBA | 60% vazia | 8 col x 6 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 29 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_479e95eb0ed5c094.png` | Interior da floresta: pisos de madeira e pedra, tapetes, paredes, portas, lareira, escada, mobília, utensílios, baús, lampião | interior | 2688x1512 | PNG RGBA | 58% vazia | peças soltas em faixas | nenhum | NÃO UTILIZADO |
| 30 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_750d584103df67f2.png` | 12 casas da floresta: lenhador, caçador, herbalista, guardião, aldeão, sótão, artesão, pescador, 2 andares, celeiro, casa na árvore, variantes | casas | 2688x1512 | PNG RGBA | 63% vazia | 4 col x 3 lin | nenhum | NÃO UTILIZADO |
| 31 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_a5a577a2b6d13be3.png` | 13 construções da floresta: casa, lenhador, caçador, carpintaria, celeiro, moinho d'água, moinho de vento, torre, ponte, poço, mercado, fogueira, cercas e carroças | casas | 2688x1512 | PNG RGBA | 69% vazia | 4 col x 3 lin + cercas | nenhum | NÃO UTILIZADO |
| 32 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_f60f28197d172584.png` | Interior da floresta, 2ª folha: oficina, poções, roca, mobília, baús (complementa a 479e, não é cópia) | interior | 2688x1512 | PNG RGBA | 55% vazia | peças soltas em faixas | nenhum | NÃO UTILIZADO |
| 33 | `Biomas/Floresta/Monstros/29141447-2527-4530-853a-29af70870859.webp` | 5 monstros: lobo cinzento, javali bravo, treant floresta, aranha musgo, druida sombrio | monstros | 1344x756 | WEBP RGBA | 74% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): javali bravo 2; treant floresta 8, 9, 10; aranha musgo 9 | Já utilizado |
| 34 | `Biomas/Floresta/Pisos/7ede7ecc-7a61-4e89-b940-61d71706e038.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 58% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 15 peças recortadas e nunca sorteadas (a1 a2 a3 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, ervas, cesta de cogumelos, gravetos), bloco grande e transições de piso | Já utilizado |

### Biomas/Lago

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 35 | `Biomas/Lago/Boss/9ccf5ffb-41e3-4173-a695-aa6ccf21ef30.webp` | Chefe: serpente d'água | chefe | 1344x756 | WEBP RGBA | 52% vazia | 8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 36 | `Biomas/Lago/Monstros/135a2995-27ba-461d-a67d-1bb04ec761c0.webp` | 6 monstros: lucio, sapo chifrudo, serpente lago, ninfa agua, elemental agua, guardiao lago | monstros | 1344x756 | WEBP RGBA | 72% vazia | 10 col x 6 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): lucio 7; sapo chifrudo 7, 8; serpente lago 7, 8; ninfa agua 8; elemental agua 8; guardiao lago 6, 7, 8 | Já utilizado |
| 37 | `Biomas/Lago/Pisos e detalhes/9420dbae-db8e-4454-8a15-ecafcda78ceb.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 55% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 13 peças recortadas e nunca sorteadas (a1 a2 a3 d2 d3 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, cesta de peixe, cesta, vasos), bloco grande e transições de piso | Já utilizado |

### Biomas/Minas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 38 | `Biomas/Minas/Gemini_Generated_Image_0c25664ead2f0c23.jpeg` | Mina: 8 pisos, 9 paredes e corredores, trilhos, lampiões, caixas, pedras, cavalete, ponte, cogumelos | cenário | 2688x1512 | JPEG RGB | opaca | peças soltas em faixas | nenhum. JPEG com fundo branco opaco: pisos e paredes são retangulares e saem direto; os objetos exigem recorte do branco | Necessita de criação complementar |
| 39 | `Biomas/Minas/Gemini_Generated_Image_ebf54a233db33001 (1).png` | Mina: entrada, elevador, escritório, triagem, trilhos, vagões, andaimes, ventilação, 6 veios de minério, escoras, ferramentas, depósitos | cenário | 2688x1512 | PNG RGBA | 60% vazia | 4 col x 4 lin aprox. | nenhum | NÃO UTILIZADO |

### Biomas/Montanha

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 40 | `Biomas/Montanha/Boss/e68180e5-16b7-454a-aef3-f7c094df1b13.webp` | Chefe: golem de cristal roxo | chefe | 1344x756 | WEBP RGBA | 58% vazia | 8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 41 | `Biomas/Montanha/Monstros/a4c5d1c1-f6ed-4c82-8828-5e01f4c773f7.webp` | 5 monstros: golem pedra, troll, lobo branco, morcego gigante, golem cristal | monstros | 1344x756 | WEBP RGBA | 72% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): golem pedra 2; troll 8; morcego gigante 3, 8 | Já utilizado |
| 42 | `Biomas/Montanha/Pisos e datalhes/6f05a523-298c-4791-b60e-3955d105297c.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 60% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 13 peças recortadas e nunca sorteadas (a1 a2 d1 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (pedras, cristal, lenha, mochila com picareta), bloco grande e transições de piso | Já utilizado |

### Biomas/Planice

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 43 | `Biomas/Planice/Boss/1b9a1e99-c039-4dea-a5c2-96d5a79bee66.webp` | Chefe: búfalo do trovão | chefe | 1344x756 | WEBP RGBA | 53% vazia | 8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 44 | `Biomas/Planice/Montros/d042699c-5588-47bb-a1be-23373ab46c80.webp` | 5 monstros: hiena, bufalo, serpente dourada, aguia, golem terra | monstros | 1344x756 | WEBP RGBA | 76% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): bufalo 2; serpente dourada 7, 8; aguia 7, 9, 10; golem terra 2, 7 | Já utilizado |
| 45 | `Biomas/Planice/Pisos e detalhes/4fe4b859-b67a-49f5-ad79-5bd85a26aa5f.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 59% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 16 peças recortadas e nunca sorteadas (mato6 a1 a2 a3 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (feno, trigo, ervas, gravetos), bloco grande e transições de piso | Já utilizado |

### Biomas/Praia

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 46 | `Biomas/Praia/Boss/32c3e080-b50c-4b50-8b27-2cc9b95f55b1.webp` | Chefe: caranguejo de coral | chefe | 1344x756 | WEBP RGBA | 53% vazia | 8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 47 | `Biomas/Praia/Monstros/9fbe439a-c884-42b4-9d9f-0dfe4a20c7ff.webp` | 5 monstros: caranguejo, tartaruga, polvo, serpente mar, esqueleto pirata | monstros | 1344x756 | WEBP RGBA | 75% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): caranguejo 6; tartaruga 4, 7, 9; polvo 8; serpente mar 7, 8; esqueleto pirata 7, 8 | Já utilizado |
| 48 | `Biomas/Praia/Pisos e detalhes/c4087e70-84b1-46a9-aac1-1ad044c9987f.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 56% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 17 peças recortadas e nunca sorteadas (mato10 mato11 tronco1 tronco4 a1 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, cesta, jarro, cristal), bloco grande e transições de piso | Já utilizado |

### Biomas/Pântano

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 49 | `Biomas/Pântano/Boss/c28fa93f-7822-4309-962c-633639d5449b.webp` | Chefe: monstro de lodo | chefe | 1344x756 | WEBP RGBA | 60% vazia | 8-9 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 50 | `Biomas/Pântano/Monstros/9d701bfe-959f-4e05-87b3-d9c2cf4e6be5.webp` | 6 monstros: sapo venenoso, crocodilo, aranha pantano, treant pantano, lesma acida, druida pantano | monstros | 1344x756 | WEBP RGBA | 73% vazia | 10 col x 6 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): sapo venenoso 7, 8, 9; crocodilo 1, 3; aranha pantano 9; treant pantano 8, 9, 10; lesma acida 2, 6, 7, 8 | Já utilizado |
| 51 | `Biomas/Pântano/Pisos e detalhes/0e194552-4cc1-4659-a987-681ce522ce0b.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 57% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 14 peças recortadas e nunca sorteadas (a1 a2 a3 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, ervas, cesta, frascos), bloco grande e transições de piso | Já utilizado |

### Biomas/Selva

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 52 | `Biomas/Selva/Boss/f3e31571-b274-4102-a2a0-174e3e7fd0a7.webp` | Chefe: tigre dente-de-sabre verde | chefe | 1344x756 | WEBP RGBA | 60% vazia | 8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 53 | `Biomas/Selva/Monstros/872d53f6-a948-445d-80ac-4a39ca181a24.webp` | 6 monstros: pantera, gorila, louva deus, naja, aranha selva, treant selva | monstros | 1344x756 | WEBP RGBA | 71% vazia | 10 col x 6 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): pantera 5, 9; gorila 8; naja 1, 5, 8; aranha selva 9; treant selva 5, 8 | Já utilizado |
| 54 | `Biomas/Selva/Pisos e detalhes/ade09d4e-a033-402c-8b67-f72cff7db436.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 59% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 17 peças recortadas e nunca sorteadas (mato5 mato6 a1 a2 a3 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, ervas, cesta, gravetos), bloco grande e transições de piso | Já utilizado |

### Biomas/Tundra

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 55 | `Biomas/Tundra/Boss/4ba98a2d-8fe6-4637-9cbd-0dd5eb13cbdf.webp` | Chefe: titã de gelo | chefe | 1344x756 | WEBP RGBA | 61% vazia | 8-9 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 56 | `Biomas/Tundra/Monstros/214e6349-378f-4f06-9a99-9827678e3502.webp` | 5 monstros: urso polar, lobo artico, elemental cristal, gigante gelo, aranha gelo | monstros | 1344x756 | WEBP RGBA | 71% vazia | 10 col x 5 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): urso polar 4; elemental cristal 2, 7; gigante gelo 1 | Já utilizado |
| 57 | `Biomas/Tundra/Pisos e detalhes/d674044b-f36f-4702-90cf-65e39c580fb9.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 57% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 16 peças recortadas e nunca sorteadas (mato11 mato12 a2 b3 d1 d2 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, cesta, mochila, cristal de gelo), bloco grande e transições de piso | Já utilizado |

### Biomas/Vulcânica

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 58 | `Biomas/Vulcânica/Boss/d581d0f0-0f0e-494f-9366-1e387e857e7c.webp` | Chefe: golem de magma | chefe | 1344x756 | WEBP RGBA | 65% vazia | 7-8 col x 7 lin | chefes (antes: `BOSS_ART` 3271 reaproveitava monstros comuns) | Integrado nesta missão |
| 59 | `Biomas/Vulcânica/Monstros/6c3d9062-6f19-4948-817f-06e3704bb565.webp` | 6 monstros: elemental fogo, golem magma, lagarto fogo, escorpiao brasa, demonio alado, dragao | monstros | 1344x756 | WEBP RGBA | 67% vazia | 10 col x 6 lin | `mb_<id>`: `MB_DEF` 3194, `monBio` 3273, `drawEnemy` 962. Todas as espécies em uso. **Sobra** (quadros fora das animações): elemental fogo 3, 8; golem magma 8; lagarto fogo 7; escorpiao brasa 5, 9; demonio alado 8 | Já utilizado |
| 60 | `Biomas/Vulcânica/Pisos e detalhes/408bc9e9-96f4-498d-babd-40501c4d30cb.webp` | Pisos, bordas, árvores, plantas, pedras, troncos, objetos e bichos do bioma | cenário | 1344x756 | WEBP RGBA | 60% vazia | peças soltas em faixas | `CEN_BIOMA`: `PISO` 3301, `CENA` 3306, `genChunks` 3331, `drawCena` 3404, `chaoDe` 3434. **Sobra:** 17 peças recortadas e nunca sorteadas (mato11 mato12 bC a2 a3 b3 d1 d3 e1 e2 e3 f1 f2 f3 g1 g2 g3); não recortados: rochas de minério, itens (lenha, cesta, frasco de lava, cristais de fogo), bloco grande e transições de piso | Já utilizado |

### Npcs/Alfaiates

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 61 | `Npcs/Alfaiates/Casas/5562eaed-22ce-4a1d-acfd-aa5fc0feac2c.webp` | 6 casas: alfaiates | casas | 1152x864 | WEBP RGBA | 57% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 62 | `Npcs/Alfaiates/Npc/fa561f29-5ae6-4d49-b5fd-766635ea0c4c.webp` | Alfaiate na mesa, moça com tecidos, aprendiz com agulha, idosa com manequim | NPC | 1152x864 | WEBP RGBA | 68% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Alquimistas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 63 | `Npcs/Alquimistas/Casas/804d00be-cc86-4beb-a10c-2396ff104b78.webp` | 6 casas: alquimistas | casas | 1152x864 | WEBP RGBA | 60% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 0, 1, 2 (vilas 1 a 3). **Sobra:** 3 casa de palha, 4 laboratório com estufa, 5 depósito | Já utilizado |
| 64 | `Npcs/Alquimistas/Npc/ce27b844-8485-4cf0-b91b-c02a5aee5e27.webp` | 4 alquimistas | NPC | 1152x864 | WEBP RGBA | 71% vazia | 10 col x 4 lin | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 1 (vila3), 3 (vila1), 4 (vila2). **Sobra:** linha 2, mulher com bandeja de poções | Já utilizado |

### Npcs/Artes╞os

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 65 | `Npcs/Artes╞os/Casas/d4c76aee-2688-44b2-82c5-01c86d0ab829.webp` | 6 casas: artesãos | casas | 1152x864 | WEBP RGBA | 61% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 66 | `Npcs/Artes╞os/Npc/c59d3283-6410-459a-b592-d13ca8fc8d13.webp` | Entalhador, moça com tecidos, oleiro no torno, lapidador de cristal | NPC | 1152x864 | WEBP RGBA | 67% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Aventureiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 67 | `Npcs/Aventureiros/Casas/230576d4-937c-44bf-a190-bb243f764784.webp` | 6 casas: aventureiros (4 = galpão de treino com bonecos e alvos, 5 = forte) | casas | 1152x864 | WEBP RGBA | 63% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 68 | `Npcs/Aventureiros/Npc/7449024e-3b8a-47eb-a62a-93266a02bafc.webp` | Guerreiro de escudo, ladina de duas lâminas, jovem com mapa, veterano de machado | NPC | 1152x864 | WEBP RGBA | 69% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Caçadores

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 69 | `Npcs/Caçadores/Casas/37f8713f-e6a7-4ff6-8e08-834d52a25cd2.webp` | 6 casas: caçadores. Casa 2 quase igual à casa 2 dos lenhadores (0,998) | casas | 1152x864 | WEBP RGBA | 61% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 70 | `Npcs/Caçadores/Npc/37f01284-d7ec-4338-a38d-7102b5cd9461.webp` | Arqueiro encapuzado, arqueira andando, rastreador, idoso com besta | NPC | 1152x864 | WEBP RGBA | 75% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Comerciantes

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 71 | `Npcs/Comerciantes/Casas/abef3a89-8bae-4222-bf63-0c6dddab84b5.webp` | 6 casas: comerciantes | casas | 1152x864 | WEBP RGBA | 58% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 2, 3, 4 (vilas), 5 (`v_loja`). **Sobra:** 0 mercearia, 1 loja de armas | Já utilizado |
| 72 | `Npcs/Comerciantes/Npc/Gemini_Generated_Image_677dfe43a35342cd.png` | 6 comerciantes | NPC | 2304x1728 | PNG RGBA | 66% vazia | 10 col x 6 lin | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 1 (vila3), 3 (vila1), 5 (vila2). **Sobra:** 2 armeiro com espada e escudo, 4 idoso consertador com lampião, 6 mascate | Já utilizado |

### Npcs/Conselheiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 73 | `Npcs/Conselheiros/Casas/1fab27fb-2a5e-4793-a9c1-70e8ce654b28.webp` | 6 casas: conselheiros. Casas 0, 1, 2 e 5 quase iguais às casas 0, 4, 5 e 5 dos líderes (0,96 a 0,999) | casas | 1152x864 | WEBP RGBA | 55% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 74 | `Npcs/Conselheiros/Npc/37931bbf-4d6b-4a4d-96e6-89407d4beca9.webp` | Escrivão com livro, cartógrafa com mapa, vidente com orbe, ancião com pergaminho | NPC | 1152x864 | WEBP RGBA | 64% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Cozinheiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 75 | `Npcs/Cozinheiros/Casas/8abbf868-b992-41f4-a610-a4dfe5e9c68e.webp` | 6 casas: cozinheiros | casas | 1152x864 | WEBP RGBA | 60% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 76 | `Npcs/Cozinheiros/Npc/cb39769c-5042-41c0-9a95-c2f4cfa0aa25.webp` | Cozinheiro no caldeirão, cozinheira na mesa, homem do balcão, garçonete, ajudante | NPC | 1152x864 | WEBP RGBA | 65% vazia | 10 col x 5 lin | nenhum | NÃO UTILIZADO |

### Npcs/Criadores de Animais

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 77 | `Npcs/Criadores de Animais/Casas/c22ba3c8-15c9-4033-87cc-6a2f244e2cdd.webp` | 6 casas: criadores de animais (estábulo, celeiro, currais, 5 = galinheiro) | casas | 1152x864 | WEBP RGBA | 63% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 78 | `Npcs/Criadores de Animais/Npc/Criadores de Animais.webp` | Pastor com ovelha, leiteira, rapaz com feno, idoso com galinhas e colmeia | NPC | 1152x864 | WEBP RGBA | 68% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Crianças e idosos

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 79 | `Npcs/Crianças e idosos/Casas/53d8fc7e-e30d-4fde-b2a9-7a34d4e1a334.webp` | 6 casas: crianças e idosos (4 = casa na árvore, 5 = salão com fogueira) | casas | 1152x864 | WEBP RGBA | 58% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 80 | `Npcs/Crianças e idosos/Npc/801411bc-3652-44a2-b35c-45a3cfcd4315.webp` | Menino com espada de pau, menina com cesta, idoso de bengala, idosa tricotando | NPC | 1152x864 | WEBP RGBA | 71% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Curandeiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 81 | `Npcs/Curandeiros/Casas/7da2f5c8-8b31-4e8e-b16c-a0925a532015.webp` | 6 casas: curandeiros | casas | 1152x864 | WEBP RGBA | 59% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 82 | `Npcs/Curandeiros/Npc/Curandeiros.webp` | Curandeira com cajado e luz, socorrista, herbalista colhendo, ancião curandeiro | NPC | 1152x864 | WEBP RGBA | 64% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Fazendeiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 83 | `Npcs/Fazendeiros/Casas/85c56cb3-1b1e-466d-b333-93e879d4c82b.webp` | 6 casas: fazendeiros | casas | 1152x864 | WEBP RGBA | 61% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 0, 1, 2 (vilas). **Sobra:** 3 celeiro vermelho, 4 galinheiro, 5 estufa | Já utilizado |
| 84 | `Npcs/Fazendeiros/Npc/Gemini_Generated_Image_066bec44f5dd5c13.png` | 7 ações de fazendeiros + retratos e itens | NPC | 2688x1512 | PNG RGBA | 81% vazia | 10 col x 7 lin, com títulos, + faixa | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 2 (vila1), 4 (vila3), 5 (vila2). **Sobra:** 1 andando, 3 Nico plantando, 6 alimentando animais, 7 com cesta, retratos e itens | Já utilizado |

### Npcs/Ferreiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 85 | `Npcs/Ferreiros/Casas/755b9bc6-b96b-442c-8ce4-10010ec2239a.webp` | 6 casas: ferreiros | casas | 1152x864 | WEBP RGBA | 60% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 1, 2, 3 (vilas; 3 também `v_forja`). **Sobra:** 0 forja, 4 forja mestra, 5 galpão de lingotes | Já utilizado |
| 86 | `Npcs/Ferreiros/Npc/Gemini_Generated_Image_2a3d8f357f1fc9da.png` | 7 ações de ferreiros + retratos e ferramentas | NPC | 2688x1512 | PNG RGBA | 76% vazia | 10 col x 7 lin, com títulos, + faixa | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 2 (vila1), 4 (vila3), 5 (vila2). **Sobra:** 1 andando, 3 fole na fornalha, 6 e 7 andando, retratos e ferramentas | Já utilizado |

### Npcs

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 87 | `Npcs/Gemini_Generated_Image_bbaa947f38731d5f.png` | 8 profissões genéricas: fazendeiro, ferreiro, minerador, lenhador, comerciante, professor, pescador, guarda | NPC | 2688x1512 | PNG RGBA | 80% vazia | 10 col x 8 lin, com títulos | nenhum. Versão melhor (maior e mais detalhada): em uso nas folhas de Fazendeiros, Ferreiros, Comerciantes e Professores; disponível nas de Mineradores, Lenhadores, Pescadores e Guardas | Obsoleto |

### Npcs/Guardas e Soldados

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 88 | `Npcs/Guardas e Soldados/Casas/7d229af4-f5dd-4070-94fb-0c797990eb10.webp` | 6 casas: guardas e soldados (2 = quartel com bonecos, 3 = torre, 4 = forte, 5 = portão com muralha) | casas | 1152x864 | WEBP RGBA | 60% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 89 | `Npcs/Guardas e Soldados/Npc/2d3ca46f-6fed-47c0-a5b1-2b6e60956569.webp` | Lanceiro, guarda de escudo, capitão de capa vermelha, vigia com lampião, alabardeiro | NPC | 1152x864 | WEBP RGBA | 70% vazia | 10 col x 5 lin | nenhum | NÃO UTILIZADO |

### Npcs/Joalheiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 90 | `Npcs/Joalheiros/Casas/923b6cc6-46f3-44fb-bc6c-644c3a9f4d3d.webp` | 6 casas: joalheiros | casas | 1152x864 | WEBP RGBA | 56% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 91 | `Npcs/Joalheiros/Npc/bd7b3d98-db8e-4f6a-8e69-1d7a3c61b678.webp` | Joalheiro na mesa, moça com bandeja de joias, aprendiz polindo cristal, avaliador idoso | NPC | 1152x864 | WEBP RGBA | 68% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Lenhadores

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 92 | `Npcs/Lenhadores/Casas/8321e513-ee71-45f9-861e-ff4c1bc9c454.webp` | 6 casas: lenhadores (4 = serraria, 5 = depósito de toras) | casas | 1152x864 | WEBP RGBA | 59% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 93 | `Npcs/Lenhadores/Npc/Gemini_Generated_Image_4e139540a551897d.png` | Lenhador rachando lenha, lenhadora andando, rapaz com toras, veterano com machado | NPC | 2688x1512 | PNG RGBA | 77% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Lideres de vilas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 94 | `Npcs/Lideres de vilas/Casas/bd477ce4-07f4-45a1-9c21-6457437f372e.webp` | 6 casas: líderes de vilas | casas | 1152x864 | WEBP RGBA | 55% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 5 (`v_taverna`). **Sobra:** 0 a 4 | Já utilizado |
| 95 | `Npcs/Lideres de vilas/Npc/3ead4d31-bd92-415f-99cf-25167d9a3f19.webp` | 4 líderes: ancião de capa verde, conselheira, chefe com martelo, líder do deserto | NPC | 1152x864 | WEBP RGBA | 68% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Magos e aprendizes

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 96 | `Npcs/Magos e aprendizes/Casas/a350a177-3627-4032-8478-4cf9455602ad.webp` | 6 casas: magos e aprendizes | casas | 1152x864 | WEBP RGBA | 58% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 2 (`v_arquivo`), 4 (`v_santuario`). **Sobra:** 0, 1 torre, 3, 5 | Já utilizado |
| 97 | `Npcs/Magos e aprendizes/Npc/304b6905-ea11-4f4a-ad83-24c466736c84.webp` | Aprendiz de varinha, maga de cristais, mago lendo, druida idosa | NPC | 1152x864 | WEBP RGBA | 65% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Mineradores

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 98 | `Npcs/Mineradores/Casas/abe056c0-c220-4f75-9e12-826520dddf79.webp` | 6 casas: mineradores (4 = ENTRADA DE MINA com trilhos e vagonete de cristal, 5 = depósito de minério) | casas | 1152x864 | WEBP RGBA | 57% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 99 | `Npcs/Mineradores/Npc/Gemini_Generated_Image_1ce5caa32523937f.png` | Mineiro picando rocha, mineira com lampião, rapaz com vagonete de cristal, veterano com cristal | NPC | 2688x1512 | PNG RGBA | 70% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Npcs da safe zone

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 100 | `Npcs/Npcs da safe zone/285577c3-2c8e-4337-89cc-78f1e8031fba.webp` | Baú e Vesper (Safe Zone) | NPC | 1344x756 | WEBP RGBA | 91% vazia | 10 col x 2 lin | `s_bau`, `s_vesper`: `drawNpcArte` 3190, `drawNpcOne` 931. `s_bau` desenha só os quadros 2, 5 e 6 (abrir o baú) | Já utilizado |
| 101 | `Npcs/Npcs da safe zone/2bba62f4-a6d6-4970-9b7f-cbf1ee4a784d.webp` | Dorn, Mira, Almas, Sedna, Escriba (Safe Zone) | NPC | 1344x756 | WEBP RGBA | 78% vazia | 10 col x 5 lin | `s_dorn` a `s_escriba`: `drawNpcArte` 3190, `drawNpcOne` 931 | Já utilizado |

### Npcs/Npcs da villa Aetherion

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 102 | `Npcs/Npcs da villa Aetherion/0c3ff799-ec0d-413e-8c99-dc503ceb618c.webp` | Sedna, Almas, Escriba, Baú, Ysolde (Vila de Aetherion) | NPC | 1344x756 | WEBP RGBA | 76% vazia | 10 col x 5 lin | `v_*`: `drawNpcArte` 3190, `drawNpcOne` 931. `v_bau` desenha só os quadros 2 e 6 | Já utilizado |
| 103 | `Npcs/Npcs da villa Aetherion/3e208c1a-0deb-41ee-bdbe-e4c783b4cff9.webp` | Vesper, Toren, Elara, aprendiz, mensageiro (Vila) | NPC | 1344x756 | WEBP RGBA | 80% vazia | 10 col x 5 lin | `v_*`: `drawNpcArte` 3190, `drawNpcOne` 931 | Já utilizado |
| 104 | `Npcs/Npcs da villa Aetherion/4b04e2d8-9f34-41e4-ba10-c899bfa02d91.webp` | Lire, Tomas, Lyra, alquimista, Borin (Vila) | NPC | 1344x756 | WEBP RGBA | 77% vazia | 10 col x 5 lin | `v_*`: `drawNpcArte` 3190, `drawNpcOne` 931 | Já utilizado |
| 105 | `Npcs/Npcs da villa Aetherion/a280d77f-f309-46f4-b956-efb1b612bf38.webp` | Dorn, Mira, Irra, Dren, mineiro (Vila) | NPC | 1344x756 | WEBP RGBA | 78% vazia | 10 col x 5 lin | `v_*`: `drawNpcArte` 3190, `drawNpcOne` 931 | Já utilizado |

### Npcs/Personagens especias de missΣes

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 106 | `Npcs/Personagens especias de missΣes/Casas/fa6a1608-778c-4d48-b896-4dc07b700f61.webp` | 6 casas: personagens de missões (1 = santuário em ruínas, 3 = cartógrafo, 4 = cabana da bruxa, 5 = cabana com quadro de avisos) | casas | 1152x864 | WEBP RGBA | 54% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 107 | `Npcs/Personagens especias de missΣes/Npc/f897c4cb-87d9-437c-ba2c-7446283ebb17.webp` | Encapuzado com lanterna, guerreira de lança, ferreiro com espada de gelo, mago cartógrafo | NPC | 1152x864 | WEBP RGBA | 66% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Personagens jogaveis

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 108 | `Npcs/Personagens jogaveis/309d5a4b-701f-4f50-81dd-7fa1a11acbee.webp` | Arma do Portador da Brasa (cópia solta) | arma | 1344x756 | WEBP RGBA | 89% vazia | 8 col x 1 lin | nenhum. md5 igual ao de `Portador da brasa arma/309d5a4b… (1).webp`, que é o usado | Duplicado |
| 109 | `Npcs/Personagens jogaveis/5840aae9-bc48-499e-965a-e46d586281db.webp` | Magias do Tecedor: livro abrindo, livro com elemento, tiros, impactos e fim | poderes | 1344x756 | WEBP RGBA | 68% vazia | 6 col x 6 lin | `fatiar_poderes.py` (T) > `poderes_arte.js`: `arte` / `drawArte` 2730. **Usadas:** linhas 2 a 5 nas colunas 3 a 6, linha 6 nas colunas 5 e 6, célula do meteoro. **Sobra:** linha 1 (livro abrindo), colunas 1 e 2 das demais (livro com elemento), vórtice da linha 6 | Já utilizado |
| 110 | `Npcs/Personagens jogaveis/8983680c-57d5-459b-95ee-935193164f4b.webp` | 36 ícones de poder + 36 efeitos | poderes | 1344x756 | WEBP RGBA | 57% vazia | 6 x 6 ícones com efeito | `PODERES_ICO` / `PODERES_ARTE` 2716: `icoPoder` 2769, `drawPoder` 2706, `drawTiro` 2740, `drawPoderes` 2772. Folha inteira | Já utilizado |
| 111 | `Npcs/Personagens jogaveis/Caminhante do vazio arma/9191609f-5445-40f7-b79e-7a9449de5ff1.webp` | Arma de Caminhante do Vazio: espada longa rúnica roxa, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 89% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 112 | `Npcs/Personagens jogaveis/Guardi╞o da aurora arma/73c70212-813e-451b-9a2a-9bd1b1a4466a.webp` | Arma de Guardião da Aurora: cetro alado, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 81% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 113 | `Npcs/Personagens jogaveis/Jogaveis` | Elenco jogável com arma na mão, 6 classes | personagem | 1344x756 | WEBP RGBA | 72% vazia | 10 col x 6 lin | `j0..j5`: `PERS_AN` 3161, `jogArte` 3171, `persCorpo` 3180, `drawPlayer` 990. **Sobra:** quadros 9 e 10 das 6 linhas, mais o 3 do Tecedor e o 8 do Guardião | Já utilizado |
| 114 | `Npcs/Personagens jogaveis/Kael Varnen arma/72957003-7468-4200-be66-55779060feed.webp` | Arma de Kael Varnen: lâmina curta escura de cabo enfaixado, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 92% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 115 | `Npcs/Personagens jogaveis/Portador da brasa arma/309d5a4b-701f-4f50-81dd-7fa1a11acbee (1).webp` | Arma de Portador da Brasa: espada de brasa, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 89% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 116 | `Npcs/Personagens jogaveis/Tecedor de elementos arma/f2b09e0b-66f6-4b2e-a132-8f011587b76b.webp` | Arma de Tecedor de Elementos: livro elemental, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 86% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 117 | `Npcs/Personagens jogaveis/Vigia da geada arma/b64161db-e9ea-452a-92f0-a772d0abb3ca.webp` | Arma de Vigia da Geada: lança de gelo, 8 quadros de ataque | arma | 1344x756 | WEBP RGBA | 92% vazia | 8 col x 1 lin | arsenal novo; quadros 1 a 6 já desenhados na conjuração (`conj0..5`, `conjura` 2742) | Integrado nesta missão |
| 118 | `Npcs/Personagens jogaveis/a7fcb33d-a9db-4988-a0ae-76316948288f.webp` | O mesmo elenco SEM arma, com magia nas mãos em parte dos quadros | personagem | 1344x756 | WEBP RGB | opaca | 10 col x 6 lin | nenhum no commit auditado. Fundo preto opaco: preenchimento a partir do canto com limiar 12 recorta o corpo, mas deixa halo escuro em volta dos brilhos (mais forte em Portador e Vigia 9-10, Guardião 5, 6 e 8 a 10) | Necessita de criação complementar |
| 119 | `Npcs/Personagens jogaveis/e8158a09-cf27-4b3a-acdf-e753483c5c05.webp` | 6 retratos grandes de corpo inteiro, de frente, um por classe | personagem | 1344x756 | WEBP RGBA | 74% vazia | 6 col x 1 lin | nenhum | NÃO UTILIZADO |

### Npcs/Pescadores

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 120 | `Npcs/Pescadores/Casas/e07bacf1-5ab2-4be3-bb85-4441b11bd69e.webp` | 6 casas: pescadores (palafitas, 4 = galpão de barco) | casas | 1152x864 | WEBP RGBA | 58% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 121 | `Npcs/Pescadores/Npc/0791f343-6668-4f70-b75c-2d1b750d6bb2.webp` | Pescadores, 2 personagens | NPC | 1344x756 | WEBP RGBA | 79% vazia | 10 col x 2 lin | nenhum | NÃO UTILIZADO |

### Npcs/Professores de magia

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 122 | `Npcs/Professores de magia/7d4db560-c591-4cd7-b8a1-3424211c735f.webp` | 4 professores: maga de fogo e gelo, druida barbudo de chifres, mago idoso, mago arcano | NPC | 1344x756 | WEBP RGBA | 77% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |
| 123 | `Npcs/Professores de magia/Casas/ba530e43-ed02-49e6-af73-b34e3fc06541.webp` | 6 casas: professores de magia | casas | 1152x864 | WEBP RGBA | 54% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 0, 1, 5 (três escolas). **Sobra:** 2, 3, 4 | Já utilizado |
| 124 | `Npcs/Professores de magia/Npc/48f7e6b3-1692-48ec-977c-434f7689ffc1.webp` | 5 professores de magia | NPC | 1152x864 | WEBP RGBA | 60% vazia | 10 col x 5 lin | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 2 gelo (elemental), 4 druida (natural), 5 idoso arcano (arcana). **Sobra:** 1 mago de fogo, 3 mago de raio | Já utilizado |

### Npcs/Reis e rainhas

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 125 | `Npcs/Reis e rainhas/Casas/8eacba21-2bd2-442d-bbba-8d495f198462.webp` | 6 casas: reis e rainhas (castelos, catedral, palácio) | casas | 1152x864 | WEBP RGBA | 52% vazia | 3 col x 2 lin | nenhum | NÃO UTILIZADO |
| 126 | `Npcs/Reis e rainhas/Npc/54c3cba0-73e4-499e-ac6a-e234eae5a4d7.webp` | Reis e rainhas, 4 personagens | NPC | 1152x864 | WEBP RGBA | 63% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

### Npcs/Taverneiros

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 127 | `Npcs/Taverneiros/Casas/ae0a1bbf-0d22-44db-a61f-7b8d4f4b70b6.webp` | 6 casas: taverneiros | casas | 1152x864 | WEBP RGBA | 61% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 1, 2, 4 (vilas). **Sobra:** 0, 3 armazém, 5 taverna em palafita | Já utilizado |
| 128 | `Npcs/Taverneiros/Npc/a34b3542-582e-44f8-b589-75a330897ae4.webp` | 5 taverneiros | NPC | 1152x864 | WEBP RGBA | 58% vazia | 10 col x 5 lin | `p_<id>`: `npcArte` 3185, `drawNpcArte` 3190, `drawNpcOne` 931. **Usadas:** linhas 1 (vila1), 2 (vila2), 5 (vila3). **Sobra:** 3 tirando chope do barril, 4 garçonete | Já utilizado |

### Npcs/Viajantes

| # | Arquivo | Conteúdo | Categoria | Tamanho | Formato | Transparência | Grade | Destino no jogo | Status |
|---:|---|---|---|---|---|---|---|---|---|
| 129 | `Npcs/Viajantes/Casas/b3f53dbd-3e2e-4443-9e93-3eeaf6cdbea5.webp` | 6 casas: viajantes | casas | 1152x864 | WEBP RGBA | 66% vazia | 3 col x 2 lin | `casas_vilas.js`: `poeCasas` 3415, `drawCasa` 3427. **Usadas:** 0 (`v_casa`). **Sobra:** 1 tenda, 2 estalagem, 3 abrigo com fogueira, 4 estábulo com carroça, 5 posto | Já utilizado |
| 130 | `Npcs/Viajantes/Npc/e1844f18-4ac6-4168-b54e-118a82ec8402.webp` | Viajantes, 4 personagens | NPC | 1152x864 | WEBP RGBA | 65% vazia | 10 col x 4 lin | nenhum | NÃO UTILIZADO |

## Sobras com função clara

Prioridade: **1** = tapa um buraco que o jogador vê hoje; **2** = melhora clara com função que já existe; **3** = depende de lugar, morador ou sistema novo.

### Arquivos inteiros sem uso

| Prior. | # | Arquivo | O que é | Onde entra |
|---:|---:|---|---|---|
| 1 | 98 | `Npcs/Mineradores/Casas/abe056c0-c220-4f75-9e12-826520dddf79.webp` | Casa 4, entrada de mina com trilhos e vagonete | fachada da MINA na porta (480,140): troca os retângulos de `drawEntradas` 914 e o contorno "[CAVERNA]" de `drawMinaPlaceholder` 2042. Casa 5 (depósito) ao lado |
| 1 | 119 | `Npcs/Personagens jogaveis/e8158a09-cf27-4b3a-acdf-e753483c5c05.webp` | 6 retratos de corpo inteiro | painel 102x122 da tela de personagens, `drawChars` 2827, no lugar do corpo de jogo ampliado 2x; também serve ao pedestal do `drawMenu` 1309 |
| 1 | 118 | `Npcs/Personagens jogaveis/a7fcb33d-a9db-4988-a0ae-76316948288f.webp` | Elenco sem arma | corpo sem arma `d0..d5` para a arma equipada aparecer na mão: `jogArte` 3171, `drawPlayer` 990 (previsto no contrato das armas). Falta limpar o fundo preto e o halo |
| 1 | 39 | `Biomas/Minas/Gemini_Generated_Image_ebf54a233db33001 (1).png` | Trilhos, vagões, andaimes, escoras, 6 veios | mobília de `INT.mina` 2161 e `INT.mina_fundo` 2194 via `DEC` 2125; veios em `drawVein` 1948 |
| 1 | 38 | `Biomas/Minas/Gemini_Generated_Image_0c25664ead2f0c23.jpeg` | Pisos, paredes e objetos de mina | chão e parede de `drawInterior` 2177 quando o interior é `mina` ou `mina_fundo`. Objetos exigem remover o branco |
| 1 | 99 | `Npcs/Mineradores/Npc/Gemini_Generated_Image_1ce5caa32523937f.png` | 4 mineiros trabalhando | linhas 1 e 3 como mineiros de fundo em `INT.mina` 2161; linha 4 como alternativa do NPC mineiro |
| 2 | 29 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_479e95eb0ed5c094.png` | Mobília, lareira, pisos e tapetes | peças de `DEC` 2125 (estante, mesa, cama, lareira, barril, tapete) e piso de madeira de `drawInterior` 2177: casa 2152, taverna 2146, loja 2158 |
| 2 | 32 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_f60f28197d172584.png` | Oficina, poções, roca, baús | mesmas peças de `DEC` 2125 para `INT.forja` 2155, `INT.arquivo` 2149 e `INT.loja` 2158; baú fechado e aberto para a linha 1040 |
| 2 | 31 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_a5a577a2b6d13be3.png` | Poço, moinhos, torre, mercado, cercas, carroças | poço e mercado no centro das vilas (`poeCasas` 3415); cercas em `buildFence` 1989; fogueira em `drawCamp` 906 |
| 2 | 16 | `Biomas/Casas dos biomas/Gemini_Generated_Image_64192c21d04eada5.png` | Baús, bigorna, boneco, placas, fonte; casas por bioma | boneco em `drawDummy` 912, bigorna em `drawForge` 896, placa no rótulo de `drawVilaPlaceholder` 2044; casas: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 122 | `Npcs/Professores de magia/7d4db560-c591-4cd7-b8a1-3424211c735f.webp` | 4 professores | `SCHOOLS` 1744: linha 1 = Professora Ilvane, linha 2 = Mestre Corran (hoje sai uma druida jovem), linha 4 = Mestre Sabel |
| 2 | 17 | `Biomas/Cavernas/Gemini_Generated_Image_22eb32f0b9e57a5b.png` | Pisos, paredes, colunas, tochas e baú de caverna | masmorra: chão em `biomeTiles` 2234, caixa, barril e pilar de `buildRoom` 344, tocha em `drawTorch` 880 |
| 2 | 18 | `Biomas/Cavernas/Gemini_Generated_Image_e5fe08a008935cd5 (1).png` | Entrada natural, altares, lago, pontes | altar ou lago como peça central de sala em `buildRoom` 344; entrada natural como marco de caverna em `genChunks` 3331 |
| 2 | 88 | `Npcs/Guardas e Soldados/Casas/7d229af4-f5dd-4070-94fb-0c797990eb10.webp` | Quartel com bonecos, torre, forte, portão | portão na saída e quartel no treino da Safe Zone, `drawSafeDeco` 1805; torre: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 67 | `Npcs/Aventureiros/Casas/230576d4-937c-44bf-a190-bb243f764784.webp` | Galpão de treino com bonecos e alvos | área de treino da Safe Zone junto de `drawDummy` 912 (`drawSafeDeco` 1805) |
| 2 | 106 | `Npcs/Personagens especias de missΣes/Casas/fa6a1608-778c-4d48-b896-4dc07b700f61.webp` | Cabana com quadro de avisos, santuário em ruínas, cabana da bruxa | quadro junto do NPC de missões da Safe Zone (`drawSafeDeco` 1805); ruína e cabana da bruxa: marcos da encantada e do pântano em `genChunks` 3331 |
| 2 | 77 | `Npcs/Criadores de Animais/Casas/c22ba3c8-15c9-4033-87cc-6a2f244e2cdd.webp` | Estábulo, celeiro, currais, galinheiro | sede da fazenda do jogador, junto de `drawFarm` 1979 e `drawAnimals` 2039 |
| 2 | 78 | `Npcs/Criadores de Animais/Npc/Criadores de Animais.webp` | Pastor, leiteira, feno, idoso; ovelha e galinhas | ovelha (linha 1, quadros 5 a 9) e galinhas (linha 4, quadros 1 a 3) recortadas para `drawAnimals` 2039, que hoje desenha caixas com texto; pessoas ao lado do curral |
| 2 | 21 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_81b18b59a0c6e40d.png` | Pórtico, poço de oásis, bazar, tendas, torre | deserto: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 22 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_a8b2ac42664c7e22.png` | Tenda nômade, casa na rocha, adobe | deserto: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 30 | `Biomas/Floresta/Casas e Vilas/Gemini_Generated_Image_750d584103df67f2.png` | Casa na árvore, cabanas | floresta: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 120 | `Npcs/Pescadores/Casas/e07bacf1-5ab2-4be3-bb85-4441b11bd69e.webp` | Palafitas e galpão de barco | lago, praia e pântano: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 92 | `Npcs/Lenhadores/Casas/8321e513-ee71-45f9-861e-ff4c1bc9c454.webp` | Serraria e depósito de toras | floresta e tundra: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 2 | 76 | `Npcs/Cozinheiros/Npc/cb39769c-5042-41c0-9a95-c2f4cfa0aa25.webp` | Cozinheiros, garçonete, balcão | `INT.taverna` 2146: cozinheiro no caldeirão, garçonete e homem do balcão |
| 2 | 107 | `Npcs/Personagens especias de missΣes/Npc/f897c4cb-87d9-437c-ba2c-7446283ebb17.webp` | 4 personagens de missão | sem lugar no mapa hoje: exigem NPC novo ligado a `QUESTS` 2306; uso imediato possível só como retrato |
| 2 | 95 | `Npcs/Lideres de vilas/Npc/3ead4d31-bd92-415f-99cf-25167d9a3f19.webp` | 4 líderes | um por vila, sem diálogo, ao lado do centro (`poeCasas` 3415); linha 4 combina com o deserto |
| 2 | 89 | `Npcs/Guardas e Soldados/Npc/2d3ca46f-6fed-47c0-a5b1-2b6e60956569.webp` | 5 guardas | guardas parados no portão da Vila e da Safe Zone: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 80 | `Npcs/Crianças e idosos/Npc/801411bc-3652-44a2-b35c-45a3cfcd4315.webp` | 2 crianças e 2 idosos | praça das vilas: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 93 | `Npcs/Lenhadores/Npc/Gemini_Generated_Image_4e139540a551897d.png` | 4 lenhadores | floresta: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 121 | `Npcs/Pescadores/Npc/0791f343-6668-4f70-b75c-2d1b750d6bb2.webp` | 2 pescadores | lago e praia: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 70 | `Npcs/Caçadores/Npc/37f01284-d7ec-4338-a38d-7102b5cd9461.webp` | 4 caçadores | floresta e montanha: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 68 | `Npcs/Aventureiros/Npc/7449024e-3b8a-47eb-a62a-93266a02bafc.webp` | 4 aventureiros | perto das entradas de masmorra: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 130 | `Npcs/Viajantes/Npc/e1844f18-4ac6-4168-b54e-118a82ec8402.webp` | 4 viajantes | estradas entre vilas: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 82 | `Npcs/Curandeiros/Npc/Curandeiros.webp` | 4 curandeiros | `INT.santuario` 2165; herbalista (linha 3) na encantada: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 2 | 97 | `Npcs/Magos e aprendizes/Npc/304b6905-ea11-4f4a-ad83-24c466736c84.webp` | 4 magos e aprendizes | alunos em volta das três escolas (`SCHOOLS` 1744): gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 3 | 20 | `Biomas/Deserto/Casas e Vilas/Gemini_Generated_Image_568c933af72d950b.png` | Interior do deserto | só cabe quando houver interior no deserto (`INT` 2145); tapetes e lanternas já servem a `DEC` 2125 da loja |
| 3 | 74 | `Npcs/Conselheiros/Npc/37931bbf-4d6b-4a4d-96e6-89407d4beca9.webp` | 4 conselheiros | escrivão e cartógrafa em `INT.arquivo` 2149: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 3 | 62 | `Npcs/Alfaiates/Npc/fa561f29-5ae6-4d49-b5fd-766635ea0c4c.webp` | 4 alfaiates | ao lado de Sedna, na Vila: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 3 | 66 | `Npcs/Artes╞os/Npc/c59d3283-6410-459a-b592-d13ca8fc8d13.webp` | 4 artesãos | vilas: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 3 | 91 | `Npcs/Joalheiros/Npc/bd7b3d98-db8e-4f6a-8e69-1d7a3c61b678.webp` | 4 joalheiros | `INT.loja` 2158 ou vilas: gente de ambiente, sem colisão nem diálogo, no molde de `drawBicho` 3402, sorteada em `cenaVisivel` 3428 |
| 3 | 126 | `Npcs/Reis e rainhas/Npc/54c3cba0-73e4-499e-ac6a-e234eae5a4d7.webp` | Reis e rainhas | não há corte no jogo; guardar para um reino futuro |
| 3 | 125 | `Npcs/Reis e rainhas/Casas/8eacba21-2bd2-442d-bbba-8d495f198462.webp` | Castelos, catedral, palácio | castelo como marco distante sem porta (`genChunks` 3331); não há reino jogável com corte |
| 3 | 61 | `Npcs/Alfaiates/Casas/5562eaed-22ce-4a1d-acfd-aa5fc0feac2c.webp` | Casas de alfaiate | variedade para as vilas em `poeCasas` 3415; só com moradores novos, pois hoje há uma casa por morador |
| 3 | 65 | `Npcs/Artes╞os/Casas/d4c76aee-2688-44b2-82c5-01c86d0ab829.webp` | Casas de artesão | variedade para as vilas em `poeCasas` 3415; só com moradores novos, pois hoje há uma casa por morador |
| 3 | 69 | `Npcs/Caçadores/Casas/37f8713f-e6a7-4ff6-8e08-834d52a25cd2.webp` | Casas de caçador | floresta e montanha: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 3 | 73 | `Npcs/Conselheiros/Casas/1fab27fb-2a5e-4793-a9c1-70e8ce654b28.webp` | Casas de conselheiro | variedade para as vilas em `poeCasas` 3415; só com moradores novos, pois hoje há uma casa por morador |
| 3 | 75 | `Npcs/Cozinheiros/Casas/8abbf868-b992-41f4-a610-a4dfe5e9c68e.webp` | Casas de cozinheiro | variedade para as vilas em `poeCasas` 3415; só com moradores novos, pois hoje há uma casa por morador |
| 3 | 79 | `Npcs/Crianças e idosos/Casas/53d8fc7e-e30d-4fde-b2a9-7a34d4e1a334.webp` | Casa na árvore e salão com fogueira | floresta: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 3 | 81 | `Npcs/Curandeiros/Casas/7da2f5c8-8b31-4e8e-b16c-a0925a532015.webp` | Casas de curandeiro | junto do santuário da Vila ou encantada: marcos do mundo aberto em `genChunks` 3331, desenhados por `drawCasa` 3427, com colisão só na base e fora das vilas |
| 3 | 90 | `Npcs/Joalheiros/Casas/923b6cc6-46f3-44fb-bc6c-644c3a9f4d3d.webp` | Casas de joalheiro | variedade para as vilas em `poeCasas` 3415; só com moradores novos, pois hoje há uma casa por morador |

### Partes que sobram de folhas já usadas

| Folha | Sobra | Onde entra |
|---|---|---|
| Pisos dos 11 biomas | rochas de minério (3 a 4 por folha, ainda não recortadas) | veios de `drawVein` 1948 e `OPEN_NODES` 1887 |
| Pisos dos 11 biomas | itens soltos: lenha, ervas, cestas, frascos, cristais, pepitas | desenho dos materiais no chão, `drawDrops` 1031; cesta ou arbusto de frutas para "E: FRUTA (ARTE PENDENTE)", `drawVein` 1949 |
| Pisos dos 11 biomas | f1-f3 (folhas e terra) e g1-g3 (pedras de caminho; tábuas em lago, praia e pântano), já no `cenario_biomas.js` | manchas e trilhas de chão em `chaoDe` 3434 e `genChunks` 3331, sem recorte novo |
| Pisos/Planície 4fe4b859 | coisa0 e coisa1, cerca e portão, já recortados | cerca do jogador, `buildFence` 1989, hoje com texto provisório |
| Fazendeiros/Casas 85c56cb3 | 3 celeiro, 4 galinheiro, 5 estufa | fazenda do jogador, `drawFarm` 1979 e `drawAnimals` 2039 |
| Monstros/Vulcânica 6c3d9062 | elemental de fogo, quadro 8 (bola de fogo) | projétil do próprio monstro, só desenho |
| Monstros/Pântano 9d701bfe | lesma ácida, quadros 6 e 7 (jato de ácido) | cuspe da própria lesma, só desenho |
| Monstros/Deserto b1ab8e93 | verme da areia, quadros 9 e 10 (enterrado) | surgimento e recuo do verme, `MB_DEF` 3194, sem mudar comportamento |
| Monstros/Lago 135a2995 | guardião do lago, quadros 6 e 7 (coluna d'água) | preparo do golpe, `MB_DEF` 3194 |
| Ferreiros/Casas 755b9bc6 | 4 forja mestra | forja da Safe Zone, `drawForge` 896 |
| Comerciantes/Casas abef3a89 | 0 mercearia, 1 loja de armas | barraca da Safe Zone, `drawStall` 901 |
| Viajantes/Casas b3f53dbd | 1 tenda, 3 abrigo com fogueira | acampamento, `drawCamp` 906, e marcos de `genChunks` 3331 |
| Magos e aprendizes/Casas a350a177 | 1 torre de mago | marco da encantada, `genChunks` 3331 |
| Taverneiros/Npc a34b3542 | 3 chope do barril, 4 garçonete | `INT.taverna` 2146 |
| Ferreiros/Npc 2a3d8f35 e Fazendeiros/Npc 066bec44 | retratos com moldura | retrato do diálogo, `drawDlg` 1251 (`PORT`) |
| Ferreiros/Npc 2a3d8f35 | 3 aprendiz no fole | `INT.forja` 2155 |
| Tecedor 5840aae9 | linha 1, livro abrindo | conjuração do Tecedor, `conjura` 2742 |

Plantações (`drawFarm` 1979) não têm arte nestes 130 arquivos; o repo já tem `assets/sheets/recortes/cultivos`. Para `drawAnimals` 2039 também há `assets/sheets/recortes/animais`.

## Como foi verificado

- Os 130 arquivos abrem sem erro. Tamanho, modo, transparência e md5 foram medidos por script; o conteúdo foi visto em folhas de contato.
- `casas_vilas.js`, `personagens.js`, `monstros_biomas.js`, `cenario_biomas.js` e `poderes_arte.js` foram gerados de novo com os `scripts/fatiar_*.py` a partir desta pasta e saíram idênticos, byte a byte, aos de `web2d/`.
- No navegador, `drawImage` foi interceptado enquanto o mundo, as vilas, a Safe Zone, os interiores e as 6 classes eram desenhados: as 24 casas, as 60 espécies de monstro e todos os NPCs recortados foram desenhados, sem erro de página. Os 88 quadros de monstro listados como sobra (de 600) são os mesmos na leitura de `MB_DEF` e na varredura. As 42 folhas de poder carregam e desenham; o teste chamou o desenho direto, não lançou cada poder em combate.
- As peças de cenário "nunca sorteadas" vêm da leitura das listas `PISO`, `CENA` e `BICHO_BIO`; nenhuma apareceu na varredura do navegador.
- Não verificado: a integração das armas e dos chefes desta missão, e o encaixe visual das propostas acima.
