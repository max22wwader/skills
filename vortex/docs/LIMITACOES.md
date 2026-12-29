# Limitações conhecidas

**Não verificado neste desenvolvimento**
- Placa de vídeo real: os testes gráficos usaram o Mesa llvmpipe (OpenGL por software). Funcionamento e imagem foram conferidos; desempenho em GPU, não medido.
- Som: gerado e verificado por medição (volume, duração, ausência de estouro), mas nunca ouvido por uma pessoa.
- Controle físico: a camada de entrada foi testada com um controle simulado.
- Rede: testada com vários processos e janelas na mesma máquina, não entre computadores diferentes.
- macOS: as bibliotecas estão incluídas, mas nada foi executado nele.

**Do jogo**
- Só rede local. Servidor dedicado e reconexão existem, mas não há contas, criptografia nem travessia de roteador: não é um modo online.
- A chave de identidade é a mesma para todos os anfitriões. Quem hospeda um mundo mal-intencionado poderia se passar por você em outro. Jogue com quem confia.
- Altura do mundo: 128 blocos.
- Reflexo da água usa o que está na tela; o que está fora dela reflete só o céu.
- Só português.
- Instalador sem assinatura digital.
