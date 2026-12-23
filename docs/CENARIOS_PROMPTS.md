# Prompts de cenários — Aethelgard: As Cinzas da Trama

Cada cenário tem: **Spec** (regras de jogo e layout), **Prompt de arte** (para gerador de imagem) e **Prompt de implementação** (para a engine, Defold ou Godot).
Estilo-base: top-down 2D em pixel art 16-bit, câmera vista de cima levemente inclinada, paleta de cinzas e brasas com acentos dourados (Solara) e roxos (Nyxalia/Vhaelor).
Fontes de lore: `data/factions.json` (8 regiões, 5 divindades) e `data/quests.json` (QUEST_001: Kael acorda na Encosta das Cinzas e acende uma fogueira).

## Referências de Soul Knight → adaptação para Aethelgard

Usamos só ideias de design (não copiar arte, nomes ou assets).

| Soul Knight | Aethelgard |
|---|---|
| Menu: personagem em destaque, botão grande "Jogar" | Menu: Kael diante da fenda dimensional, botão "Entrar na Trama" |
| Vila/lobby seguro com NPCs, treino e jardim | **Acampamento**: safe zone com fogueira, Mira, Dorn e baú |
| Sem combate no lobby | Monstros não atacam nem entram; combate desativado |
| Portal para iniciar a partida | Fenda estável (portal) que leva ao mundo aberto |
| Salas com portas que trancam até limpar | Zonas do mundo aberto com "arenas" que travam até vencer o encontro |
| Baú, loja e upgrade entre runs | Baú do acampamento, loja da Mira, reforja do Dorn |
| Seleção de personagem/arma antes de entrar | Tela de preparo: equipar, relíquia, consumíveis |
| HUD simples: vida, energia, arma | HUD: vida, mana, fome, sede, arma equipada |

## 1. Menu principal

**Spec**
- Fundo animado: Kael de costas, olhando a fenda dimensional na Encosta das Cinzas; cinzas caindo, brasas, aurora partida no céu.
- Botões (grandes, toque e controle): **Entrar na Trama** (novo jogo/continuar), **Acampamento** (carregar último save e ir direto ao acampamento), **Opções**, **Créditos**, **Sair**.
- Música: tema melancólico com sino e harpa; efeito ao clicar: crepitar de brasa.
- Estado: sem save → "Entrar na Trama" inicia QUEST_001; com save → "Continuar".

**Prompt de arte**
```
Tela de menu principal de um RPG de ação 2D em pixel art 16-bit. Um guerreiro de capa esfarrapada, de costas, olha uma enorme fenda dimensional brilhante dourada e roxa que rasga o céu sobre uma encosta de cinzas. Cinzas e brasas caindo, aurora partida ao fundo, ilhas flutuantes distantes. Paleta: cinza-carvão, laranja brasa, dourado e roxo. Composição vertical com espaço livre à direita para os botões e o título "AETHELGARD: As Cinzas da Trama". Resolução 1920x1080, sem texto na imagem, iluminação dramática de contra-luz.
```

**Prompt de implementação**
```
Crie a cena de menu principal. Fundo em camadas com parallax (céu, fenda, encosta, Kael em primeiro plano) e partículas de cinza e brasa. Botões: Entrar na Trama (ou Continuar se existir save), Acampamento, Opções, Créditos, Sair. Navegável por toque, mouse e controle. Ao pressionar Entrar na Trama sem save, carregue QUEST_001 de data/quests.json; com save, carregue o último estado. Não coloque lógica de combate aqui.
```

## 2. Acampamento (safe zone)

**Spec**
- Local de lore: clareira protegida na borda da Encosta das Cinzas, com fogueira central (referência à QUEST_001).
- **Regras de safe zone**: monstros não atacam, não entram e não são gerados; combate, magias ofensivas e dano ficam desativados; fome e sede continuam em ritmo normal, mas a fogueira restaura vida e mana devagar.
- **Esperar**: o jogador pode ficar parado e usar "Descansar/Esperar" na fogueira para passar tempo (manhã, tarde, noite), útil para fome, sede, estados e eventos do mundo. A partir do botão "Sair do acampamento" ele entra no mundo aberto.
- Pontos interativos: fogueira (descansar), baú (guarda itens), mesa de preparo (equipar, relíquia, consumíveis), Mira Alvenor (loja), Dorn Ferrocinza (reforja, só quando a reputação permitir), portal/fenda estável (entrada no mundo aberto), placa com missões ativas.
- Transição: aviso "Você sairá do acampamento" ao cruzar o portal; confirma com pré-visualização da região de destino.

