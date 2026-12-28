# Histórico de alterações

- Desktop: pacote para a Microsoft Store em preparação, com o nome "Aetherion: As Cinzas da Trama" (`desktop/loja/`). Jogo sem alterações.
- Desktop 1.1.3: `Aetherion-Soulknight.exe`, o jogo em um arquivo só, sem instalação. Jogo sem alterações.
- Desktop 1.1.2: Vigia com lança de gelo animada em 10 quadros; armas da Sombra, do Cavaleiro e do Caminhante voltam a aparecer durante o golpe (sumiam na 1.1.1); Espada de Fogo não gasta energia. O Vigia só segura a lança quando ela está equipada.
- Desktop 1.1.1: segurança. Instalador sem PowerShell/cmd ocultos, sem `elevate.exe` e sem pedir administrador; CSP por hash; rede bloqueada também no Electron; cópias diárias do save. Jogo sem alterações. Ver `desktop/SEGURANCA.md`.
- Desktop 1.1.0 (Aetherion Soulknight): junta o PR #41. Correções: troca de personagem pelo teclado no menu atualiza o pedestal e respeita bloqueados; tela de vitória/derrota centralizada fora de 16:9.

Registrar versões, mudanças relevantes, correções e testes.
Não registrar credenciais ou informações secretas.

## 2026-12-26
- web2d/aetherion_soulknight.html: arma equipada desenhada na mão para sprites de arte (`drawPlayer`). Mão em (+12, -10) do pé, com deslocamento lateral em mira vertical (cima/baixo). Corrige posição que ficava acima da cabeça na masmorra.
- web2d/aetherion_soulknight.html: sem arma nas costas; HUD mostra só o primeiro nome do personagem; `drawPlayer` usa sprites `d*` (sem arma).
- Verificado na masmorra (Andar 1, Encosta das Cinzas): ataque com cajado e com adaga do Vazio; magias `lanca`, `mare`, `rel`, `explosao` (Tecedor) e `geada` (Gelo). Dano medido em inimigo fixo a 46 px: `rel` 14,3; `explosao` 19 (com empurrão); `mare` 9,9 (com empurrão); `geada` 8,8. Medições de uma execução cada.
- Regressão completa no commit `fca8596` (65 scripts, incluindo etapa46 e etapa47): 65 de 65 passam. Artefatos gerados revertidos; nenhum arquivo alterado.
- Regressão completa no commit `c9c692d` (65 scripts, com a correção do formato de arma no etapa46): 65 de 65 passam. Artefatos gerados revertidos; nenhum arquivo alterado.
- Novo teste `scripts/registro/etapa47_inventario_regressao.js`: abre e fecha o inventário sem perder itens ou armas, equipa armas usáveis, recusa arma inexistente e mantém o estado após recarregar. Passa sozinho. Nota: o nível de arma precisa ser número (`SAVE.weapons[id]`); um objeto gera "NaN" e "OBJECT OBJ" no painel.
- Novo teste `scripts/registro/etapa46_salvar_regressao.js`: ida e volta de moedas, skin, itens, materiais, armas, ferramenta e ordenação, e preservação de estado salvo durante a masmorra. Passa sozinho.
- Regressão completa no commit `5113386` (incluindo etapa46): 64 de 64 passam. Artefatos gerados revertidos; nenhum arquivo alterado.
- Regressão completa repetida no commit `98d64a8`: 63 de 63 passam. Artefatos gerados revertidos; nenhum arquivo alterado.
- Regressão completa (`scripts/registro/*.js`, 63 scripts) no commit `765383a`: 63 de 63 passam. Artefatos gerados em `docs/registro` e `biomas_sheet.png` revertidos antes do commit.
- Espada obscura (Vigia, skin 3): visível na mão durante o golpe (3 quadros de ataque). Dano medido em inimigo fixo a 30 px: 13 em 3 de 3 execuções, igual ao esperado (`wdmg` × `bonusOculto`). Golpe básico apenas; sem combos, crítico, alvo em movimento ou ângulos verticais.
- Limite: `geada` é bloqueada para o Tecedor (escola de gelo pertence ao Gelo). Espada obscura é exclusiva de outra classe. Não verificado: `espada_obscura` em combate, efeito visual de `mare`, efeito de congelamento, corrida.
- scripts/registro/chefe.js: regex de explosão e pouso atualizadas para `hurtP(dano, origem)`. Valores extraídos não mudaram. Regressão: 63/63 passam.

