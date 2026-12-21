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