**Prompt de arte**
```
Acampamento seguro de RPG de ação em pixel art 16-bit, visto de cima (top-down). Uma clareira circular cercada por pedras rúnicas brilhantes douradas que formam uma barreira. No centro, uma fogueira grande com brasas; ao redor, tendas de pano remendado, uma bigorna portátil com forja pequena, um baú de madeira, uma mesa de mapas e uma estante de mercador. Ao fundo, uma fenda dimensional estável em formato de portal arqueado, roxo e dourado. Chão de cinza compactada e grama seca, cinzas flutuando no ar. Atmosfera calma e acolhedora, luz quente da fogueira contrastando com a noite fria. Sem personagens, sem texto, 1920x1080.
```

**Prompt de implementação**
```
Crie a cena do Acampamento (safe zone). Desative o combate: ignore dano, não gere monstros, impeça entrada de inimigos na área. Implemente a fogueira com ação "Esperar" (avança hora do dia, tick de fome e sede normal, regeneração lenta de vida e mana). Adicione pontos interativos: baú, mesa de preparo, loja (NPC_MIRA_ALVENOR), reforja (NPC_DORN_FERROCINZA, conforme reputação), placa de missões, e o portal "Sair do acampamento" com confirmação. Ao sair, salve o estado e carregue a região escolhida. Use data/ para preços e itens; nada de números fixos no código.
```

## 3. Mundo aberto (por região)

**Spec comum**
- Câmera top-down, mapa dividido em zonas conectadas; "arenas" que travam as saídas até vencer o encontro (inspiração: salas do Soul Knight); zonas livres entre arenas.
- Perigo: monstros atacam fora do acampamento; pontos de fogueira podem ser montados como mini safe zone (se `crafting` permitir).
- Cada região usa as monstros de `data/monsters.json` e missões de `data/quests.json`.

| Região (`id`) | Visual-chave | Paleta |
|---|---|---|
| REGION_ENCOSTA_DAS_CINZAS | Encosta vulcânica, cinzas, fendas | cinza, laranja |
| REGION_VALE_DOURADO | Campos, estradas, vilas | dourado, verde |
| REGION_FERROPROFUNDO | Minas, forjas, trilhos | ferro, brasa |
| REGION_PANTANO_DAS_VOZES_ESQUECIDAS | Névoa vermelha, vozes | verde-musgo, vermelho |
| REGION_AURORA_PARTIDA | Ilhas flutuantes, aurora | azul, dourado |
| REGION_CORACAO_DE_NYXALIA | Oceano, teias de luz | azul-profundo, violeta |
| REGION_SAVANA_DE_YSMARA | Savana, ciclos da natureza | ocre, verde |
| REGION_DESERTO_DE_MALAKOR | Dunas, ruínas, trevas | bege, preto, roxo |

**Prompt de arte (substitua {região} e {paleta})**
```
Mapa de exploração 2D em pixel art 16-bit visto de cima de uma região de fantasia sombria chamada {região}. Camada de chão com caminhos, vegetação e obstáculos, uma arena circular delimitada por runas no centro, entradas e saídas claras nas bordas, pontos de interesse (ruínas, baús, fogueira abandonada). Paleta {paleta}, iluminação consistente, sem personagens, sem texto, 1920x1080, tiles repetíveis de 16x16.
```

**Prompt de implementação**
```
Crie a cena da região {region_id}. Gere o mapa a partir de zonas conectadas, algumas marcadas como arena: ao entrar o jogador, as saídas fecham até vencer o encontro. Spawne monstros conforme data/monsters.json e o nível da região. Ofereça pontos de interesse (baú, fogueira mini safe zone, NPCs). Salve o progresso ao cruzar zonas e ao retornar ao acampamento.
```

