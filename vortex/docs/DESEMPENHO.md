# Desempenho da versão de navegador

Objetivo da 0.18.0: menos trabalho por quadro que a 0.17.0 com a mesma imagem. Não vale reduzir textura, sombra, efeito, resolução nem distância de visão.

## Como medir
`node web/src/test/navegador/desempenho.js pagina.html [cenas] [segundos]` conta por fora chamadas, desenhos, bytes, objetos vivos da placa e tempo de processador, então serve para qualquer versão. Referência: a 0.17.0 do commit `856572d`. Comparar na mesma máquina, uma página por vez, alternando a ordem.

## Primeira medição da 0.17.0
Preliminar: placa simulada por software e outros processos rodando. As contagens valem; os tempos serão refeitos com a máquina livre, e o intervalo entre quadros aqui não representa uma placa de vídeo.

| Cena | Processador por quadro (mediana / 95%) | Chamadas à placa | Desenhos | KB enviados por quadro | Objetos criados em 6 s |
|---|---|---|---|---|---|
| Vegetação | 5,2 / 19 ms | 2355 | 707 | 414 | 22 |
| Girando a câmera | 6,1 / 30 ms | 2505 | 754 | 332 | 6 |
| Explorando chunks novos | 5,2 / 19 ms | 2517 | 494 | 2116 | 2094 |
| Mochila aberta | **44 / 83 ms** | 2311 | 671 | 444 | 18 |

## O que a leitura do código mostrou
- `stream()` não é o gargalo: cria 5 lotes uma única vez, na abertura, e os reaproveita. O custo está em `fill()` e `V.batch()`, que copiam os vértices duas vezes e os reenviam a cada quadro.
- `geometry()` cria e destrói um buffer e um VAO por seção a cada malha refeita ou descarregada.
- `drawFigure()` redesenha o boneco da mochila e lê a imagem de volta da placa 11 vezes por segundo.
- Colunas distantes já são descarregadas e só seções alteradas são refeitas. Seis viagens de 600 blocos, ida e volta, terminam com os mesmos 842 buffers, 842 VAOs e 9 texturas: não há vazamento de memória gráfica nesse percurso.

## Plano, por ganho esperado
1. Boneco da mochila sem leitura de volta da placa.
2. Reaproveitar buffers e VAOs de seções descarregadas, com limite.
3. Enviar os lotes de seres sem cópias intermediárias.
4. Menos chamadas: guardar valores de shader já enviados e ordenar por programa e VAO.
5. Mapa de sombra: não redesenhar o que não mudou, só se a imagem ficar idêntica.
6. Fila de malhas: mais perto e à frente primeiro, com orçamento por quadro.
7. Seções escondidas por terreno não são desenhadas, só se não causar sumiço visível.
8. Gravar apenas o que mudou, fora do quadro.
9. Painel de diagnóstico nas configurações: quadros por segundo, tempo de desenho e de processamento, memória quando o navegador informa, chunks, seres, desenhos e estado do WebGL; desligado não custa nada.

Cada passo exige medição antes e depois e comparação de imagem. Passo sem ganho medido é desfeito.

## Ligado na 0.18.0 (navegador)
| Mudança | Como se sabe que a imagem não muda |
|---|---|
| Fila de buffers e VAOs, valores de shader enviados só quando mudam (`placa.js`) | 21 casos de teste, sem erro do WebGL |
| Lotes de seres enviados sem duas cópias; contas da câmera sem criar listas | mesmos dados, partes do navegador |
| Boneco da mochila desenhado em um retrato próprio, sem parar o processador | revisão por imagem |
| Frutas distantes e sombras com malha simples, ainda em volume | revisão por imagem |
| Descarte do que a rocha esconde da câmera e do sol (`Hollow.java`; `visao.js` na página, `Sight.java` no programa) | mesmo quadro com e sem descarte: 189 na página (5 sementes, 2 dimensões) e 12 no programa, 0 pixels diferentes. No programa, seções à vista 1504 → 878 e na sombra 4730 → 4062, somando os 12 quadros |
| Frutas finas só nas 3x3 colunas em volta do jogador, as únicas que chegam a desenhá-las | mesma regra de distância; 12 casos comparam as malhas |
| Miniatura do mundo sem parar a placa | conferida lado a lado |
| Painel de diagnóstico em Configurações, Tela | 19 casos; desligado, não faz nada |

