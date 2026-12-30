# Tarefas
## Pendentes
1. Testar em PC com Windows 10 e 11, com controle físico e placa de vídeo real.
2. Assinatura digital do instalador (exige certificado).
3. Atualizar as regressões `etapa35`, `41`, `44` e `45` às regras atuais.
4. Decidir a animação da Espada de Fogo do Portador e o drop de armas de outra classe.
5. Opcional: importar o save da versão do navegador.

### Vortex
1. Testar em PC com placa de vídeo real, controle físico, caixas de som e dois computadores em rede.
2. Ouvir e ajustar os sons e as músicas.
3. Continuar o polimento até completar o tempo pedido: ajuste de dificuldade com jogadores reais, mais desempenho.
4. Antes de qualquer modo online: criptografia da conexão e contas.

## Concluídas
- Aplicativo desktop, ícone, instalador e testes automatizados.
- Vortex: jogo, testes, documentação e empacotamento da versão 0.9.0.
- Vortex 0.11.0: mundo de 256 de altura, cavernas novas, bússola, gravação GZIP e conversão de mundos antigos.
- Vortex 0.10.0: materiais, luz indireta e volumétrica, canoa, coice e apoio dos pés.

## Vortex: fila (recebida em 2026-12-29)
Os arquivos enviados servem só de referência de função; nada é executado nem copiado deles.
- [x] Versão HTML para teste no navegador (`vortex/web`)
- [x] Mapa próprio: tela de mapa, minimapa, pontos marcados com direção na bússola, visão de caverna
- [x] Editor de interface: mover, escalar e desligar cada elemento da tela; armadura, durabilidade e efeitos configuráveis
- [x] Texturas conectadas próprias: vidro, estante e arenito sem emendas
- [x] Física visual: destroços ao quebrar blocos, itens que tombam, criaturas que caem ao morrer, ondas
- [x] Navegador: criaturas, criação de itens, comércio, missões e submundo (0.13.0)
- [x] Volume dos sons nivelado, música e vida do cenário no navegador, nitidez automática, economia sem lucro infinito (0.15.0)
- [x] Encomendas, quatro construções novas, combate mais justo e mapa no navegador (0.14.0)
- [x] Shaders mais leves sem perder o visual: `luz.glsl`, `agua.frag`, `ceu.frag`, `final.frag`, `bloco.frag`, com medição e comparação de imagem
- [x] Navegador: tela inicial, painel de jogo, configurações completas, câmera e personagem 3D, recuperação da placa de vídeo (0.16.0)
- [x] Criação em grade 3x3, livro de receitas e cenas de queda e de sono (0.17.0)
- [ ] Ideias dos pacotes enviados, em versão própria: ferramenta nas costas, queda visível de árvore, marcos de viagem, mochila extra, item pesado afunda, chuva apaga fogueira, folhas amortecem queda
- [ ] **Em andamento (dois agentes)**: frutas e itens em 3D, regeneração, mudas, galinha e ovelha; editor de personagem; conquistas completas
- [ ] **Desempenho sem perda gráfica (0.18.0, depois de integrar o item acima)**: plano em `vortex/docs/DESEMPENHO.md`
- [ ] Ideias dos cinco arquivos de 30/12, em versão própria:
  - saco de dormir que não muda o ponto de renascer e volta à mochila de manhã; cochilo na rede até o anoitecer; cores;
  - fogueira acesa recupera devagar vida e fome de quem descansa perto, e bichos mansos, nunca monstros;
  - veios de minério com brilho animado leve, no próprio shader;
  - névoa por profundidade: comparar com a atual e só mudar se ficar melhor;
  - pás de moinho com pano liso, sem custo de transparência, se houver moinho