## 2026-12-17
- data/: Lote 1 alinhado ao Compêndio Mestre v1.0 (13 elementos, 8 reações, itens e 5 relíquias oficiais).
- data/: Lote 2 adicionado (`spells.json`: 7 graus + 12 escolas; `monsters.json`: 10 MOB + 4 BOSS). Materiais de drop adicionados a `items.json`.
- data/: Lote 3 (`recipes.json`, `factions.json`, `quests.json`); Lote 2 fechado (respawn, regiões, drops min/max, Colosso de Ysmara).
- data/: revisão final de consistência (BOSS_005 Vhaelor, DEITY_VHAELOR, reputação mínima dos benefícios, carne unificada, drops de Oni/Boitatá, descrições de poções, QUEST_019 -12% mana).
- src/dataLoader.js, scripts/validate-data.js, tests/ e package.json: carregador (Map por ID) e validador de IDs/referências cruzadas (`npm run validate-data`, `npm test`). CLAUDE.md renomeado para Aethelgard.
- src/combat.js: protótipo de combate (multiplicador elemental, graus de maestria, custo/recarga, reações em janela de 5s) + tests/combat.test.js. Constantes de dano e reação marcadas como provisórias.
- elements.json v1.2: valores definitivos das 8 reações, janela de 5s e parâmetros de combate (crítico 10%/1.5x, defesa x0.5). combat.js: fórmula oficial, crítico com rng injetável, ataque físico e zonas fracas do Colosso de Ysmara.
- src/statuses.js: efeitos de status das 8 reações (congelar/estilhaço, lentidão, cegueira, regeneração, purificação, corrupção, choque em área, empurrão) integrados ao combat.js; tests/statuses.test.js.
- data: `tags` em 4 monstros (undead/demon/spirit) e `base_power` nas 12 magias; Purificação Divina +25% vs undead/demon (`bonus_vs_tags`); combat.js soma base_power ao magic; validador checa base_power e tags.
- combat.js: cura (Pulso de Aurora) em conjurador e aliados, limitada ao HP máximo, com remoção de maldições.
- src/equipment.js: equipamentos e relíquias no combate (requisitos, ATQ/DEF/resistências, redução de mana, bônus de dano, maldições: dreno de Vitalidade, bloqueio de magia ao morrer, penalidades de ambiente/hidratação, velocidade/stamina, bloqueio de bênçãos). Integrado a combat.js; tests/equipment.test.js.
- Reaplicado o PR #9 (revertido em #10): cura, equipamentos e relíquias.
- Pendências resolvidas: tag `dimensional` (Lâmina +25%), alcance por classe de arma (Arco +40%), sangramento da Katana, reforja do Dorn (`src/crafting.js`: inventário, receitas, taxa, reputação, consumíveis), preços de materiais por raridade, elementos neutros por design.
- Testes: tests/pendencies.test.js e tests/integration.test.js (varredura de todas as magias x monstros, reações, relíquias, equipamentos, receitas, consumíveis); CI em .github/workflows/ci.yml (validate-data + npm test).
- Importação na engine: escolhida Godot 4. `npm run export-bundle` gera dist/aethelgard-db.json (indexado por ID); godot/AethelgardDB.gd (autoload) e docs/GODOT.md. Exportador testado; GDScript não executado no Godot.

## Defold
- Port Lua do motor (`defold/aethelgard/`), projeto Defold, bundle em `defold/custom/`.
- `scripts/gen-golden.js` + `defold/tests/run.lua`: equivalência JS ↔ Lua; `tests/defold.test.js`; CI instala luajit.
- `canEquip` reporta o 1º atributo faltante em ordem alfabética (determinístico).
