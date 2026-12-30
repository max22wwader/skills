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
| Descarte do que a rocha esconde da câmera e do sol (`Hollow.java`, `visao.js`) | mesmo quadro com e sem descarte: 141 quadros em 4 sementes e 2 dimensões, 0 pixels diferentes |
| Painel de diagnóstico em Configurações, Tela | 19 casos; desligado, não faz nada |

Mesma cena (vegetação, semente 4242, 960x540), contagens por quadro:
| | 0.17.0 | 0.18.0 antes do descarte | 0.18.0 |
|---|---|---|---|
| Triângulos | 447.541 | 493.505 | 375.621 |
| Desenhos | 688 | 708 | 520 |
| Chamadas | 2.318 | 2.379 | 1.720 |

Com a mochila aberta, a mediana do processador caiu de 52,7 para 14 ms por quadro. Os tempos têm ruído (placa simulada, máquina dividida) e serão refeitos no fechamento; as contagens não.

O descarte se desliga quando a câmera está dentro de um cubo de rocha (espectador), porque dali se enxerga através do terreno.
`macaco.js`: entradas ao acaso com semente, à procura de exceções, erros do WebGL e quadro parado.

## Defeito antigo achado durante a medição: luz errada em bordas de chunk
O teste das cópias do mundo falhava em cerca de 1 a cada 20 voltas, também na 0.17.0 (não veio das otimizações). Duas causas, reproduzidas sem servidor nem relógio:
1. Uma saliência mais alta que o chunk vizinho não recebia o céu aberto daquele lado se o vizinho tivesse chegado antes: ficava escura demais.
2. Se algo mudava enquanto um chunk estava descarregado, a luz de cor que ele havia cedido aos vizinhos continuava lá quando voltava.
Num sorteio de mundos pequenos, 60 de 955 ficavam errados; com a correção, 0 de 424.
