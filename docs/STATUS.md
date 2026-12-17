# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado.
- Protótipo de combate em `src/combat.js` + efeitos de status em `src/statuses.js` (testado, `npm test`).
- Carregador/validador Node.js: `npm run validate-data` (exit 1 se houver referência quebrada).

## Problemas
- Registrar problemas confirmados.

## Pendências
- Combate: efeito de cura (SPELL_008 base_power 45) ainda não implementado.
- Importação do banco na engine (Unity/Godot).
- Definir: preços de materiais, relações de Físico/Espírito/Arcano/Sangue.

## Última atualização
- 2026-12-17: Lotes 1 a 3 do banco JSON (PR #3).
