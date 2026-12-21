# Prompts de interiores de casas — Aethelgard: As Cinzas da Trama

Referência visual (imagem enviada): vista top-down inclinada (3/4) de cômodos **sem teto**, em pixel art 16-bit. Cada cômodo é um bloco recortado sobre fundo roxo-escuro vazio; vê-se o piso de cima e a face frontal das paredes dos fundos e laterais. Móveis têm contorno escuro e cores quentes (rosa, laranja, madeira), com pisos variados (madeira, xadrez azul e lilás, tapete verde) e plantas em vasos.

## Regras de jogo (spec)

- **Entrada**: ao cruzar a porta da casa, a câmera troca para o interior (corte sem teto) e o exterior some. Ao sair, volta ao mapa.
- **Safe zone**: interiores são seguros por padrão (sem monstros, combate desativado), como o acampamento. Exceção: casas marcadas como esconderijo ou masmorra em `data/quests.json`.
- **Cômodos**: cada casa é um conjunto de cômodos retangulares ligados por portas e corredores, como na referência.
- **Interativos**: cama (descansar, passa o tempo e recupera vida/mana), baú, mesa (comer/beber, reduz fome e sede), estante (livros, lore), forja ou bancada (só em casas de artesão), NPC.
- **Colisão**: paredes, móveis grandes e vasos bloqueiam; tapetes e pisos não.
- **Perspectiva**: paredes dos fundos mostram a face frontal (altura de 1 tile e meio), as laterais e a frente só aparecem como linha fina, para o jogador ver o cômodo inteiro.
- **Grade**: tiles de 16x16, cômodo mínimo 6x5 tiles, porta de 2 tiles.

## Prompt de arte — molde geral

```
Interior de casa de RPG 2D em pixel art 16-bit, visto de cima em perspectiva inclinada (top-down 3/4), SEM TETO (corte tipo casa de bonecas). Cômodos retangulares conectados por portas e corredores, recortados sobre fundo roxo-escuro vazio. Paredes dos fundos mostram a face frontal com janelas, quadros e estantes; paredes laterais e frontal só como linha fina para não bloquear a visão. Contornos escuros nos móveis, paleta quente: madeira, rosa-claro, laranja, azul-acinzentado e lilás, com acentos dourados. Pisos variados: madeira, xadrez, tapete. Móveis: {lista_de_móveis}. Atmosfera {clima}. Sem personagens, sem texto, tiles repetíveis de 16x16, resolução 1920x1080.
```

## Variações por tipo de casa

| Tipo | Móveis | Clima | Região sugerida |
|---|---|---|---|
| Casa de aldeão | cama, mesa, cadeiras, fogão, vasos, baú | simples, acolhedora | Vale Dourado |
| Loja da Mira | balcão, estantes de mercadoria, balança, sacos, caixas de ouro | organizada, dourada | Vale Dourado |
| Forja do Dorn | bigorna, forja, rack de armas, barris, fuligem no chão | quente, fuligem, brasas | Ferroprofundo |
| Biblioteca da Ysolde | estantes altas, mesas de leitura, mapas, globo, velas | silenciosa, pedra viva | Biblioteca de Pedra Viva |
| Capela do Culto da Aurora | altar de Solara, bancos, vitrais dourados | luminosa, sagrada | Culto da Aurora |
| Esconderijo dos Assassinos | mesa de mapas, adagas, cortinas, alçapão | sombria, vermelha e roxa | Vale Dourado |
| Casa abandonada | móveis quebrados, teias, cinzas, baú trancado | sombria, empoeirada | qualquer região |

### Exemplos prontos

**Casa de aldeão (dois cômodos, quarto e sala)**
```
Interior de casa de aldeão em pixel art 16-bit, visão top-down 3/4 sem teto. Dois cômodos: quarto pequeno com cama de casal azul e uma cômoda, e sala maior com mesa de madeira, quatro cadeiras, fogão de pedra, estante de panelas e um vaso de planta. Piso de madeira clara, tapete redondo laranja. Paredes rosa-queimado com janelas e quadros. Fundo roxo-escuro vazio. Contornos escuros, paleta quente, 1920x1080, sem personagens.
```

