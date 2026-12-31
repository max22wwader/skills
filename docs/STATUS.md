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

> Lista histórica. As pendências atuais estão em `TASKS.md`.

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

### Reconstrucao de 2026-12-30
- Poderes dos cinco chefes refeitos (`CPOD`, `docs/registro/CHEFE.md`), historia completa (`HIST`), brilho e vinheta. Relatorio: `docs/RELATORIO_RECONSTRUCAO.md`.
- A secao abaixo descreve os padroes ANTIGOS do Ashen Weaver, removidos nessa data.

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

## Armas, efeitos visuais, ferreiro, personagens e chefes por reino
- 15 armas novas por categoria (adaga, lanca, machado, arco, cajados raio/veneno/arcano/sombrio, arcabuz, 4 exclusivas de reino, 2 evolucoes, 1 especial), com raridade comum..especial.
- Efeitos em pixel art: 21 animacoes procedurais (hit/boom por elemento), raios em cadeia, nuvem de veneno com DoT, orbe arcano com explosao, absorcao sombria, estocada, onda de areia, aura por raridade, cap de particulas.
- Drops fisicos de armas (inimigos, baus, chefe garante a arma do reino; Jornada da Trama dropa o Coracao de Nyxalia). Duplicata vira moedas.
- Ferreiro: reforjar exige moedas + material do elemento; evolucao (tocha->tocha solar, espada->lamina da aurora) no nivel 5.
- Guardiao das Almas: seleciona/compra 6 personagens, nivel e XP individuais, +1 vida a cada 5 niveis.
- Chefes por reino: nome, sprite recolorido e padrao de ataque proprio (gelo, selva, deserto, masmorra).
- Fila: sistema de audio (musicas, SFX, ambiente, volumes) e sistema de assets/efeitos personalizados via arquivos.
- Nao feito: armazenar armas no bau, descartar/organizar itens, sprites de chefes desenhados a mao (so recolor).

## Audio
- Engine WebAudio original: 5 barramentos com volume/mudo salvos, musica generativa dinamica (menu, mundo aberto por regiao, 5 reinos, combate, pre-chefe, sala especial, chefe por reino, vitoria/derrota), ambientacao contextual (vento, nevasca, areia, agua, chuva, fogo, caverna, passaros, grilos, sapos, gotas), passos por material, sons por categoria de arma, elemento, UI, criaturas e chefes. Arquivos proprios por arrastar e soltar (ver docs/AUDIO.md).
- Nao verificado por ouvido humano: so conferi que o audio e gerado (nivel nao nulo) e que a musica troca conforme o contexto. Mixagem e gosto musical precisam de teste seu.

## Pendencias fechadas (armas no bau, inventario, assets visuais)
- Bau de armas (modal), vender/organizar/usar pocao no inventario, loader de assets visuais por arquivo (docs/ASSETS.md). Testado em navegador sem erros; persistencia e limpeza verificadas.
- Ainda abertas: arte propria de chefes/tilesets (depende de arquivos do usuario), habilidades desbloqueaveis por nivel, XP por exploracao, animacoes pular/agachar/correr, interiores forja/loja/mina.

## Safe Zone + mundo aberto expandido
- Safe Zone separada (fogueira -> SIM/NAO), todos os servicos como NPCs fisicos, treino, saida; mundo aberto 110x72 sem barreiras artificiais; regioes, baus secretos, monstros selvagens; pacote de assets recortado (web2d/assets_pack.zip). Ver docs/ASSETS.md.
- Pendente: arte de tiles/sprites pequenos em resolucao nativa, habilidades por nivel, animacoes pular/agachar, interiores forja/loja/mina, teste real em celular.

## Habilidades por nivel e XP de exploracao
- Marcos passivos (banner ao desbloquear): nivel 3 PASSO LEVE (+8% velocidade), nivel 6 OLHO ATENTO (critico 15%->20%), nivel 10 FLUXO (+15 energia maxima), nivel 15 FURIA (+10% dano).
- XP (cx) por abate (+1), chefe (+19), andar (+8), regiao descoberta (+10), todos via gainCx().
- Pendente: animacoes de pular/agachar (jogo e top-down, sem pulo; decidir se faz sentido), interiores forja/loja/mina, teste em celular real.

## Interiores: forja, loja e mina
- Vila: portas novas na forja (abaixo da forja, x88 y240), loja de Mira (x588 y240) e entrada da mina (x480 y140, arco de pedra).
- Forja: interior com Dorn. Opcao REFORJAR ARMAS abre o bau de armas em modo forja (mesmo fluxo da Safe Zone).
- Loja: interior com Mira. Usa o mesmo menu da Safe Zone (pocoes, bolsa de armas, vender materiais).
- Mina: interior com o mineiro Gorm Pedrafria. EXTRAIR CRISTAL da +1 material (60% cristal, 40% essencia) e +2 moedas; cooldown de 45 s (SAVE.mineT).
- Teste: t19 (entrar/NPC/sair nas 3 entradas, zero erros de pagina).

