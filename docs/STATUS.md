# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado.
- Protótipo de combate em `src/combat.js` (testado, `npm test`).
- Carregador/validador Node.js: `npm run validate-data` (exit 1 se houver referência quebrada).

## Problemas
- Registrar problemas confirmados.

## Pendências
- Combate: efeitos de status das reações (imobilizar, lentidão, cegueira etc.) ainda não aplicados; só o multiplicador de dano.
- Importação do banco na engine (Unity/Godot).
- Definir: preços de materiais, relações de Físico/Espírito/Arcano/Sangue.

## Última atualização
- 2026-12-17: Lotes 1 a 3 do banco JSON (PR #3).