### 0.17.0 contra 0.18.0
Semente 4242, 960x540, placa simulada por software, máquina livre, média de duas voltas alternadas de 7 s. Valores por quadro.

| Cena | Processador, mediana (ms) | Chamadas | Desenhos | Triângulos (mil) | Objetos criados em 7 s |
|---|---|---|---|---|---|
| Vegetação | 5,3 → 6,3 | 2320 → 1775 | 691 → 538 | 449 → 392 | 22 → 1 |
| Mochila aberta | 40,7 → 7,2 | 2373 → 1744 | 691 → 520 | 449 → 375 | 30 → 21 |
| Girando a câmera | 4,9 → 6,3 | 2500 → 1799 | 752 → 544 | 551 → 474 | 7 → 1 |
| Muitos animais | 6,8 → 5,2 | 2303 → 1731 | 683 → 524 | 450 → 384 | 37 → 1 |
| Chunks novos | 5,7 → 4,0 | 2743 → 1854 | 560 → 422 | 423 → 406 | 2091 → 759 |
| Aldeia | 4,5 → 3,3 | 1692 → 1185 | 479 → 341 | 350 → 334 | 38 → 1 |

O que piorou, porque a 0.18.0 tem mais coisas no mundo:
- Abertura do mundo: 4,9 → 5,1 s.
- Malha enviada ao abrir: 39 → 44 MB. Seria 68 MB se toda seção guardasse as frutas finas; só as colunas em volta do jogador as guardam.
- A mediana do processador em vegetação e giro subiu cerca de 1 ms nesta medição. No perfil de 12 s, sem a miniatura, as duas versões empatam (5,6 a 6,2 contra 5,5 a 6,3 ms).
- Num percurso fixo, os bytes de malha sobem de 1% a 26%; o tempo até o terreno assentar é o mesmo, cerca de 5 s.

Engasgo corrigido: a miniatura do mundo copiava a tela inteira a cada 9 s e parava tudo por cerca de 200 ms nesta máquina. Agora a placa reduz a imagem e entrega depois. No perfil, o trabalho médio caiu de 22 a 24 para cerca de 6 ms por quadro.

Nada disso foi medido em placa de vídeo real: quadros por segundo no seu computador só o painel de diagnóstico pode dizer.

### Núcleo (servidor), melhor de três
| Tarefa | 0.17.0 | 0.18.0 |
|---|---|---|
| Gerar um chunk | 2297 µs | 1842 µs |
| 1000 passos de colisão | 796 µs | 383 µs |
| Um caminho de criatura | 116 µs | 40 µs |
| Um tick com 200 seres | 254 µs | 166 µs |
| Gravar mundo reaberto sem mudanças | 49411 µs | 109 µs |

O mundo gerado é igual ao da 0.17.0 em 486 chunks, fora a luz corrigida.

O descarte se desliga quando a câmera está dentro de um cubo de rocha (espectador), porque dali se enxerga através do terreno.
`macaco.js`: entradas ao acaso com semente, à procura de exceções, erros do WebGL e quadro parado.

