# Aetherion Soulknight para Windows

Instruções para o jogador: `LEIA-ME.txt`.

- Controle: A ataca/interage, B esquiva, X/Y habilidades, LB troca arma, RB magia, LT/L3 poções, R3 troca magia, direcional poderes 1 a 4, Select bolsa, Start pausa.
- Saves, configurações e log: `%APPDATA%\Aetherion` (mantidos ao desinstalar; `saves/save.json` tem cópia `.bak`).

**Desenvolvedor** (Node 22): `npm ci`, `npm start`, `npm test`, `npm run test:e2e`, `npm run dist` (no Windows; gera `release/`).

- `src/`: processo principal, ponte e configurações. `camada/`: scripts injetados antes e depois do jogo.
- `scripts/montar.js`: copia o jogo de `../web2d` (fonte única, não alterada). `scripts/icone.py`: gera os ícones.
- `build/unico.nsi`: executável único. Extrai o jogo em `%TEMP%\Aetherion-Soulknight-Jogo`, abre e apaga ao fechar; mostra a janela existente se o jogo já estiver aberto.
- Nova versão: mude `version` em `package.json` e no `package-lock.json`. O workflow **Desktop Windows** compila e testa cada PR. Com o merge na `main`, repete os testes e publica a Release sozinho (`scripts/versao.sh` e `scripts/publicar.sh`). Sem mudança de versão, nada é publicado.
- O pacote sempre é montado de `web2d/` na hora. O código após a versão, nas opções (F10), é a impressão digital do jogo, conferida pelos testes.
- Importar save: painel F10, botão IMPORTAR SAVE (arquivo baixado em BAIXAR SAVE, na pausa da versão do navegador). O progresso anterior vai para `antes-de-importar.json`.
- Microsoft Store: `npm run loja` (no Windows, depois do `dist`) gera o pacote; textos, imagens e pendências em `loja/`. A Loja apaga os dados do app ao desinstalar, por isso essa versão mantém uma cópia do save em Documentos.
- Segurança, assinatura digital e auditoria: `SEGURANCA.md`.
