# Estado do projeto
- Jogo: `web2d/` (Canvas 2D em JavaScript puro, arte embutida, sem rede). Detalhes em `docs/STATUS.md`.
- Desktop: `desktop/` (Electron). Uso e estrutura em `desktop/README.md`.
- Concluído: janela, sem bordas e tela cheia, opções, remapeamento, controle, save em arquivo, ícone, instalador NSIS, zip portátil e teste em Windows no GitHub Actions.

- Versão 1.1.0: inclui o PR #41 (menu novo, armas v2 com animação própria, espada de fogo, grimório, mapa por exploração, qualidade gráfica, tela responsiva).

## Problemas conhecidos
- Instalador sem assinatura digital (aviso do SmartScreen).
- As dicas de teclas dentro do jogo mostram as teclas originais, mesmo após remapear.
- Portador: golpe da Espada de Fogo ainda sem a tabela de animação por arma (a espada faz parte do corpo).
- Armas de outra classe podem cair (`todas:true` em `rollWeapon`) e não são coletáveis: confirmar se é o desejado.
- Regressões `etapa35`, `41`, `44` e `45` esperam regras antigas (taxas de drop, menu e poses) e falham também no PR #41.
- Progresso feito na versão do navegador não é importado.

## Sandbox (jogo novo, independente)
- `sandbox/` (Godot 4.4): base com relógio, sobrevivência, save, diálogo sem repetição e rotina de NPCs. Detalhes em `sandbox/README.md`.
