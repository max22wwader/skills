# Arquitetura

```
client ──► core ◄── server
  ▲          ▲
  └── web ───┘
```

| Módulo | Conteúdo | Depende de |
|---|---|---|
| `core` | mundo, geração, itens, entidades, regras, rede, salvamento e o servidor do jogo | só do Java |
| `client` | janela, vídeo, som, entrada e interface | `core`, LWJGL |
| `server` | servidor dedicado e gerador do mundo de exemplo | `core` |
| `web` | o jogo em um arquivo HTML: `core` e parte de `client` compilados para JavaScript | `core`, fontes de `client`, TeaVM |

## Onde fica cada parte
| Assunto | Lugar |
|---|---|
| Blocos, chunks, luz, colisão | `core/world` |
| Terreno, cavernas, estruturas, portais | `core/gen` |
| Itens, inventário, receitas, drops | `core/item` |
| Animais, monstros, chefes, caminhos | `core/entity` |
| Dano e efeitos | `core/combat` |
| Habilidades, missões, conquistas | `core/rpg` |
| Pacotes e conexão | `core/net` |
| Arquivos do mundo | `core/save` |
| Laço do jogo, ações, comandos, rede local | `core/server` |
| OpenGL (único lugar) | `client/engine` |
| Malhas, luz, sombras, água, céu, modelos | `client/render` |
| Som e música | `client/audio` |
| Teclado, mouse, controle | `client/input` |
| Menus, HUD, inventário | `client/ui` |
| Mundo visto pelo cliente, movimento, partículas | `client/world` |
| Frutas e mudas; acampamento | `core/world/Fruit`; `core/server` |
| Aparência, galeria e lista de conquistas, para o programa e a página | `client/world/Wardrobe` |
| O que a rocha esconde | `client/render/Hollow`, `Sight`, `web/.../visao.js` |
| Página: servidor em segundo plano (`Host`), jogador (`Guest`), tela (`jogo.js`) | `web` |
| Mapa gravado, minimapa, caverna ao redor | `client/map`; `Shelf` diz onde gravar |

## Regras de projeto
- **O servidor sempre manda.** Jogar sozinho usa o mesmo servidor, no mesmo processo, ligado por `Connection.pair()`. Rede local e servidor dedicado usam `TcpConnection`. Há um só caminho de código. No navegador o servidor roda em um Web Worker e os pacotes passam como bytes.
- **Uma linha de execução é dona do mundo.** O servidor roda a 20 ciclos por segundo. Geração e gravação ocorrem em outras linhas e voltam por fila (`server.run`).
- **O cliente pede, o servidor decide.** O movimento é previsto no cliente e conferido no servidor por um orçamento de distância. Quebra, alcance, dano e inventário são validados. Itens têm uma única cópia, a do servidor.
- **Só o pacote `engine` conhece OpenGL.** Um teste impede exceções.

## Mundo
- Chunk de 16×256×16 que guarda na memória só as faixas de 16 blocos em uso (`world/Chunk`); mapa por `ChunkPos`; contas de coordenadas em `long` em `world/coords`;
- Camadas em `world/Layer`: base 0–4, profundo 5–39, intermediário 40–63, superfície 64–140, picos 141–200, céu até 255. Mar em 64.
- Cavernas em `world/gen/CaveGenerator`: ruído 3D em malha 4×4×4 alinhada ao mundo; cada chunk calcula a mesma borda que o vizinho.
- Gravação em `save/SaveStore`: GZIP com CRC, `.tmp` e troca atômica, `.bak` da versão anterior. Só chunks alterados vão a disco; os outros renascem da semente. `save/Migration` converte o formato 1.
- Desenho sempre relativo à câmera: cada seção recebe `origem do chunk − câmera` em `double`, então não há tremor longe da origem.
- Bloco: cada bloco é um `short` com espécie e estado.
- Luz em quatro canais: céu, vermelho, verde e azul, propagada por preenchimento.
- Duas dimensões. O Submundo do Braseiro usa escala 1:4.
- Geração determinística pela semente: o relevo de um chunk não depende da ordem de visita. Estruturas ficam em `Sites`, uma grade que se consulta sem gerar o terreno.

## Salvamento
Cada arquivo leva identificação, tamanho e CRC32. A gravação vai para um temporário, a versão atual vira `.bak` e o temporário assume o nome. Arquivo danificado é restaurado do `.bak` e guardado como `.corrompido`. `sessao.lock` impede dois processos no mesmo mundo. Cada gravação do mundo é conjunta: primeiro todos os temporários, depois a lista `troca.dat`, então as trocas. Se o programa cair no meio, a abertura seguinte termina a lista ou, sem ela, fica com o que havia. Pedaços alterados que saem da memória esperam por essa gravação (`ServerWorld.held`), para nunca irem ao disco sem a mochila e os seres do mesmo instante.

## Rede
- TCP 27420 para o jogo; UDP 27421 para anunciar mundos.
- Pacotes são `record`s com leitura limitada em tamanho; valor inválido encerra só aquela conexão.
- Cada jogador tem um par de chaves Ed25519 (`Identity`). Na entrada o servidor sorteia um número e o cliente devolve a assinatura; o nome fica preso à chave pública de quem o usou primeiro.
- Quem reconecta com a mesma chave assume a sessão anterior, sem duplicar o personagem.

## Canoa
`Hull` é a física do casco, no núcleo. Vazia, o servidor simula; ocupada, o cliente prevê e envia posição (`Move`) e rumo (`Row`), e o servidor confere velocidade e colisão como faz a pé. `Mount` avisa quem embarcou ou desceu.

## Quadro
1. Malhas novas entram aos poucos, dentro de um tempo máximo por quadro.
2. Sombras do sol ou da lua.
3. Opacos e criaturas, com as luzes dinâmicas mais próximas, gravando também normal e aspereza; depois o céu. A luz da mão parte da posição do item.
4. Meia resolução: oclusão e luz rebatida. Composição com sombra de contato e reflexo de superfícies molhadas ou lisas.
5. Água com cópia da cena para reflexo, refração e cáusticas.
6. Partículas, poeira da GPU e raios volumétricos em meia resolução.
7. Mão, desfoque de movimento, brilho, exposição, curva fílmica, correção de cor e FXAA.

`Materials` calcula os mapas de material a partir das texturas ao abrir o jogo. O canal alfa da cena guarda quanto da cor veio direto do sol.

Cada etapa cara tem chave própria em `Quality`.