**Loja da Mira Alvenor**
```
Interior de loja de mercador em pixel art 16-bit, top-down 3/4 sem teto. Balcão longo de madeira escura com balança e caixa de moedas, estantes cheias de frascos, sacos de grãos e caixotes, uma mesa de contratos com selo dourado, piso xadrez azul e lilás, tapete vermelho na entrada. Janelas com luz quente. Fundo roxo-escuro vazio, 1920x1080, sem personagens.
```

**Forja do Dorn Ferrocinza**
```
Interior de forja anã em pixel art 16-bit, top-down 3/4 sem teto. Bigorna central, forja de pedra com brasas, rack de armas partidas e fragmentos de relíquias, barris de água, fuligem no chão de pedra escura, vigas de madeira queimada nas paredes. Paleta: ferro, laranja brasa, marrom. Fundo roxo-escuro vazio, 1920x1080, sem personagens.
```

## Prompt de implementação

```
Crie o sistema de interiores. Ao cruzar a porta de uma casa, troque para a cena interior em visão top-down 3/4 sem teto, com os cômodos recortados sobre fundo vazio e a câmera centralizada no cômodo atual (transição suave entre cômodos pelas portas). Defina o interior como safe zone (sem monstros, combate desativado), exceto quando marcado como perigoso em data/. Implemente objetos interativos: cama (Descansar: avança o tempo e recupera vida e mana), baú (guardar e pegar itens), mesa (comer e beber, reduz fome e sede), estante (ler lore), NPC residente. Camada de colisão para paredes e móveis grandes; tapetes e pisos não bloqueiam. Ao sair, salve o estado e retorne ao mapa na posição da porta. Preços, itens e NPCs vêm de data/, nunca fixos no código.
```

## Como usar

1. Escolha o tipo de casa na tabela e preencha `{lista_de_móveis}` e `{clima}` no molde (ou use um exemplo pronto).
2. Gere a arte e aprove; mantenha a paleta quente da referência.
3. Passe o prompt de implementação à engine (`defold/` ou `godot/`).
4. Qualquer fato de lore fora de `data/` deve ficar marcado como **provisório**.

---

## Estruturas do mundo (banco ampliado)

