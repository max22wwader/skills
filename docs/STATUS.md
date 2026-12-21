# Status — Aethelgard: As Cinzas da Trama

Atualizar somente após mudanças relevantes.

## Funcionalidades
- Banco JSON completo em `data/` (8 arquivos), validado (`npm run validate-data`).
- Combate: elementos, maestria, reações e status, cura, equipamentos e relíquias com maldições, sangramento, alcance (`src/combat.js`, `statuses.js`, `equipment.js`).
- Inventário, receitas, reforja do Dorn e consumíveis (`src/crafting.js`).
- Exportador para engines: `npm run export-bundle` (Godot 4, `docs/GODOT.md`).
- Testes (`npm test`, 61) e CI no GitHub Actions.

## Problemas
- Nenhum confirmado.

## Pendências
- Godot: testar `godot/AethelgardDB.gd` dentro de um projeto Godot 4 (só o exportador foi testado).
- Valores provisórios a confirmar com a lore: alcance por classe de arma, preços de materiais por raridade, parâmetros do sangramento (5s, 10% do golpe/s), tag `dimensional` (BOSS_004/BOSS_005), raridade/qualidade dos itens oficiais.

## Última atualização
- 2026-12-17: pendências do combate resolvidas e suíte de integração.

## Defold (port Lua)
- `defold/`: projeto + módulos Lua; 192 cenários gerados do motor JS conferem em Lua 5.4 e LuaJIT.
- Pendente: abrir `defold/` no editor do Defold e rodar (`main/main.script`) — o editor não foi executado aqui.
- `godot/` mantido (pode ser removido se o Defold for definitivo).

## Versão 2D pixel art (estilo Soul Knight)
- `web2d/aetherion_soulknight.html`: jogo standalone (Canvas 480x270, sem assets, sem Three.js). Menu na taverna, vila (safe zone com portal, Dorn e Mira), masmorra em salas com portões, minimapa, chefe Ashen Weaver, 5 armas com auto-aim, reações elementais, inventário/forja, loja, toque e teclado.
- Testado em Chromium headless (menu, vila, combate, chefe, diálogo, inventário, toque): 0 erros de script.
- Pendente: HUD e demais seções do pedido original que vieram cortadas (a mensagem terminava no HUD); áudio é só síntese simples; sem integração com `data/` ainda (valores no código).
- O arquivo 3D original não foi alterado.

### Chefe Ashen Weaver refinado (web2d/aetherion_soulknight.html)
- 3 fases (100% / <50% "FASE 2" / <25% "FÚRIA"), intro de 1,2 s, sem repetir padrão, ataques mais rápidos por fase.
- Padrões: **correntes em espiral** (braços giratórios com telégrafo), **ondas de fogo no chão** (anéis expansivos com abertura segura), **chamas** (deixam chão em brasa), **salto** (sombra de pouso + onda na fase 2+), espiral e rajada de projéteis.
- Chefe imune a congelamento; barra de vida com marcadores de fase; morte com câmera lenta + flash.
- Testado em Chromium headless (cada padrão forçado via `e.force`, transições de fase, morte): 0 erros.
- Pendente: ajuste fino de dano/balanceamento; HUD completo (trecho truncado da spec).

### HUD completado (web2d/aetherion_soulknight.html)
- Barra de XP sob o painel do Kael (nível por abates), painel com moldura madeira/metal.
- Buffs ativos com ícone, nome e barra de tempo (poção de vida = REGEN 6 s; poção de energia = CARGA 8 s, efeitos reais).
- Placa com nome da arma e custo de energia; indicador de recarga do DASH ao lado da hotbar.
- Testado em Chromium headless: 0 erros.

### Balanceamento (v1, estimado)
- Chefe: vida 560→700; pausa entre ataques maior (fase 1: 1,3–2,0 s; fase 2: 1,1–1,8 s; fúria: 0,7–1,2 s); ondas de fogo e correntes causam 1 de dano (ondas 2 só na fúria); salto direto continua 2.
- Energia: regeneração 1,2→2,0/s; drop de orbe de energia 28%→35%.
- Teste com bot simples (fica colado no chefe, sem desviar): morre em ~17 s causando ~200 de dano — serve só como piso. Falta playtest humano para calibrar.

## Atualizacao - Parte 3 (dossie: NPCs, construcoes, vegetacao)
- Vegetacao animada (carvalho, pinheiro, arbustos, tufos, flores) com vento/rajadas, folhas ao vento, relogio dia/noite no hub.
- Hub: Taverna e Arquivo novos, Casa e Santuario enteraveis, lagoa (nado), 12 NPCs do dossie com dialogos e acoes (pocoes, arma misteriosa, descanso, cura, grimorio, venda de materiais).
- 4 interiores em corte sem teto (taverna, arquivo, casa, santuario).
- Morte animada do Kael, pose de nado, placa de area, relogio/clima no minimapa, materiais no inventario.
- Pendente: pular/agachar/deslizar, 8 biomas, interiores da forja/loja/mina, teste em celular real, revisao do mp4.

## Biomas por andar
- 6 andares (antes 3), cada um com bioma proprio: paleta de chao/parede, tom de luz, particulas ambiente, nome na placa/banner e bias de spawn. Vitoria agora no andar 6.
- Atencao: andares 4-6 usam a mesma escala de dificuldade (+40%/andar) e ainda nao foram testados por humano.

## Reinos, bau e missoes (fatia 1 do pedido "mundo aberto + Soul Knife")
- Portal do hub abre selecao de 5 reinos: Jornada da Trama (6 andares), Montanhas Geladas, Selva Profunda, Deserto de Malakor, Masmorra Abissal (3 andares cada). Cada reino: paleta, luz, particulas, spawns e material exclusivo (gelo, seiva, areia, geoda; chefe dropa 5).
- Bau da Vila: guardar/retirar materiais, salvo em SAVE.stash. Escriba de Missoes: 6 missoes com progresso salvo e recompensa em moedas.
- Raridade (comum..epico) nas cores dos materiais.
- NAO feito ainda: chefes exclusivos por reino, armazenamento de armas/equipamentos, personagens selecionaveis/compraveis com retrato, evolucao individual de personagens, drop de armas com raridade, aprimoramento de armas por materiais no ferreiro, UI de inventario com equipar/descartar, loja de skins com retratos, tilesets proprios a partir das imagens de referencia (so paletas), sistema de importacao de assets.
