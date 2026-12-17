# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado.
- Protótipo de combate em `src/combat.js` + efeitos de status em `src/statuses.js` (testado, `npm test`).
- Carregador/validador Node.js: `npm run validate-data` (exit 1 se houver referência quebrada).

## Problemas
- Registrar problemas confirmados.

## Pendências
- Combate: dano extra da Purificação Divina contra mortos-vivos/demônios (sem tags no banco); poder do feitiço na base de dano mágico.
- Importação do banco na engine (Unity/Godot).
- Definir: preços de materiais, relações de Físico/Espírito/Arcano/Sangue.

## Última atualização
- 2026-12-17: Lotes 1 a 3 do banco JSON (PR #3).
