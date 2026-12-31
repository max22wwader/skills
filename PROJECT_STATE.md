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

## Vortex (`vortex/`)
- Jogo separado, em Java 21 com LWJGL. Não usa nem altera os arquivos do jogo acima. Começo da leitura: `vortex/README.md`.
- Versão 0.25.15: jogável de ponta a ponta, sozinho, em rede local e com servidor dedicado. Resultados em `vortex/TEST_REPORT.md`; limites em `vortex/docs/LIMITACOES.md`. Versão HTML para uma pessoa, com o mesmo servidor do jogo: `gradlew :web:html`.
- O fluxo `.github/workflows/vortex.yml` testa, gera o instalador do Windows e abre o programa pronto. Não publica nada.
- Desenvolvimento acumulado: cerca de 24h00 até 31/12/2026, 09:11 UTC (só tempo trabalhado), das 72h pedidas. Próximos passos em `TASKS.md`.
