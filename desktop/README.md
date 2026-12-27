# Aetherion para Windows

**Jogador:** execute `Aetherion-Setup-<versão>.exe` e clique no ícone, ou extraia o `.zip` portátil e abra `Aetherion.exe`. Windows 10/11 de 64 bits; não precisa de internet nem de outros programas.
Como o instalador não tem assinatura digital, o SmartScreen pode avisar: *Mais informações > Executar assim mesmo*.

- **F11** ou **Alt+Enter**: tela cheia. **F10**: opções (vídeo, FPS, teclas, controle).
- Controle: A ataca/interage, B esquiva, X/Y habilidades, LB troca arma, RB magia, LT/L3 poções, R3 troca magia, direcional poderes 1 a 4, Select bolsa, Start pausa.
- Saves, configurações e log: `%APPDATA%\Aetherion` (mantidos ao desinstalar; `saves/save.json` tem cópia `.bak`).

**Desenvolvedor** (Node 22): `npm ci`, `npm start`, `npm test`, `npm run test:e2e`, `npm run dist` (no Windows; gera `release/`).

- `src/`: processo principal, ponte e configurações. `camada/`: scripts injetados antes e depois do jogo.
- `scripts/montar.js`: copia o jogo de `../web2d` (fonte única, não alterada). `scripts/icone.py`: gera os ícones.
- Nova versão: mude `version` em `package.json`. O workflow **Desktop Windows** compila, testa e publica os artefatos.
