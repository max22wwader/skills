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

## Defeito antigo achado durante a medição: luz errada em bordas de chunk
O teste das cópias do mundo falhava em cerca de 1 a cada 20 voltas, também na 0.17.0 (não veio das otimizações). Duas causas, reproduzidas sem servidor nem relógio:
1. Uma saliência mais alta que o chunk vizinho não recebia o céu aberto daquele lado se o vizinho tivesse chegado antes: ficava escura demais.
2. Se algo mudava enquanto um chunk estava descarregado, a luz de cor que ele havia cedido aos vizinhos continuava lá quando voltava.
Num sorteio de mundos pequenos, 60 de 955 ficavam errados; com a correção, 0 de 424.

## Servidor com oito pessoas (30/12/2026)
Oito jogadores correndo para lados diferentes, visão de 8 chunks, 3099 chunks e 278 seres vivos na memória. O ciclo tem 50 ms: a mediana foi 2,5 ms e os 5% mais lentos chegaram a 7,4 ms. Não havia o que otimizar. Medida repetível: `Medidor grupo`. A geração do terreno roda à parte e não entra na conta.
