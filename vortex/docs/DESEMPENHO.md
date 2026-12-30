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

## Peças prontas, ainda não ligadas ao jogo
- `placa.js`: fila de buffers e VAOs, cache de valores de shader, retrato sem espera. Teste: `placa.js` em `web/src/test/navegador` (21 casos).
- `diagnostico.js`: painel de diagnóstico. Teste de mesmo nome (19 casos), que confere também que desligado ele não faz nada.
- `macaco.js`: entradas ao acaso com semente, à procura de exceções, erros do WebGL e quadro parado. Na 0.17.0: 349 passos em duas partidas, nenhum erro.

## Defeito antigo achado durante a medição: luz errada em bordas de chunk
O teste das cópias do mundo falhava em cerca de 1 a cada 20 voltas, também na 0.17.0 (não veio das otimizações). Duas causas, reproduzidas sem servidor nem relógio:
1. Uma saliência mais alta que o chunk vizinho não recebia o céu aberto daquele lado se o vizinho tivesse chegado antes: ficava escura demais.
2. Se algo mudava enquanto um chunk estava descarregado, a luz de cor que ele havia cedido aos vizinhos continuava lá quando voltava.
Num sorteio de mundos pequenos, 60 de 955 ficavam errados; com a correção, 0 de 424.
