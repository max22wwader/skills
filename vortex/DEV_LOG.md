# Diário de desenvolvimento

## 2026-12-30: o mundo em lote no navegador (0.22.0)
- As seções passaram a dividir poucas páginas de memória da placa. O lote só vale se a imagem for idêntica, então a página sabe desenhar o mesmo quadro dos dois jeitos e comparar pixel a pixel (`VORTEX.lots()`).
- Medir bytes por quadro mostrou uma regressão antiga: ao trocar de chunk, a coluna inteira era refeita só para trocar as frutas finas. Agora elas viajam sozinhas.
- Corrigir as árvores cortadas mudava o terreno de mundos existentes, e o teste de terreno idêntico acusou. Em vez de mudar o teste, cada mundo passou a guardar a regra com que nasceu.

## 2026-12-30: jogar em grupo (0.21.0)
- Um teste conta cada item enquanto quatro jogadores agem ao acaso. Ele achou uma duplicação real: a travessia de portal é marcada para o tick seguinte, e quem saía do mundo nesse intervalo voltava como cópia.
- Ida e volta do Braseiro: o deslocamento de lá vale quatro vezes aqui, então procurar o portal mais próximo não bastava. Cada jogador guarda o par que usou.
- Nos testes, `vortex.estrito=sim` faz um erro inesperado parar tudo; no jogo, ele só tira quem o causou.

## 2026-12-30: marcos de viagem e regiões no mapa (0.20.0)
- Cada jogador guarda os marcos que tocou; o bloco é conferido só na hora da viagem, então não há lista global para manter em dia.
- A folha do mapa ganhou 256 bytes com o bioma de cada chunk (formato VXM2). O VXM1 ainda é lido, sem biomas. Uma versão anterior à 0.20.0 ignora folhas novas e as redesenha.
- Um teste de queda falhava às vezes porque a capivara andava para o piso vizinho. Investigar mostrou um defeito real na beirada das folhas.

## 2026-12-30: árvore que tomba, boiar, embornal (0.19.0)
- `Timber` escolhe troncos e folhas de uma árvore; o servidor quebra em silêncio e manda um efeito, e o cliente anima com `Treefall`. Cada folha segue o tronco mais perto, senão a copa ficava presa na vizinha.
- `Sight` faz no programa de computador o descarte que `visao.js` faz na página; `VideoTest` compara os quadros com e sem.
- O embornal guarda no jogador, não no item: item com conteúdo próprio exigiria mudar pilhas, rede e gravação, e abriria caminho para duplicação. Um teste faz 1.200 cliques ao acaso e confere que nada some.
- O protocolo subiu para 9 só porque há item novo na tabela.

## 2026-12-30: frutas, aparência, conquistas, acampamento e desempenho (0.18.0)
- Feita em três frentes separadas por arquivo (jogo, visual e telas, desempenho) e juntada depois.
- Fruta é bloco com fase no estado; colhida, vira item com física. As regras ficam em `world/Fruit`, os modelos em `render/Solids`. Longe e na sombra usa malha simples, ainda em volume.
- O editor e as conquistas têm uma só lógica (`Wardrobe`, no cliente), usada pelo programa e pela página. O prêmio é deduzido das conquistas feitas, então não há como receber em dobro.
- `Hollow` calcula, por seção, quais faces se ligam por espaço aberto; `visao.js` parte da câmera e do sol e desenha só o alcançável. `VORTEX.same()` compara o quadro com e sem descarte. Na câmera dentro da rocha ele se desliga, porque dali se enxerga através do terreno.
- `World` guarda os chunks em uma grade; ficou volátil porque as malhas são montadas em outras linhas.
- Defeito que o Java não mostrava: remover chunks durante a volta do mapa lança erro no navegador. `unload` percorre uma cópia.
- O teste das cópias do mundo falhava às vezes por um defeito real de luz, anterior a esta versão: `pull` só olhava até a altura dos vizinhos. Virou `LightTest`.

## 2026-12-30: grade de criação e cenas (0.17.0)
- O desenho de cada receita fica em `Recipes`; `match` compara em qualquer canto e espelhado. Receita com pilha maior que nove itens usa mais de um por casa. Os 166 preços antigos não mudaram. O teste confere que nenhum desenho forma outra receita.
- A grade é do servidor (área de clique 2), então vale para programa, página e rede. É gravada como `grade`; os itens conhecidos, como `vistos`. Mundo antigo abre sem esses campos.
- As cenas ficam em `Cine`, só no cliente. O servidor continua decidindo morte e sono; o corpo deitado reaproveita o modelo do jogador.
- Em máquina com poucos quadros por segundo o amanhecer do servidor pode chegar antes do fim da animação de deitar; a cena passa direto ao despertar.

