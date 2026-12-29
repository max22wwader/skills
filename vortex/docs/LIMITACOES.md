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
- Altura do mundo: 128 blocos.
- Reflexo da água usa o que está na tela; o que está fora dela reflete só o céu.
- Terreno em blocos: as arestas são chanfradas na iluminação, sem subdividir a malha.
- Reflexos e luz indireta usam o que está na tela; não há traçado de raios por hardware.
- Não há armas de fogo nem veículos com rodas: o coice vale para arco, golpe e magia, e a física de veículo é a da canoa, para uma pessoa.
- A ponta da canoa pode encostar visualmente na margem antes de o casco parar.
- Só português.
- Instalador sem assinatura digital.