## Mina como area de exploracao
- Interior de 24x14 com 6 veios de cristal espalhados (E perto do veio para minerar). Cada veio da +1 material, +2 moedas e +1 XP de exploracao; esgota com 2 extracoes.
- Veio raro de essencia na alcova do canto superior direito: +1 essencia, +5 moedas, 1 extracao.
- Veios voltam 40 s depois de esgotados. O estado (quantidade restante e momento da ultima extracao) e salvo em SAVE.veins com a chave interior:indice, entao sobrevive a recarregar a pagina.
- O mineiro Gorm agora e apenas guia (dicas), sem extracao por dialogo.
- Teste: t22 (minerar, esgotar, respawn, veio raro, sair) sem erros de pagina. O trecho da mina do t19 (EXTRAIR CRISTAL por dialogo) esta obsoleto.

## NPCs do mapa em 2x
- Todos os NPCs do mapa (vila, Safe Zone e interiores) sao desenhados em 2x, proporcionais ao sprite, sem suavizacao (pixel art nitido).
- Os PNGs do pacote sao reamostrados para 36x40 (npc_*), entao ficam mais detalhados que antes. Sprites gerados (18x20) sao duplicados.
- Rotulos fixos da Safe Zone (ALMAS, ATELIE, MISSOES, BAU, SERVICOS) foram subidos para nao cobrir os sprites.
- Testes: t13, t15, t22, t23 sem erros de pagina.

## Audio intermitente (retomada do contexto)
- O navegador suspende o AudioContext (troca de aba, tela bloqueada, inatividade). Antes, so era retomado em clique no canvas ou tecla.
- Agora retoma em qualquer toque, clique ou tecla (captura no documento), ao voltar para a aba, e tenta a cada segundo enquanto suspenso.
- Verificado: toque real no canvas, suspender e retomar por toque e tecla. Pendente: confirmar no aparelho do usuario.

## NPCs femininas e Alquimista (18x20)
- Sprites 18x20 aplicados em DEFAULT_ASSETS: npc_irra, npc_elara, npc_lire, npc_lyra (versao ruiva com frasco ciano), npc_ysolde, npc_mira; retratos em alta em portrait_*.
- NOVO NPC alquimista ("Alquimista do Capuz Verde"): vila em (430, 262), dialogo e venda de pocao de vida (buy hp 30).
- Mapeamento das PNGs enviadas: 44 Irra, 45/50 Alquimista (50 identica a 45), 46 Elara, 47 Lire, 48 Lyra, 49 Ysolde. 41 Mira segue igual.
- Checagem de colisao: livre de sólidos, obstaculos e outros NPCs; captura visual conferida.
- Testes: sintaxe ok e sem erros de pagina no headless; sprites medidos em 18x20.
- Pendente: Mira nao veio no ultimo lote (mantida a PNG 41); confirmar visual no PC.

## Atualizacao 2026-12-22 (web2d: mina, Kael, ataques, livro)
- Mina de Cristal (interior): 22 veios em 6 tipos (pedra, carvao, cobre, malaquita, ouro, cristal), com limite de coletas por veio, respawn, drop e chance de bonus (`VEIN_DEF`). Save de veio por indice (`SAVE.veins[interior:indice]`); saves antigos podem estar desatualizados.
- Sheets (helper `sheetLoad`/`sheetFrames`, 8 quadros, sem sheet cai no sprite atual):
  - Kael (skin 0): `KAEL_SHEETS`, 10 linhas x 8 quadros (andando, correndo, slide, dash, pulando, agachando).
  - Monstros: `mon_<tipo>` aceito, nenhuma carregada ainda.
  - Ataques (`ATK_SHEETS` + `ATK_MAP`): espada→atk_espada; fogo e gelo→atk_cajado; livro→atk_livro. Sheets atk_lanca, atk_martelo, atk_adaga e atk_arco embutidas, sem arma no jogo.
- Estados do Kael: pulo com elevacao de 14 px (tecla B), agachar (N, quadro 1 fixo), dash com pose de deslize (Shift). Dash so esquiva: sem dano em inimigos.
- Arma nova `livro` (Livro de Magia): tipo `book`, 5 projeteis em leque, dano 4 por projetil, cd 0,55 s, custo 5, preco 140. Projeteis param no primeiro inimigo atingido (`pierce: 0`).
- Orbe de vento volta ao visual padrao (sem sheet).
- Icone do livro (16x16 na mao, 20x20 no inventario) embutido em `LIVRO_PX`. Pendente: confirmar a arte com o autor.
- Testado em Chromium headless (teclas reais, capturas, sem erros): ataques das armas, estados do Kael, dash contra inimigo, livro contra um e dois inimigos.
- Pendente: teste em celular, teste de inventario com icone, sheets de lanca, martelo, adaga e arco (aguardam arma no jogo), e a sheet de cajado com alfa limpo para avaliar em tela ampla.

Atualizacao (sheet atk_livro nova, 8 quadros): sheet do usuario (5068x704) reduzida para 144x20 (BOX + alfa binario 128), embutida como ATK_SHEETS.atk_livro. Durante o disparo a sheet substitui a mao; o sprite aberto 10x7 (LIVRO_OPEN_PX) so aparece se o sheet nao existir.

## Aplicativo desktop (Windows)
- `desktop/`: Electron com instalador e versão portátil. Estado em `PROJECT_STATE.md`.