> **Fonte:** `structures.json` do projeto Aetherion (PR #13; ainda não está neste branch, os ids só valem após o merge). Toda a lista está marcada como **provisória** no banco.

Regra de safe zone: estrutura **sem monstros** em `monsters` é segura (como o acampamento); com monstros listados é **perigosa** e o combate fica ativo. O prompt de implementação do início deste arquivo continua valendo; as estruturas só trocam os dados.

### Estruturas com interior

| Estrutura | Região | NPCs | Monstros | Segura? |
|---|---|---|---|---|
| Vilarejo da Espiga Dourada | Vale Dourado | Helda Brandt, Cabo Renan, Irmã Celeste | — | sim |
| Estalagem do Caminho Dourado | Vale Dourado | Oswin Pardal, Sombra, Silas Tinta-Preta | — | sim |
| Aprisco do Rebanho | Vale Dourado | Berta, a Pastora | Lobo-de-Cinza | não |
| Torre de Vigia da Encosta | Encosta das Cinzas | Elda Falcão | Oni da Encosta | não |
| Acampamento de Caça | Encosta das Cinzas | Tobias Cinzeiro | Lobo-de-Cinza | não |
| Forja do Fundo | Ferroprofundo | Bruno Malhador | — | sim |
| Mina Abandonada de Ferroprofundo | Ferroprofundo | Kora Pedrasseca | Smilodon-de-Ferro | não |
| Cabana do Herbolário | Pântano das Vozes Esquecidas | Juno Folhaverde | Boitatá | não |
| Ermida da Aurora | Aurora Partida | Auren, o Ermitão | — | sim |
| Fortaleza dos Cavaleiros Partidos | Coração de Nyxalia | — | Vhaelor, o Rei Partido | não |
| Recife Submerso | Coração de Nyxalia | Thalassa Fundo-Azul | Kraken Jovem | não |
| Templo de Pedra Maia | Savana de Ysmara | Anselmo Glifo | Lagarto-de-Pedra | não |
| Acampamento dos Domadores | Savana de Ysmara | Nayara Passo-Leve | — | sim |
| Oásis do Caravaneiro | Deserto de Malakor | Kamal ibn Sael | — | sim |
| Tumba de Anúbis | Deserto de Malakor | Amenhet, o Guardião | Chacal de Anúbis | não |

#### Vilarejo da Espiga Dourada (`STRUCT_VILAREJO_ESPIGA_DOURADA`)
Centro do comércio local; ponto de leilão (acesso Visitante da Guilda dos Mercadores). Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Casas de aldeões, uma casa de leilão e uma enfermaria do Culto, em vários cômodos ligados por ruas. Móveis e objetos: mesa de leilão, balcões, camas de enfermaria, estantes, barris. Paleta: madeira, pedra, dourado. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_VILAREJO_ESPIGA_DOURADA de data/structures.json (NPCs: NPC_HELDA_COMERCIANTE, NPC_RENAN_GUARDA, NPC_CELESTE_CURANDEIRA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Estalagem do Caminho Dourado (`STRUCT_ESTALAGEM_DO_CAMINHO`)
Pousada (SERVICE_INN); rumores correm à noite. Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Salão de taverna com balcão, lareira, mesas longas e quartos no andar de cima, cantos escuros para informantes. Móveis e objetos: balcão, barris, lareira, mesas, camas de quarto. Paleta: madeira escura, laranja quente. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_ESTALAGEM_DO_CAMINHO de data/structures.json (NPCs: NPC_OSWIN_TAVERNEIRO, NPC_SOMBRA_INFORMANTE, NPC_SILAS_CONTRABANDISTA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Aprisco do Rebanho (`STRUCT_APRISCO_DO_REBANHO`)
Cerca baixa; os Lobos-de-Cinza rondam à noite (QUEST_002). Perigosa: monstros ativos (Lobo-de-Cinza).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Galpão de pastor com palha, cercados internos, ferramentas e um lampião. Móveis e objetos: palha, comedouros, cercas internas, lampião, ferramentas. Paleta: madeira clara, palha, âmbar. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_APRISCO_DO_REBANHO de data/structures.json (NPCs: NPC_BERTA_PASTORA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Torre de Vigia da Encosta (`STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA`)
Posto do Véu Dourado; avista fumaça de fendas. Perigosa: monstros ativos (Oni da Encosta).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Torre de pedra de 3 andares em corte, escada em espiral, posto de vigia com mapa e luneta no topo. Móveis e objetos: mesa de mapas, beliche, luneta, escada, armas na parede. Paleta: pedra cinza, azul-aço, dourado. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_TORRE_DE_VIGIA_DA_ENCOSTA de data/structures.json (NPCs: NPC_ELDA_VIGIA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Acampamento de Caça (`STRUCT_ACAMPAMENTO_DO_CACADOR`)
Peles curtidas e armadilhas. Perigosa: monstros ativos (Lobo-de-Cinza).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Tenda de couro com peles penduradas, armadilhas, mesa de esfolar e fogueira central. Móveis e objetos: peles, armadilhas, mesa de corte, baú, fogueira. Paleta: couro marrom, vermelho-escuro. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_ACAMPAMENTO_DO_CACADOR de data/structures.json (NPCs: NPC_TOBIAS_CACADOR). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Forja do Fundo (`STRUCT_FORJA_DO_FUNDO`)
Oficina da Forja Errante (SERVICE_REPAIR). Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Oficina de ferreiro com bigorna, forja, rack de armas, tanque de têmpera e bancada de reparo. Móveis e objetos: bigorna, forja, tanque, rack de armas, barris de minério. Paleta: pedra escura, ferro, laranja brasa. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_FORJA_DO_FUNDO de data/structures.json (NPCs: NPC_BRUNO_FERREIRO). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Mina Abandonada de Ferroprofundo (`STRUCT_MINA_ABANDONADA`)
Galerias que podem desabar sob vibração forte (Som/Terra). Perigosa: monstros ativos (Smilodon-de-Ferro).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Galerias em corte com trilhos, vigas escoradas, vagonetes, filões de minério e túneis que desabam. Móveis e objetos: trilhos, vagonetes, vigas, picaretas, lampiões. Paleta: cinza, marrom, azul-cristal. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_MINA_ABANDONADA de data/structures.json (NPCs: NPC_KORA_MINERADORA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Cabana do Herbolário (`STRUCT_CABANA_DO_HERBOLARIO`)
Palafita no Pântano; vagalumes marcam a trilha segura. Perigosa: monstros ativos (Boitatá).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Palafita de madeira úmida sobre o brejo, estantes de ervas, caldeirão, frascos e antídotos, vagalumes na janela. Móveis e objetos: caldeirão, estantes de ervas, frascos, cama, rede. Paleta: madeira esverdeada, verde, âmbar. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_CABANA_DO_HERBOLARIO de data/structures.json (NPCs: NPC_JUNO_HERBOLARIO). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Ermida da Aurora (`STRUCT_ERMIDA_DA_AURORA`)
Abrigo de peregrinos com lago suspenso. Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Abrigo de peregrinos em pedra clara com altar simples, esteiras e lago suspenso no pátio. Móveis e objetos: altar, esteiras, lago suspenso, velas. Paleta: pedra clara, azul, dourado. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_ERMIDA_DA_AURORA de data/structures.json (NPCs: NPC_AUREN_ERMITAO). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Fortaleza dos Cavaleiros Partidos (`STRUCT_FORTALEZA_PARTIDA`)
Cenário do confronto final (QUEST_014). Perigosa: monstros ativos (Vhaelor, o Rei Partido).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Salão do trono em ruínas com pilares rachados, braseiros e trono partido; sala de chefe grande. Móveis e objetos: trono quebrado, pilares, braseiros, estandartes rasgados. Paleta: pedra negra, vermelho, roxo. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_FORTALEZA_PARTIDA de data/structures.json (NPCs: nenhum). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Recife Submerso (`STRUCT_RECIFE_SUBMERSO`)
Exige controle de oxigênio (QUEST_012). Perigosa: monstros ativos (Kraken Jovem).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Galerias de recife em corte, subaquáticas, corais luminosos, bolhas de oxigênio e túneis. Móveis e objetos: corais, bolsões de ar, algas, tesouros. Paleta: azul-profundo, coral, violeta. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_RECIFE_SUBMERSO de data/structures.json (NPCs: NPC_THALASSA_MERGULHADORA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Templo de Pedra Maia (`STRUCT_TEMPLO_DE_PEDRA_MAIA`)
Inscrições mencionadas em QUEST_017. Perigosa: monstros ativos (Lagarto-de-Pedra).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Templo de pedra inscrita em corte, pirâmide com câmaras, glifos nas paredes e altar central. Móveis e objetos: altar, glifos, estátuas, mesa de estudo. Paleta: pedra amarelada, verde, ocre. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_TEMPLO_DE_PEDRA_MAIA de data/structures.json (NPCs: NPC_ANSELMO_ESTUDIOSO). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Acampamento dos Domadores (`STRUCT_ACAMPAMENTO_DOS_DOMADORES`)
Cercado para estudar e adestrar a fauna. Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Tendas de couro e cercados de adestramento com selas e comedouros. Móveis e objetos: cercados, selas, comedouros, mesa de estudo, baú. Paleta: couro, ocre, verde. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_ACAMPAMENTO_DOS_DOMADORES de data/structures.json (NPCs: NPC_NAYARA_RASTREADORA). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Oásis do Caravaneiro (`STRUCT_OASIS_DO_CARAVANEIRO`)
Ponto de partida de caravanas (SERVICE_CARAVAN). Safe zone: sem combate.

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Tendas de tecido em torno de um poço com tapetes, caixas de frete e camelos amarrados. Móveis e objetos: tapetes, caixas de frete, poço, balcão de caravana. Paleta: bege, vermelho, azul-turquesa. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_OASIS_DO_CARAVANEIRO de data/structures.json (NPCs: NPC_KAMAL_CARAVANEIRO). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

#### Tumba de Anúbis (`STRUCT_TUMBA_DE_ANUBIS`)
Santuário a Malakor; chacais guardam o interior. Perigosa: monstros ativos (Chacal de Anúbis).

```
Arte: Interior em pixel art 16-bit, top-down 3/4, SEM TETO (corte tipo casa de bonecas), fundo roxo-escuro vazio. Tumba de arenito em corte, corredores com hieróglifos, câmara de sarcófago e altar a Malakor. Móveis e objetos: sarcófagos, altar, hieróglifos, urnas, estátuas de chacal. Paleta: arenito, preto, dourado, roxo. Contorno escuro, tiles de 16x16, sem personagens e sem texto, 1920x1080.
Implementação: use o prompt de implementação de interiores; carregue a estrutura STRUCT_TUMBA_DE_ANUBIS de data/structures.json (NPCs: NPC_AMENHET_SACERDOTE). Rotina dos NPCs de data/npcs.json: manhã, tarde, noite e chuva decidem em qual estrutura o NPC está.
```

### Estruturas sem interior (só exterior)

| Estrutura | Uso |
|---|---|
| Monólito Partido do Bosque Sagrado (`STRUCT_MONOLITO_DO_BOSQUE`) | Ligado a QUEST_004 (símbolo de luz e sombra). |
| Fogueira da Encosta (`STRUCT_FOGUEIRA_DA_ENCOSTA`) | Descanso: ponto de aquecimento (temperatura) e cozinha; apaga com chuva forte ou Água. |
| Lago Congelado de Ferroprofundo (`STRUCT_LAGO_CONGELADO`) | Gelo quebra com fogo ou som; peixes presos quando congelado. |
| Ponte de Cordas do Brejo (`STRUCT_PONTE_DE_CORDAS_DO_BREJO`) | Liga duas ilhotas; cede sob peso acima do limite. |
| Ruínas Flutuantes da Trama (`STRUCT_RUINA_FLUTUANTE`) | Palco do Espectro da Aurora (evento mundial). |

Use o prompt de arte de região/bioma de `CENARIOS_PROMPTS.md` para esses locais; a fogueira usa o ponto de descanso do acampamento (aquece, cozinha e apaga com chuva forte ou Água).

### Construções mágicas (visual)

Criadas por magias (ex.: SPELL_005, SPELL_017); limites de massa, duração e mana são provisórios e ainda não executados pelo motor.

| Construção | Tipo | Magia | Grau mín. | Duração | HP | Fraca a |
|---|---|---|---|---|---|---|
| Barreira de Terra | barreira | SPELL_005 | 2 | 45s | 400 | ELEM_WATER, ELEM_SOUND |
| Barreira de Obsidiana | barreira | SPELL_005 | 3 | 60s | 1200 | ELEM_SOUND |
| Escada de Gelo | escada | SPELL_015 | 3 | 30s | 150 | ELEM_FIRE, ELEM_SOUND |
| Ponte de Gelo | ponte | SPELL_003 | 2 | 40s | 200 | ELEM_FIRE, ELEM_SOUND |
| Ponte de Cristal | ponte | SPELL_028 | 3 | 90s | 500 | ELEM_SOUND |
| Pilar de Terra | pilar | SPELL_017 | 4 | 60s | 800 | ELEM_WATER, ELEM_SOUND |
| Parede de Raízes | parede_de_raizes | SPELL_007 | 2 | 35s | 250 | ELEM_FIRE |
| Parede de Raízes Ancestrais | parede_de_raizes | SPELL_007 | 4 | 75s | 900 | ELEM_FIRE |

```
Prompt de arte: construção mágica 2D em pixel art 16-bit, top-down 3/4, spritesheet de 3 estados (surgindo, estável, desmoronando/derretendo), fundo transparente, material {material} conforme a magia (obsidiana, gelo, cristal, terra, raízes), brilho sutil do elemento.
Prompt de implementação: ao concluir o lançamento da magia {spell_id}, crie a construção {id} com HP e duração de data/structures.json; ela bloqueia passagem ou sustenta peso, some ao fim da duração e quebra com os elementos em weak_to.
```