## 2026-12-30: interface do navegador (0.16.0)
- Troca de teclas na origem: cada ação tem um código fixo (o da tecla padrão) e `unmap` traduz a tecla apertada. O resto do código não mudou.
- `Scene.figure` desenha o personagem no mesmo formato dos seres; a página o pinta na cena, copia para a mochila e o quadro seguinte apaga.
- A paisagem da abertura (`web/src/main/pagina/capa.jpg`) foi fotografada no motor: semente 23, vila à beira d'água, com um trapiche montado para a foto.
- `HostTest` do vulto dependia da sorte: o viajante começa com uma tocha na mão e o vulto foge dela. O teste agora guarda a tocha.

## 2026-12-30: volume dos sons (0.15.0)

Sem poder ouvir, o ajuste foi por medida: volume com curva A no décimo de segundo mais forte de cada som (`Synth.loudness`). Havia 27 dB entre o mais alto e o mais baixo sem relação com o papel de cada um. `SoundForge.level` passou a dizer o volume de cada som e `Synth.loud` leva a receita até lá. O teste `somSaudavel` aceita até 3 dB de desvio. Falta alguém confirmar de ouvido.

## 2026-12-30: caça a defeitos por invariantes (0.15.0)

Em vez de testar função por função, um jogo automático repete ações ao acaso e confere o que nunca pode deixar de ser verdade. Virou `HuntTest`.

| Verificação | Resultado |
|---|---|
| Soma de cada item com dois jogadores mexendo nos mesmos baús, morrendo e largando coisas | nada some nem se multiplica |
| Voltas de receitas e trocas | duas davam lucro sem fim: corrigidas |
| Mundo do cliente e do disco contra o do servidor, bloco e luz | iguais |
| Luz atualizada aos poucos contra a calculada do zero, 3000 mudanças em 4 sementes | iguais |
| Cliente real andando 36 mil passos em 4 mundos | nenhuma correção de posição indevida |
| Dois dias e meio numa aldeia, 3 sementes | moradores vivos, memória estável em 26 MB, cerca de 0,15 ms por passo |

## 2026-12-30: combate, encomendas, construções e mapa no navegador (0.14.0)

**Combate, medido:** jogador automático parado num só lugar por uma noite inteira (500 s), soma de três sementes, fome e sede cheias, sem perder itens ao morrer.

| Situação | Fácil | Normal | Difícil |
|---|---|---|---|
| Antes, sem arma | 195 mortes | 231 | 268 |
| Depois, sem arma | 21 | 24 | 41 |
| Depois, facão de madeira | 8 | 25 | 28 |
| Depois, facão de ferro | 0 | 4 | 16 |

É um pior caso: o robô não foge, não ergue abrigo e não usa luz nem escudo. Falta o julgamento de jogadores reais.

**Cercas:** nenhum teste antigo prendia bichos num curral, por isso o defeito da 0.13.0 passou. Agora há oito casos.

**Custo das construções:** gerar um chunk passou de 1,82 para 1,92 ms, em média.

**Mapa no navegador:** a mesma classe do programa. Só o lugar de gravar mudou: `Shelf`, com uma pasta no computador e o banco da página no navegador.

## 2026-12-29: jogo completo no navegador e shaders mais leves (0.13.0)

**Como funciona:** o mesmo `GameServer` do programa roda em segundo plano na página; a tela usa a mesma `Session` e a mesma `Scene`. Os dois conversam com os pacotes do jogo. Para isso o núcleo ganhou três separações: `Vault` (onde gravar), `Door` (quem entra) e `Dirty` (o que redesenhar).

**Defeito antigo achado pelos testes da página:** o salto das criaturas subia 0,93 bloco. Passou a 1,11.

**Shaders, medidos na página em 960x540 com vídeo por software, mesmo quadro, em ms:**

| Passe | Antes | Depois |
|---|---|---|
| Céu com nuvens | 174 | 143 |
| Água | 126 | 110 |
| Mapa de sombras, média por quadro | 323 | 159 |
| Quadro no lago | 823 | 621 |
| Quadro olhando o céu | 532 | 365 |