## 4. Tela de transição (acampamento ↔ mundo aberto)

**Spec**
- Pré-visualização da região (nome, nível, monstros, clima).
- Resumo do preparo: vida, mana, fome, sede, arma, relíquia, consumíveis.
- Botões: **Entrar** e **Voltar ao acampamento**.

**Prompt de implementação**
```
Crie a tela de transição com pré-visualização da região, resumo do preparo e os botões Entrar e Voltar. Impeça entrada se o jogador estiver sem arma equipada ou com fome e sede críticas, avisando o motivo. Use data/ para nomes, níveis e monstros.
```

## Como usar

1. Gerar a arte com o prompt de arte e aprovar o visual.
2. Passar o prompt de implementação à engine escolhida (`defold/` ou `godot/`).
3. Qualquer fato de lore ou número fora de `data/` deve ficar marcado como **provisório**.

---

## Biomas (banco ampliado)

> **Fonte:** banco ampliado do projeto Aetherion (PR #13 do repositório; `data/npcs.json`, `spells.json`, `elements.json`, `fauna.json`). Esses arquivos ainda não estão neste branch; os ids abaixo só valem depois do merge. Tudo marcado como `provisional` no banco continua **provisório** aqui.

Substitui a tabela de 8 regiões como guia visual: 11 biomas de `fauna.json`, cada um ligado a uma ou mais regiões. Use o prompt de arte do mapa com {região} = nome do bioma.

| Bioma | Regiões | Visual | Paleta |
|---|---|---|---|
| Campo (`BIOME_CAMPO`) | Vale Dourado | campo aberto de grama dourada e trilhas de terra, cercas e flores | dourado, verde-claro |
| Bosque (`BIOME_BOSQUE`) | Vale Dourado | bosque denso de árvores altas com luz filtrada e clareiras | verde-escuro, marrom |
| Encosta vulcânica (`BIOME_ENCOSTA_VULCANICA`) | Encosta das Cinzas | encosta de rocha negra com cinzas, fendas de brasa e fumaça | cinza, laranja, preto |
| Montanha (`BIOME_MONTANHA`) | Ferroprofundo | trilhas de pedra em montanha com neve rala e minas | cinza-azulado, ferro |
| Caverna (`BIOME_CAVERNA`) | Ferroprofundo, Coração de Nyxalia | caverna úmida com cristais brilhantes e estalactites | azul-escuro, roxo |
| Lago congelado (`BIOME_LAGO_CONGELADO`) | Ferroprofundo | lago de gelo com rachaduras, neve nas margens e buracos de pesca | azul-claro, branco |
| Pântano (`BIOME_PANTANO`) | Pântano das Vozes Esquecidas | pântano de águas escuras, névoa vermelha, raízes e vagalumes | verde-musgo, vermelho |
| Ilha flutuante (`BIOME_ILHA_FLUTUANTE`) | Aurora Partida | ilhas de pedra flutuantes ligadas por pontes de luz sob aurora partida | azul, dourado, roxo |
| Oceano (`BIOME_OCEANO`) | Coração de Nyxalia | praias e águas profundas, recifes luminosos e teias de luz | azul-profundo, violeta |
| Savana (`BIOME_SAVANA`) | Savana de Ysmara | savana de grama alta ocre, árvores baixas e pedras grandes | ocre, verde-oliva |
| Deserto (`BIOME_DESERTO`) | Deserto de Malakor | dunas de areia clara com ruínas e obeliscos escuros | bege, preto, roxo |

```
Prompt de arte (bioma): mapa de exploração 2D em pixel art 16-bit visto de cima do bioma {bioma}: {visual}. Camada de chão, caminhos, obstáculos, arena circular com runas, entradas e saídas nas bordas, pontos de interesse. Paleta {paleta}, tiles repetíveis de 16x16, sem personagens e sem texto, 1920x1080.
Prompt de implementação: crie a cena do bioma {biome_id}; spawne a fauna de fauna.json e os monstros de monsters.json das regiões do bioma; mantenha zonas livres e arenas travadas.
```