## Ligado na 0.22.0 (navegador)
| Mudança | Como se sabe que a imagem não muda |
|---|---|
| Seções dividem páginas de memória da placa (65.536 quadros cada) e são desenhadas em lotes de até 160 (`placa.js`, `WEBGL_multi_draw`). Sem o recurso, a página desenha uma a uma, como antes | o mesmo quadro feito dos dois jeitos: 0 pixels diferentes em todas as comparações (sementes 4242 e 77, qualidades 1 e 2, com e sem o recurso). 26 casos em `placa.js` e 12 na parte `lotes` |
| Fruta fina viaja sozinha: trocar de chunk não refaz mais a seção inteira (`oficina.js`) | mesma comparação e parte `frutas` |
| A linha de execução das malhas pinta só as texturas de bloco (`Textures(false)`) | os números das camadas são os mesmos |
| Ícones 3D com a mesma conta, sem criar listas | as 477 texturas e os materiais dão a mesma soma de conferência antes e depois |

### 0.17.0, 0.21.0 e 0.22.0 nas mesmas condições
Semente 4242, 960x540, placa simulada por software, máquina livre, uma página por vez, duas voltas alternadas de 6 s. Valores por quadro: 0.17.0 / 0.21.0 / 0.22.0.

| Cena | Chamadas à placa | Desenhos | Processador, mediana (ms) | KB enviados |
|---|---|---|---|---|
| Vegetação | 2349 / 1787 / **318** | 700 / 540 / **52** | 5,9 / 7,3 / 6,1 | 340 / 549 / 458 |
| Aldeia (muitas construções) | 2357 / 1759 / **330** | 700 / 532 / **56** | 7,3 / 6,2 / 5,1 | 413 / 507 / 522 |
| Muitos animais | 2346 / 1709 / **315** | 693 / 517 / **52** | 7,5 / 6,8 / 5,7 | 675 / 674 / 764 |
| Girando a câmera | 2543 / 1812 / **313** | 761 / 548 / **49** | 7,0 / 6,0 / 5,1 | 424 / 496 / 444 |
| Mochila aberta | 2394 / 1759 / **345** | 691 / 525 / **54** | 44,0 / 7,8 / 7,2 | 481 / 606 / 492 |
| Chunks novos | 2825 / 1969 / **474** | 584 / 438 / **69** | 7,1 / 4,8 / 7,0 | 2413 / 4394 / 3608 |

| | 0.17.0 | 0.21.0 | 0.22.0 |
|---|---|---|---|
| Buffers e VAOs vivos ao explorar | 945 + 945 | 1219 + 1218 | 20 + 19 |
| Objetos da placa criados em 6 s explorando | 1736 | 759 | 11 |
| Menu pronto | 0,75 s | 1,12 s | 1,09 s |
| Mundo aberto, depois do menu | 1,4 s | 1,8 s | 1,4 s |
| Terreno completo | 4,7 s | 5,6 s | 5,2 s |

Voo de 180 blocos: a malha repetida caiu de 22,8 MB (antes de separar as frutas) para 0,8 MB; na 0.17.0 era 1,6 MB.
Sessão contínua de 4 min em ida e volta por 660 blocos: memória do JavaScript parada em 42 MB; páginas entre 2 e 9, sempre de volta aos mesmos valores. Sem vazamento nesse percurso.

O que não melhorou:
- **Quadros por segundo não mudaram nesta máquina** (cerca de 3 por segundo): sem placa de vídeo, quase todo o tempo é pintar pixels, que são os mesmos. O ganho esperado é onde o processador ou o driver limita, e só pode ser confirmado em um computador com placa real, pelo painel de diagnóstico.
- O menu da 0.22.0 abria 0,35 s depois do da 0.17.0, por causa dos ícones em 3D. Na 0.22.1 eles são pintados depois que o menu aparece: 0,74 a 1,03 s na 0.17.0, 1,08 a 1,45 s na 0.22.0 e 0,81 a 1,04 s na 0.22.1 (três voltas alternadas). A parte `camadas` confere que as 477 texturas na placa são iguais às pintadas.
- A mediana do processador varia cerca de 1 ms entre voltas; diferenças desse tamanho não provam nada.
- A memória da placa é reservada em blocos de 6 MB, então pode sobrar espaço vazio.

