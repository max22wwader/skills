# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado.
- Protótipo de combate em `src/combat.js` + efeitos de status em `src/statuses.js` (testado, `npm test`).
- Carregador/validador Node.js: `npm run validate-data` (exit 1 se houver referência quebrada).

## Problemas
- Registrar problemas confirmados.

## Pendências
- Combate: cura implementada (SPELL_008). Pendente: aplicar efeitos de itens/equipamentos no combate.
- Importação do banco na engine (Unity/Godot).
- Definir: preços de materiais, relações de Físico/Espírito/Arcano/Sangue.

## Última atualização
- 2026-12-17: Lotes 1 a 3 do banco JSON (PR #3).
