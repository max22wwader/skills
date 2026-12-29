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
- Só português.
- Instalador sem assinatura digital.
