# Limitações conhecidas

**Não verificado neste desenvolvimento**
- Placa de vídeo real: os testes gráficos usaram o Mesa llvmpipe (OpenGL por software). Funcionamento e imagem foram conferidos; desempenho em GPU, não medido.
- Som: gerado e verificado por medição (volume, duração, ausência de estouro), mas nunca ouvido por uma pessoa.
- Controle físico: a camada de entrada foi testada com um controle simulado.
- Rede: testada com vários processos e janelas na mesma máquina, não entre computadores diferentes.
- macOS: as bibliotecas estão incluídas, mas nada foi executado nele.

**Do jogo**
- Só rede local. Servidor dedicado e reconexão existem, mas não há contas, criptografia nem travessia de roteador: não é um modo online.
- A identidade usa assinatura digital e o segredo não sai do seu computador, mas a conexão em si não é protegida: quem controla a rede ou o mundo em que você está pode interferir naquela partida.
- Altura do mundo: 256 blocos. Em X e Z o mundo é gerado sem borda até 30 milhões de blocos da origem, onde o andar é barrado; não é infinito no sentido matemático.
- Mundos anteriores à 0.11 sobem 14 blocos ao abrir (o mar passou de 50 para 64), com cópia completa em `antes-da-0.11.zip`. Áreas já gravadas mantêm o relevo antigo; na divisa com terreno novo pode haver degraus e túneis cortados.
- Copas que ficaram flutuando antes da 0.25.45 não caem sozinhas: o jogo não tem como separá-las de folhas colocadas por alguém naquela época. Pôr e tirar um tronco ao lado delas as derruba.
- Mundo aberto na 0.11 não volta a abrir na 0.10; para voltar, use a cópia.
- Reflexo da água usa o que está na tela; o que está fora dela reflete só o céu.
- Terreno em blocos: as arestas são chanfradas na iluminação, sem subdividir a malha.
- Reflexos e luz indireta usam o que está na tela; não há traçado de raios por hardware.
- Não há armas de fogo nem veículos com rodas: o coice vale para arco, golpe e magia, e a física de veículo é a da canoa, para uma pessoa.
- A ponta da canoa pode encostar visualmente na margem antes de o casco parar.
- Física visual é só imagem: cacos, tombos e anéis não empurram nada e podem diferir entre jogadores. O tombo é um corpo que inclina com membros em mola, não um esqueleto com colisão em cada osso; monstros continuam se desfazendo.
- Até 14 anéis de água ao mesmo tempo; o mais antigo dá lugar ao novo.
- O mapa mostra só o que já foi carregado, e o do subsolo não fica gravado.
- A aparência é montada com peças e cores prontas; não há pintura livre nem importação de imagem.
- A fruta pende do galho ao vento por animação; a física começa quando ela se solta.
- Só português.
- Instalador sem assinatura digital.

## Versão de navegador
- A galeria de personagens fica no navegador usado; limpar os dados dele apaga a galeria e os mundos. "Guardar cópia" salva os mundos, não a galeria.
- Uma pessoa só: sem rede. As teclas podem ser trocadas; os botões do controle, não. O nome do mundo é escrito no teclado.
- Mundos passam para o programa e voltam por cópia, não sozinhos. A cópia do navegador leva um só personagem, e a miniatura não vai junto.
- O navegador guarda cópia de mundos com até 65.535 arquivos; acima disso avisa. O programa não tem esse limite.
- Salvar o arquivo da cópia em um celular real não foi testado.
- Três níveis de imagem, sem os recursos mais pesados do programa: luz rebatida, relevo profundo, feixes de luz e desfoque de movimento.
- A sombra das criaturas pode atrasar um quadro.
- Fora da aba ativa o jogo pausa.
- Conferida por completo no Chromium e, nas funções principais, no Firefox 162, os dois com vídeo por software. Safari, aparelhos reais e placa de vídeo real não foram testados.