### Abertura do mundo (0.22.2)
Do clique até poder jogar, semente 4242, visão 8, janela pequena, placa por software, quatro aberturas de cada versão alternadas: 2,25 a 2,67 s na 0.22.1 e 1,88 a 2,07 s na 0.22.2.
- Os sons de fundo eram sintetizados antes de o mundo abrir (cerca de 0,5 s). Agora esperam o terreno em volta, até 4 s.
- A placa compila os shaders no primeiro desenho. Um quadro é feito e apagado enquanto o terreno chega, e não na hora de entrar.
- Cavernas, luz, copas e paredes sem contas de 64 bits nem trabalho repetido por bloco. 1296 chunks por dimensão, em 4 sementes e nas regras 1 e 2, têm a mesma soma de conferência antes e depois.

### Imagem em lote e empates (0.23.0)
Onde duas superfícies têm exatamente a mesma profundidade, a ordem do desenho decide o ponto. Isso já acontecia uma a uma: só inverter a ordem muda até 140 valores de cor em 900 mil. O lote segue outra ordem e, em 30 quadros medidos, um teve 1 ponto diferente (7 de 255). O teste agora desenha nas duas ordens e exige que cada ponto do lote seja igual a uma delas.

### Conferência da 0.24.6
Três voltas alternadas com a 0.17.0, uma página por vez, sem placa de vídeo:

| Medida | 0.17.0 | 0.24.6 |
|---|---|---|
| Chamadas à placa por quadro | 2315 a 2476 | 312 a 352 |
| Ordens de desenho por quadro | 690 a 740 | 49 a 56 |
| Processador com a mochila aberta (mediana) | 41 a 46 ms | 6,5 a 8,8 ms |
| Processador na vegetação (mediana) | 7,1 a 8,3 ms | 6,1 a 6,9 ms |
| Do clique à imagem do mundo (quatro voltas) | 2,07 a 2,20 s | 1,93 a 2,17 s |

- Girando a câmera e na aldeia, a mediana do processador é igual dentro da variação da máquina.
- Contra a 0.23.0 não há diferença além dessa variação: as mudanças de tela da 0.24 não pesam.
- Terreno (225 chunks, quatro voltas): metade chega em 1,85 a 2,13 s, contra 2,37 a 2,53 s na 0.17.0; 95% chegam em 3,1 a 3,4 s nas duas.
- A página se declara aberta cerca de 0,1 s depois da 0.17.0, porque prepara os shaders antes; o medidor passou a informar também `imagemMs`, quando há imagem na tela.

### Memória em sessão longa (navegador)
- Repetindo por 7 minutos o mesmo passeio, com telas e Submundo: 46 a 47 MB após a coleta, com o mesmo número de objetos na placa e de elementos na página.
- Explorando 36,8 mil blocos sempre novos: a oficina fica entre 100 e 160 MB e volta a 66 MB ao regressar. A página sobe de 47 para cerca de 95 MB nos primeiros 19 mil blocos e estabiliza aí: o mapa guarda até 160 folhas prontas (42 MB) e descarta as mais antigas.

### Sugestões de fora conferidas
Uma análise que só viu o CSS da página sugeriu mudanças; cada uma foi medida no menu real, em duas voltas:

| Sugestão | Resultado |
|---|---|
| `will-change` na capa animada | sem ganho (64 e 65 contra 61 e 68 ms/s); o menu já anda a 60 quadros por segundo |
| `contain: strict` na capa e na tela do jogo | sem ganho (66 e 73 ms/s) |
| Tirar a sombra dupla do título | sem ganho claro (67 e 60 ms/s) e mudaria o visual |
| Tratar a perda da placa de vídeo | já existia: o jogo grava, reabre e volta ao mundo (parte `queda`) |
| `stream()` como gargalo | não é: cria os lotes uma vez e os reaproveita |

### Compatibilidade
Conferido no Chromium em computador, em tela de toque simulada, em janela baixa, sem armazenamento e sem `WEBGL_multi_draw`; mundos antigos abrem. Não conferido: Firefox, Safari, celular real e placa de vídeo real.

