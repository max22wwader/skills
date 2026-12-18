---
name: aethelgard-dev
description: Fluxo de desenvolvimento do Aethelgard (dados JSON, motor de combate JS, protótipo web sem GPU). Use ao alterar data/, src/, web/ ou tests/.
---

# Aethelgard: fluxo de trabalho

Comandos (Node 22, sem dependências):
- `npm run validate-data`: valida os 8 JSONs em `data/` (IDs em MAIÚSCULAS, chaves snake_case, texto em pt-BR).
- `npm test`: todos os testes (motor, dados, Lua, web).
- `npm run build-web`: gera `web/aethelgard.html` (arquivo único, sem recursos externos).
- `npm run export-bundle` / `npm run export-defold`: sincroniza o bundle JSON.

Regras:
1. Mudou `data/` ou `src/`: rode `export-bundle`, `build-web` e `npm test` antes do commit.
2. Fórmula de dano: `bruto = base × maestria × elemento × reação × (crítico 1.5)`; `final = max(1, round(bruto − defesa×0.5))`, ou 0 se o elemento for imune.
3. UI web: ids `#hp #mp #mastery #weapon #monster #respawn #log #mhp`, botões `data-spell`, `#attack`. Os testes em `tests/web.test.js` dependem deles.
4. Valores provisórios estão em `docs/STATUS.md`; confirmar com o lore antes de fixar.
5. O usuário faz os merges. PRs sempre como rascunho.
6. Palavra-chave `RG`: enviar o zip do projeto com o relatório PDF atualizado (ver CLAUDE.md).
