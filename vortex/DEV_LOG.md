# Diário de desenvolvimento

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