## Defeito antigo achado durante a medição: luz errada em bordas de chunk
O teste das cópias do mundo falhava em cerca de 1 a cada 20 voltas, também na 0.17.0 (não veio das otimizações). Duas causas, reproduzidas sem servidor nem relógio:
1. Uma saliência mais alta que o chunk vizinho não recebia o céu aberto daquele lado se o vizinho tivesse chegado antes: ficava escura demais.
2. Se algo mudava enquanto um chunk estava descarregado, a luz de cor que ele havia cedido aos vizinhos continuava lá quando voltava.
Num sorteio de mundos pequenos, 60 de 955 ficavam errados; com a correção, 0 de 424.

## Servidor com oito pessoas (30/12/2026)
Oito jogadores correndo para lados diferentes, visão de 8 chunks, 3099 chunks e 278 seres vivos na memória. O ciclo tem 50 ms: a mediana foi 2,5 ms e os 5% mais lentos chegaram a 7,4 ms. Não havia o que otimizar. Medida repetível: `Medidor grupo`. A geração do terreno roda à parte e não entra na conta.

## Quatro pessoas longe umas das outras e gravação no navegador (01/01/2027)
- Servidor: quatro jogadores voando por terreno novo, visão de 12 chunks, cerca de 3400 chunks na memória. Mediana de 2,7 a 2,9 ms; 1% dos ciclos passou de 25 ms e o pior chegou a 36 ms, dentro dos 50 ms. O custo dos ciclos lentos é a luz dos chunks que chegam.
- Navegador, gravação de rotina, voando por terreno novo (semente 52): parava a oficina por 24 a 65 ms; agora por 3 a 10 ms. Cada arquivo compactado nos intervalos levou até 8,5 ms, e o lote chega ao disco em 57 a 139 ms.

## Luz dos chunks que chegam (01/01/2027)
24 conjuntos de 81 chunks, metade em cada dimensão: de 300 para 216 µs por chunk na superfície e de 411 para 329 µs no Braseiro. As três cores agora andam numa passada só, e a borda do vizinho só entra na conta quando clareia alguma coisa. A luz de todas as células, também depois de 400 mudanças por conjunto, deu a mesma marca antes e depois. Abrir um mundo no navegador: mediana de 3,78 s antes e 3,70 s depois, em nove sementes, o que está dentro da variação.

## Entrada no mundo (01/01/2027)
| Medida | Antes | Depois |
|---|---|---|
| Computador, visão 12: 440 chunks no cliente (4 sementes) | 4,5 s | 1,6 s |
| O mesmo por TCP na própria máquina: limite de 8 (0.25.42) e ritmo medido (0.25.43), 3 sementes | 3,0 s | 1,9 s |
| Navegador, visão 8: todas as faces na tela (9 sementes, mediana) | 3,58 s | 2,16 s |

- A oficina do navegador passava metade da carga parada: `GameServer.stream` saía do laço ao mandar o quinto chunk do ciclo e por isso não pedia os seguintes. Agora ele segue só para pedir.
- `Connection.burst` diz quantos chunks cabem num ciclo: 5 no navegador, que desenha com a malha da oficina e não ganha com mais, 14 em TCP e até 14 em memória, menos o que o cliente ainda não tratou. Acima de 5, só com até 8 mensagens na fila.
- `Pace` (0.25.43) segue o computador do outro lado: depois de cada leva vai um `Ping`, e a resposta, que vem na ordem da fila, diz até onde ele tratou. Conta o atraso além da ida e volta normal. Simulado, visão 12: quem trata 1 chunk por ciclo via o mundo com 428 ciclos de atraso e agora fica em no máximo 30; com ida e volta de 10 ciclos, quem dá conta não perde velocidade.
- O cliente trata o que chega com teto de 4 ms por quadro, e isso não mudou.
- No menu, a oficina já monta as texturas da malha (114 ms) e faz quatro sons de fundo (cerca de 160 ms e 2 MB cada).