Em placa de vídeo real a proporção será outra; não foi medida.

**Decisões sobre as sugestões recebidas**
- Nuvens com 8 passos deixavam um pontilhado nas bordas: ficou em 10, com a oitava fina sumindo aos poucos na distância.
- Reflexo com 12 passos e fator 1,38 alcançaria 43 blocos em vez de 125: ficou em 14 passos com passo inicial maior, 118 blocos. Some entre 60 e 75 blocos da câmera.
- Trocar `pow(x, 5)` por multiplicações não deu ganho mensurável aqui; foi mantido por não alterar a imagem.
- `shadow()` já calculava o ângulo uma vez e já saía cedo fora do alcance.
- `RAYS` e `BLUR` existem só no programa; a página nunca os usou.

## 2026-12-29: mapa, tela editável, emendas e física visual (0.12.0)
**Pedido:** a fila de `TASKS.md`. Os arquivos recebidos serviram de referência de função; nada foi copiado nem executado.

**Feito**
- `client/map` (WorldMap, CaveView, Minimap), `ui/MapScreen`, `ui/Layout`, `ui/LayoutEditor`.
- `render/Joins`: 47 molduras de vidro, estante por vizinhança, arenito em mosaico 4 × 4.
- `world/Corpse`, `Ripples`, `Touch` e cacos em `Particles`.

**Defeitos achados no caminho**
- Textura base de vidro, arenito e estante saía em branco (achado pelo `JoinsTest`).
- Os anéis iam para o shader da luz indireta e não para o da água (achado olhando a imagem; agora há teste).
- Classes de teste paralelas disputavam o foco da janela e uma pausava o jogo da outra; as janelas de teste agora nascem sem foco.
- Embaixo da água faltava a perda do vermelho com a distância; a chuva recebia a luz da tocha.

## 2026-12-29: mundo sem borda em X e Z (0.11.0)
**Pedido:** geração, streaming e gravação determinísticas, camadas verticais, cavernas 3D e testes.

**Já existia e foi mantido:** gerador puro por (semente, chunk), produção em segundo plano, descarga por distância, desenho relativo à câmera, gravação com CRC e troca atômica.

**Feito**
- `world/coords`: `WorldCoords` (long, divisão para baixo) e `ChunkPos`.
- `Chunk` de 256 de altura com faixas alocadas sob demanda; luz, malha, rede e gravação adaptadas.
- `world/Layer` e `world/gen/CaveGenerator`.
- GZIP nos arquivos, leitura do formato antigo e `Migration` com cópia de segurança.
- Sorteio do servidor semeado pela semente do mundo, dimensão e hora.
- Bússola e depuração com chunk e camada.

**Medido** (nesta máquina, 400 chunks por semente): 2,2 a 3,6 ms para gerar um chunk; em média 6 das 16 faixas alocadas.

**Conferido com um mundo criado pela 0.10.0 real:** ponto inicial, piso, baú e 17 itens no lugar após a conversão; 13 das 96 colunas medidas na divisa entre terreno antigo e novo têm degrau maior que 3 blocos.

**Defeitos achados no caminho**
- Céu visível no fundo de cavernas grandes: escurecido quando não há luz do dia por perto.
- O arquivo de estado guardava todo chunk visitado: agora só os que tinham moradores.
- Base do Braseiro era irregular até Y 2: agora sólida de 0 a 4.

**Desvios do pedido**
- O limite para andar continua em 30 milhões de blocos; as coordenadas de bloco no motor são `int`, com contas de borda em `long`.
- O sorteio de crescimento, comportamento e queda de itens depende da ordem dos acontecimentos, não só da posição. O terreno depende só da semente e da posição.
- Efeitos visuais e a escolha entre variações de um som usam sorteio próprio; não alteram o mundo.

**Versão de navegador (`web`)**
- O núcleo e parte do cliente são compilados para JavaScript pelo TeaVM; a página cuida de WebGL 2, controles, som e gravação.
- `ParityTest` compara 99 chunks gerados pelo Java e pelo JavaScript; `RandomTest` compara a sequência de sorteio. `web/src/test/navegador/teste.js` joga a página pronta no Chromium.
- Defeitos achados e corrigidos: enviar o vetor de blocos para a página esvaziava o chunk na oficina; morrer travava a página em um laço sem fim.
