# Histórico de alterações

- Desktop 1.2.2 e Android 1.2.2: baú aberto fica vazio depois que o ouro sai; dicas do jogo mostram as teclas remapeadas; fruta do mundo aberto com arte (era "ARTE PENDENTE"); nomes das regiões sem "(PLACEHOLDER)"; ícone e abertura próprios no Android e iOS; progresso do navegador pode ser baixado (pausa) e importado no Windows (F10). Dano, drops, itens e saves iguais.
- Desktop 1.2.1: coleta corrigida. Arma de outra classe ficava no chão sem ser recolhida e sem aviso; agora vai para a bolsa, marcada CLASSE, sem poder ser equipada por quem não é da classe. Pode ser vendida, guardada no baú ou usada ao jogar com o personagem dela. Chances de drop, dano e saves iguais. Teste: `scripts/registro/coleta_teste.js`.
- Desktop 1.2.0: junta o PR #50 (jogo do APK Android de 30/12): chefes com poderes próprios, história completa, visual novo e arma na mão corrigida. Saves mantidos.
- Desktop 1.1.4: artes novas do APK Android de 29/12: corpo do Tecedor e do Portador refeitos, recortes do Cavaleiro e do Caminhante corrigidos, luz atrás do Tecedor no menu. Mantém as correções da 1.1.2. Dano, energia e itens iguais.
- Desktop: pacote para a Microsoft Store em preparação, com o nome "Aetherion: As Cinzas da Trama" (`desktop/loja/`). Jogo sem alterações.
- Desktop 1.1.3: `Aetherion-Soulknight.exe`, o jogo em um arquivo só, sem instalação. Jogo sem alterações.
- Desktop 1.1.2: Vigia com lança de gelo animada em 10 quadros; armas da Sombra, do Cavaleiro e do Caminhante voltam a aparecer durante o golpe (sumiam na 1.1.1); Espada de Fogo não gasta energia. O Vigia só segura a lança quando ela está equipada.
- Desktop 1.1.1: segurança. Instalador sem PowerShell/cmd ocultos, sem `elevate.exe` e sem pedir administrador; CSP por hash; rede bloqueada também no Electron; cópias diárias do save. Jogo sem alterações. Ver `desktop/SEGURANCA.md`.
- Desktop 1.1.0 (Aetherion Soulknight): junta o PR #41. Correções: troca de personagem pelo teclado no menu atualiza o pedestal e respeita bloqueados; tela de vitória/derrota centralizada fora de 16:9.

Registrar versões, mudanças relevantes, correções e testes.
Não registrar credenciais ou informações secretas.

## 2026-12-30

- Chefes: os poderes antigos (correntes, ondas, chamas, rajada, espiral, salto e a salva extra por reino) foram removidos. Cada um dos cinco chefes tem agora cinco poderes proprios, com aviso no chao, desenho e colisao (`CPOD`, lista medida em `docs/registro/CHEFE.md`). PV, contato e limites de fase nao mudaram.
- Historia: prologo, texto de entrada e de vitoria por reino, falas dos chefes por fase, falas da vila que mudam a cada fio, desfecho com escolha e tres missoes novas (`h1` a `h3`). O save so ganha `SAVE.hist`.
- Uma arma por vez ao lancar poder nas seis classes: a arma da mao se recolhe enquanto a conjurada aparece.
- Sombra oval no lugar da faixa retangular. Tela de vitoria mostra o nome do chefe vencido.
- Arma na mao (Lamina Sombria, Cavaleiro, Vazio): parado, andando e golpeando usam o mesmo desenho e tamanho (`PARADO_TAB`); antes a arma parada era outra, pequena e flutuando. Depois do golpe o corpo nao pula mais para a pose de soco. Teste: `arma_na_mao_teste.js`.
- Visual: brilho somado em tochas, tiros, portais e golpes, e vinheta nas bordas; desligados na qualidade ECONOMICO. Paineis do HUD ficam translucidos quando o jogador, o chefe ou os golpes dele passam por baixo. Luz atras do personagem na mochila e na tela de personagens.
- Limpeza: removidas cinco funcoes sem uso (`bossLine`, `drawGrimorioIdle`, `glowBlob`, `menuHit`, `sfxOld`). `fatiar_personagens.py` preserva a correcao manual de `d4` e `d5` (use `--refazer` para recortar de novo).
- `jornada_teste.js`: percorre os 5 reinos, 18 andares, pelas portas, ate a vitoria.
- Ysolde: abrir o grimorio apontava para uma posicao invalida; corrigido.
- Testes novos: `chefes_poderes_teste.js` (60 combinacoes de poder e fase: aviso minimo, rota de fuga andando, fim limpo) e `historia_teste.js`. Testes 35, 41, 44 e 45 atualizados para os valores que o jogo ja usava (saque 1%/25%, botao JOGAR, folhas novas).

## 2026-12-28
- web2d/personagens_corpo.js: corpo do Tecedor refeito (parado, andar, magia, dash e ataque) a partir das folhas do autor; tira passa de 10 para 11 quadros (`n:11`). Corrige capuz e tronco transparentes. Capuz e tronco das poses de ataque 1, 2 e 4 e do dash foram passados do verde para o tom escuro da mesma folha.
- web2d/aetherion_soulknight.html: `persFr` aceita `n` por personagem (padrão 10); golpe do Tecedor usa os quadros 7 a 10 e magia os quadros 3 a 5. Só visual: dano, energia e recarga iguais.
- web2d/aetherion_soulknight.html: pulo do Tecedor usa o quadro parado (0); o quadro 6 fica só para o dash. Demais classes sem mudança.
- web2d/personagens_corpo_por.js: corpo do Portador refeito a partir das 4 grades do autor (14 quadros, `n:14`, células de 240 px): parado, andar, golpe, magia, dash e pulo. Corrige elmo, ombro e botas transparentes e o andar que usava poses de espada erguida.
- web2d/aetherion_soulknight.html: `PERS_AN` aceita `pulo` (quadro próprio do pulo); golpe do Portador usa os quadros 5 a 8 e magia os quadros 9 a 11. Só visual.
- Verificado: com energia 0, a Espada de Fogo golpeia; lança de gelo e cajado do Tecedor são bloqueados.
- web2d/personagens.js: Cavaleiro (`d4`), fundo preto do brilho das maos virou transparencia nos quadros 4, 5, 7, 8 e 9; Vazio (`d5`), ponta do arco devolvida do quadro 7 ao 6 (celulas de 132 para 152 px). Ajuste manual: rodar `scripts/fatiar_personagens.py` de novo desfaz esta correcao.
- web2d/personagens_corpo.js: `j0` aponta para `d0`; menu, tela de personagens, inventario, retrato do HUD, morte e ecos mostram o mesmo Tecedor da partida. A folha antiga continua em `personagens.js`.
- web2d/aetherion_soulknight.html: `menuPedestal` desenha uma luz lilas suave atras do Tecedor, que e escuro; os outros personagens nao mudam. So visual.
- web2d/aetherion_soulknight.html: `conjura` nao desenha a arma flutuante quando ela ja esta no corpo (`corpoComArma`: Tecedor, Portador e Vigia com a lanca de gelo). Poder, dano, custo e recarga nao mudam. `etapa49_arte_poderes_teste.js` passou a conferir a regra nos dois sentidos.
- Verificado no navegador: golpe, magia, dash, andar e parado (Tecedor, Portador e Vigia) sem erros; `npm test`, etapa46_salvar_regressao e etapa47_inventario_regressao passam. Regressão completa não executada.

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
