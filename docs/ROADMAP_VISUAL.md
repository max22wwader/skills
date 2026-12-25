# Roadmap visual — Aetherion: As Cinzas da Trama

Status: **planejado, aguardando PNGs do autor**. Nenhuma arte nova foi criada pelo Claude.

## Regra de trabalho
- O autor cria os PNGs. Quando faltar um PNG detalhado, o Claude pede o arquivo com nome, tamanho e base.
- Base de referência: sprite do Kael e sprites das armas já existentes (`assets_pack/`).
- Não usar imagens temporárias como resultado final.

## Animações de ataque (8 quadros por ação)
Padrão de tempo: F1–2 antecipação · F3–4 canalização · F5–6 impacto/disparo · F7–8 recuperação.
Grade horizontal de 8 quadros por categoria de arma.

| Categoria | Janela de dano | Duração | Hitbox |
|---|---|---|---|
| Espada | F5–6 | 0,48 s | Arco frontal 180° |
| Lança | F4–5 | 0,38 s | Retângulo linear perfurante |
| Martelo | F4–5 | 0,78 s | Círculo de impacto + onda |
| Faca/Adaga | F3–6 | 0,18 s | Arco curto duplo |
| Arco | F4 | 0,28 s | Projétil linear rápido |
| Cajado | F4 | 0,35 s | Projétil elemental + área |
| Livro de magia | F4–6 | 0,55 s | Múltiplos projéteis em leque |
| Arma de fogo | F4 | 0,25 s | Disparo instantâneo |

## Pendências (em ordem)
1. [feito: infraestrutura] `sheetLoad(key,src)` e `sheetFrames(key,n=8)` cortam uma sheet horizontal em 8 quadros; sem sheet, retornam null e o desenho atual segue. Aplicado em monstros: `sheetFrames('mon_'+tipo)` usa a sheet `mon_<tipo>` (8 quadros, por `anim*8`) quando carregada; sem ela, segue o sprite atual. Kael (skin 0): sheets `kael_<linha>` (10 linhas x 8 quadros 18x20, do PNG enviado) em `KAEL_SHEETS`. `kaelImg` escolhe andando baixo/cima/lados (espelha p/ esquerda) e dash; parado usa andando baixo. Estados visuais: dash usa a linha `slide`; tecla B = pulo (0,45 s, linha `pulando`); tecla N segurada = agachar (linha `agachando`, quadro 1 fixo, parado). Sem mudança de movimento, colisão ou dano. Pulo com elevação visual (até 14 px, sombra reduz); arma acompanha. Posição e colisão inalteradas. Outras skins usam o sprite atual.
2. [feito: espada] Animação de ataque do Kael por categoria. Espada: sheet `atk_espada` (8 quadros 18x20, do PNG enviado) aparece durante `swing>0`; espelha para a esquerda; arma separada oculta nesse momento. Mapa de ataque (`ATK_MAP`): espada→atk_espada; fogo e gelo→atk_cajado; livro→atk_livro. Arma nova `livro` (Livro de Magia, tipo `book`, leque de 5 projéteis arcanos, cd 0,55 s, custo 5, preço 140); ícone provisório gerado pelo jogo, aguardando PNG do autor. Orbe de vento volta ao visual padrão. Sheets atk_lanca, atk_martelo, atk_adaga e atk_arco estão embutidas, sem arma no jogo ainda. Os PNGs 2 a 7 foram reduzidos de 288×40 para 144×20 (média 2×2, alfa binário).
3. [feito: monstros] Monstros: sheets de 8 quadros embutidas para golem, goblin e esqueleto (`MON_SHEETS`). `monState(e)` escolhe o quadro: 0 parado, 1 andando (posicao mudou), 2 preparando (tele/wind/charge), 3 ataque (lunge/cast), 4 dano (fl), 5 atordoado (stun), 6 vida baixa (<30%), 7 derrotado: quadro de morte usado no efeito de desaparecimento (`killEnemy`, com a mesma altura de 24 px dos monstros). Novos: morcego (`morcego`, voa, sheet `mon_morcego`) e gosma arcana (`gosma`, sheet `mon_gosma`), sorteados em SPT das fases 2 e 3. Quadro 7 agora aparece no efeito de morte. Item 3 ficou sem pendências de código; a "tela de morte" citada antes ainda precisa ser definida pelo autor.
4. [feito: biomas] Biomas: pisos 16x16 do sheet do autor (`TILE_PX`) aplicados: grama (zonas 0, 1, 4), grama alta (pântano, zona 3), terra e cruzamento (caminho), pedra lajota e pedra musgo (montanha, zona 2) e água (`SP.agua`, em `drawWater`). Árvores do sheet (carvalho e pinheiro, `OBJ_PX`) substituem `SP.oak`/`SP.pine` na escala dos tiles; pedra grande do sheet substitui o veio de pedra (`VEIO.pedra`), com a arte centralizada em `drawVein`. Toco e pedras médias/pequenas entram como decoração no mundo aberto (`genVeg`, sem colisão, sem balanço). Objetos animados do sheet: fogueira (4 quadros, `DEC.fogueira`) e tocha (4 quadros, `DEC.tocha_anim`), colocados na Mina. Poço (1, com colisão) e placa (2) no mundo aberto (`PROP_PX`). Barraca (1, com colisão), bigorna com e sem lenha (1 cada, com colisão) e 3 baús decorativos (sem interação, os baús de loot usam a sheet dedicada de 4 estados (18×16 px por quadro, `fx_bau_loot`: fechado, abrindo, abrindo mais e aberto com moedas), animada em `updChests`) no mundo aberto (`PROP2_PX`). Detalhes do bioma do sheet (`BIO_PX`): arbusto substitui `SP.bush`; flores (amarela, azul, branca) substituem `SP.flor`; cogumelos, cercas, barril e caixas entram como decoração sem colisão no mundo aberto. Água: bordas de terra/grama do sheet (`borda_agua_esq`/`borda_agua_dir`) nas margens; no Pântano a água recebe um tom turvo (`waterTinted`). Pendente: arte própria de água para montanha (leito de pedra) e para as demais zonas; e a fogueira do hub usa a fogueira animada do sheet (4 quadros, `ANIM_SP.fogueira`), com o anel de pedra e os troncos ainda procedurais.
5. [feito: criaturas por bioma] Criaturas próprias por bioma: Lobo da Floresta, Cogumelo Esporo (vila/floresta), Rã Tóxica, Sanguessuga do Lodo (pântano), Aranha de Cristal, Besouro de Minério (montanha) integrados do sheet do autor (8 estados, tamanhos da especificação), com spawn leve por zona. Ataques: lobo recua antes do bote; cogumelo libera anel de esporos; rã alterna saltos e cuspe. Esqueleto do Pântano: variante de paleta musgo do Esqueleto Guerreiro (derivada do sheet, sem arte nova), nasce no pântano. Sanguessuga restrita à água rasa (tile de água com terra ao lado): nasce e se move só nessas bordas.
6. [feito: efeitos de combate] Efeitos de combate: impacto animado (`impactFx`), recuo (`kx`/`ky`), projéteis, fogo (queimadura), gelo (congelamento), água (molhado), veneno, eletricidade e vento, com reações entre elementos e hitstop em crítico. Verificado: cada elemento aplica seu estado sem erros.
7. [parcial] Ambiente vivo: ciclo dia/noite (`G.clock`, escurecimento `hubDark`), chuva e neblina no Pântano (`WX_RAIN`, `WX_FOG`), folhas (`WX_LEAF`), nevasca e vento por zona, vento na vegetação e sons de ambiente (pássaros, sapos, grilos). Pendente: animais visuais (precisam de arte do autor; não criei sprite).
8. [parcial] Padronização de tamanho e otimização de desempenho. Medido em 2026-12-22 (Chromium headless, sem GPU): `drawWorld` ~4 a 7 ms por quadro nas zonas testadas (vila, pântano, montanha), com vegetação já filtrada por viewport (949 no total, 50 a 120 visíveis); chão ~0,35 ms; entidades ~1 a 2 ms; luzes ~0,4 ms. Sem gargalo claro, então nenhuma otimização foi feita. Todos os monstros, inclusive o chefe, com altura única de 24 px (`MON_H`). Medição emulada (Pixel 5 no Playwright, sem GPU, 2026-12-22). Antes da otimização do `sway`, com CPU 4x mais lenta, a vila caía para ~29 fps. Depois de agrupar linhas com o mesmo deslocamento (saída em pixel idêntica, testada em 360 casos), a vila ficou em 60 fps nas duas condições e a masmorra também. Pendente: medir em aparelho real, porque a emulação não reproduz GPU nem navegador do celular.
9. [feito: efeitos de magia, Lote C] Sheets de 8 quadros para magias, com a lógica de dano intacta e o desenho procedural como reserva: Vórtice Arcano (`fx_vortex`), Prisão de Geada (`fx_geada`), Relâmpago em Cadeia (`fx_relampago`, desenhado em cada alvo atingido) e Pulso de Aurora (`fx_aurora`). Golem de Gelo com sprite do autor (`mon_golem_gelo`, 24 px). Prisão de Geada testada com o disparo completo: dano, congelamento (2,4 s) e animação juntos, sem erros.

## Corte de árvores (já implementado)
- Machado obrigatório, comprado na Loja (FERRAMENTAS), equipado com T.
- Ainda falta o quadro de corte do modelo de referência (figura 1 do caderno): usar a sequência de 8 quadros da espada/machado quando o PNG chegar.

## Expansão (em andamento)
- **Etapa 1 (diagnóstico e artes):** feita. Lista de artes em `ASSETS.md`, seção "Pedidos de arte — Expansão".
- **Etapa 2 (mão exclusiva):** feita e testada. Com ferramenta na mão, a arma não aparece. Q, teclas 1–9, clique na barra e ataque guardam a ferramenta. Usa só sprites existentes, sem arte nova.
- **Etapa 3 (instâncias encadeadas):** feita e testada com `scripts/registro/etapa3_teste.js`. Mina → Mina profunda (`mina_fundo`) com pilha de retorno (máx. 3 níveis). Sem arte nova; flag em `INST_FLAGS`.
- **Etapa 4 (mundo 15x):** feita. O mundo aberto passou de 110x72 para 440x270 tiles (15x a área). A área original fica nas mesmas posições (`scripts/registro/etapa4_teste.js`). Alcance: 116.157 tiles acessíveis a partir do início (`scripts/registro/etapa4_alcance.js`). Chunks de 16 tiles existem como função `chunkOf`, sem streaming. Terreno novo é só grama; regiões novas são placeholders (`TERRAS DO LESTE/SUL (PLACEHOLDER)`) até o roteiro.
- **Etapa 5 (picareta e frutas):** feita e testada com `scripts/registro/etapa5_teste.js`. Picareta: compra e reparo na forja (70 e 20 moedas, 30 de durabilidade), tecla Y para equipar; mina os 15 nós do mundo aberto (área nova). Frutas: 3 nós, E colhe sem ferramenta, recarga de 60 s. Sem arte: o nó de fruta mostra o texto `FRUTA (ARTE PENDENTE)` e a picareta na mão só aparece quando `SP.w_picareta` existir. A mina continua minerando sem picareta.
- **Etapa 6 (fazenda e construção):** feita e testada com `scripts/registro/etapa6_teste.js`. Lotes (6 tiles no leste): U enxada (ara), E planta trigo com sementes, O regador (60 s de água), crescimento de 5 estágios (15 s por estágio com água), H foice colhe (+2 colheita e +1 semente). Ferramentas de fazenda: 30 de durabilidade, compradas na forja junto com sementes (3 por 6 moedas). Construção: B coloca cerca na frente (2 madeira), cercas são sólidas e salvas; `penArea` detecta curral fechado (usado na Etapa 7). Sem arte: lotes e cercas mostram texto provisório. Não coberto por teste: a tecla B em si (testada a função `buildFence`).
- **Etapa 7 (animais):** feita e testada com `scripts/registro/etapa7_teste.js`. Galinha (ovo, 30 s), vaca (leite, 45 s), ovelha (lã, 60 s). Compra na forja (20, 60 e 40 moedas) e ração (5 porções por 5 moedas). Solte com L dentro de curral fechado. Animais ficam presos pelas cercas, comem com E (com ração), colhem produto com E quando prontos, se reproduzem em par adulto e alimentado no mesmo curral (cooldown 90 s), e crescem em 60 s. Limite de 12. Sem arte: texto provisório com nome e fome.
- **Etapa 8 (fechamento):** feita. `bash scripts/registro/etapa8_checklist.sh` roda os testes dos 17 itens (17/17 OK). Save migrado para IndexedDB (`aeth_save`), com migração automática do `localStorage` na primeira carga. Leite e lã testados (`etapa8_teste.js`). Limitações conhecidas: compra na forja e tecla B não têm teste de interface, só as funções; mundo expandido sem chunks de streaming; sem arte em lotes, cercas, animais e frutas. Dependem de arte (ver `ASSETS.md`) ou do roteiro para os cenários.

## Etapa 10 — Distribuição de biomas (mundo inteiro)
- Porcentagens informadas somam 105%; normalizadas proporcionalmente (/1.05) para 100%.
- Alvos (%): floresta 19,05 · planície 14,29 · montanha 11,43 · deserto 9,52 · tundra 9,52 · pântano 7,62 · encantada 7,62 · praia 6,67 · lago 4,76 · selva 4,76 · vulcânica 4,76.
- `generateBiomes(w)` mede o mundo 440×270 e grava `w.biome`, `w.biomeStats`. A área original do hub não muda de posição; lagos são o único terreno alterado (tile de água já existente), sem perto de vegetação, obstáculos, NPCs, cercas ou minérios.
- Teste: `scripts/registro/etapa10_bioma_distribuicao_teste.js` (tolerância 1 pp). Regressão etapa2–etapa9 e alcance: OK.
- Pendente: arte de chão para areia, neve, pântano, lava e selva (pedido ao usuário, conforme a regra de arte). Spawns de criaturas por bioma ainda não verificam se caem em água.
- Spawn (etapa 10): criaturas selvagens do mundo aberto não nascem mais sobre água (tile 4), exceto a sanguessuga, que só nasce em água rasa. Teste: `scripts/registro/etapa10_spawn_agua_teste.js` (pinta água sobre a zona de spawn; antes: 120 na água, agora: 0).

## Etapa 11 — Vilas e aldeões (área nova)
- 3 vilas fora do hub (`placeVillages`, centros em `VIL_CENTERS`), cada uma com Ferreiro, Comerciante e Fazendeiro em chão livre, sem água e fora da Vila original.
- Aldeões sem arte: sprite ausente mostra o texto **ARTE PENDENTE** (placeholder). Arte de aldeões ainda não foi enviada; pendente.
- Comércio pelo sistema de diálogo existente: Ferreiro abre a reforja; Comerciante vende materiais (preço base × nível); Fazendeiro vende 3 sementes de trigo por 6 moedas. Cada troca dá 15 XP; nível 1–5 (Novato a Mestre) aumenta o preço em 5% por nível.
- Estado salvo em `SAVE.vil`.
- Pendente: estoque limitado por aldeão, aldeões mais profissões (alquimista, taverneiro), e ofertas de armas do Ferreiro.
- Testes: `scripts/registro/etapa11_vilas_npc_teste.js`. A `etapa4_teste` agora ignora NPCs de vila, porque são adições e não alteram a Vila.

## Etapa 12 — Escolas de magia
- 3 escolas agrupam as 12 magias do grimório: Elemental (lança, maré, geada, relâmpago), Natural (obsidiana, vácuo, raízes, aurora), Arcana (vórtice, sombra, fenda, pacto).
- Professores na área nova (`placeSchools`), sem arte (texto "ARTE PENDENTE"). Aula: 10 moedas, +5 XP em cada magia da escola.
- Nível por magia (1 a 5) pelo XP em `SAVE.mag`: 10 / 25 / 50 / 90 XP. Cada lançamento dá +1 XP. Nível reduz o custo de energia em 4% por nível (lança: 10 → 8 no nível 5). Pacto Carmesim custa vida e não muda.
- Pendente: arte dos professores; progressão de magia fora da masmorra; dano por nível (não implementado); sem missões de escola.
- Testes: `scripts/registro/etapa12_escolas_teste.js`. A etapa 8 teve 1 falha intermitente em ~25 execuções (leite não coletado); não reproduzida em 20 execuções seguidas.
- Dano por nível (etapa 13): cada nível de magia acima do 1 soma 5% ao dano das magias de efeito imediato (projétil, geada, raízes, aurora, lança, vácuo, maré e relâmpago). No nível 5, +20%. Aplicado só durante o lançamento (`withMag`), então o corpo a corpo não muda. Pendente: magias com dano aplicado depois do lançamento (vórtice, sombra) ainda não recebem o multiplicador.
- Teste: `scripts/registro/etapa13_dano_magia_teste.js` (dano da lança no nível 1 vs 5: 24,2 → 29,04, razão 1,2).
- Sombra (etapa 14): o aliado guarda o multiplicador de nível no momento da invocação (`mult`) e o aplica em cada golpe. Nível 5: golpe 9 → 10,8. Teste: `scripts/registro/etapa14_sombra_dano_teste.js`.
- Vórtice do Crepúsculo (etapa 15): causa dano no núcleo (26 px) a cada 0,5 s, além de puxar inimigos. O nível da magia é guardado no lançamento (`mult`) e aplicado a cada tique: nível 5 = +20%. Teste: `scripts/registro/etapa15_vortice_dano_teste.js` (5,5 → 6,6).
- Missões das escolas (etapa 16): cada escola tem missões próprias, entregues pelo professor. Elemental: lançar 10 e 40 magias elementais, e fazer 3 aulas. Natural: lançar 10 e 40 magias naturais. Arcana: lançar 10 e 40 magias arcanas. Os contadores são `mc_elemental`, `mc_natural`, `mc_arcana` e `aulas`, em `SAVE`. Recompensas em moedas. Teste: `scripts/registro/etapa16_missoes_escolas_teste.js`.
- Missões de nível 5 (etapa 17): cada feitiço tem uma missão "MESTRE DE <feitiço>", com progresso de 0 a 5 no nível atual, recompensa de 80 moedas. Entregue pelo professor da escola do feitiço. Teste: `scripts/registro/etapa17_missoes_nivel5_teste.js`.
- Custo de magia com desconto (etapa 18): HUD da magia ativa, grimório e reembolso da Fenda (sem espaço) usam `spCost`, o mesmo valor cobrado. Antes mostravam o custo base. Teste: `scripts/registro/etapa18_custo_hud_teste.js` (verificação de código-fonte e do cálculo, não de pixels na tela).
- Revisão de código (etapa 19): Mare e Rel só contam XP de magia quando o feitiço é lançado (sem recarga e com energia). Antes contavam mesmo bloqueados. Plantações ganham margem de 1 tile contra lagos. Diálogo de NPC sem retrato não quebra mais. Teste: `scripts/registro/etapa19_xp_cooldown_teste.js`.
- Decisões aprovadas (etapa 20): inimigos não entram mais em água (tile 4); a Sanguessuga continua nadando na borda rasa. Cada aldeão aceita 1 venda de materiais e 2 pacotes de sementes por dia (data do sistema; saves antigos funcionam). Teste: `scripts/registro/etapa20_decisoes_teste.js`.
- Pendente: alquimista e taverneiro como aldeões. Já existe um NPC "alquimista" no diálogo (vende poção), então é preciso decidir se a nova versão substitui ou convive com ela. Biomas do mundo continuam só como dados, sem efeito visível.
- Alquimista substituído (etapa 21): o NPC fixo "alquimista" saiu do mundo e do diálogo. Agora há um aldeão alquimista por vila (3 no total, 12 aldeões no mundo), com a poção de vida por 30 moedas. Sem arte própria: aparece com "ARTE PENDENTE". Teste: `scripts/registro/etapa21_alquimista_teste.js`. Taverneiro ainda pendente de desenho.
- Taverneiro (etapa 22), primeira fatia: um taverneiro por vila (15 aldeões no total). Oferece quarto por 10 moedas (restaura vida e energia cheias, ganha XP) e rumores (textos por vila). Teste: `scripts/registro/etapa22_taverneiro_teste.js`.
- Taverneiro, pendente (depende de decisão do usuário): (a) alimentos Pão, Sopa, Peixe assado, Ensopado e Refeição reforçada não existem como itens no jogo; precisam ser criados como itens com arte. (b) Avançar o horário até a manhã: o jogo não tem ciclo de dia/noite. (c) Mana: o jogo usa energia (`P.en`). (d) Compra de peixes, frutas e ingredientes do jogador: peixe e fruta não existem como materiais. (e) Refeição com defesa: exige decidir se é buff temporário (`addBuff`) ou armadura (`P.armor`). (f) Rumores sobre locais exatos: hoje são frases gerais.
- Alimentos e ingredientes (etapa 23): 35 ícones 16×16 integrados (`assets/food/`, recorte de `folha_alimentos_original.webp`, sem alterar o original). Embutidos no HTML como `FOOD_ART`.
  - Inventário: faixa "COMIDA E INGREDIENTES" no painel de inventário. Clique em alimento para comer (só se precisar de vida, energia ou tiver buff).
  - Taverneiro: COMPRAR (alimentos, bebidas, ingredientes; paginado, 4 por página) e VENDER INGREDIENTES (metade do preço de compra).
  - Efeitos: vida e energia instantâneas; buffs reaproveitados (`regen`, `carga`) e novos: `firme` (bloqueia metade dos golpes por 30 s, em `hurtP`) e `vigor` (+10% de dano por 30 s, em `hitEnemy`).
  - Salvamento: novo campo `SAVE.itens` (padrão vazio, compatível com saves antigos).
  - Teste: `scripts/registro/etapa23_comida_teste.js`.
  - Decisão em aberto: ovos e leite dos animais continuam em `SAVE.produtos` (sem consumidor). Os ingredientes `ovos` e `leite` da taverna estão em `SAVE.itens`. Falta decidir se devem ser unificados.
  - Pendente: cozinha/receitas (ingredientes ainda não têm uso além de venda), efeito de horário do dia (o jogo não tem ciclo de dia).
- Unificação de ovos e leite (etapa 24): galinha e vaca agora adicionam `ovos` e `leite` em `SAVE.itens`, o mesmo estoque da taverna e das futuras receitas. Lã continua em `SAVE.produtos`, sem consumidor.
  - Migração: `prodMigra()` roda ao carregar e após a leitura do IndexedDB. Transfere `produtos.ovo` e `produtos.leite` para `itens`, remove a chave legada e apaga `produtos` se ficar vazio. Idempotente.
  - Teste: `scripts/registro/etapa24_produtos_unificados_teste.js` (migração, remoção do campo, coleta, venda, salvamento). `etapa8_teste.js` atualizado para ler o leite de `SAVE.itens`.
- Cozinha e receitas (etapa 25): o taverneiro ganhou COZINHAR e o menu COMERCIO (agrupa COMPRAR e VENDER INGREDIENTES, para manter 6 opções no diálogo).
  - Receitas usam só itens de `SAVE.itens`. Mostram [OK] ou [FALTA] e, sem ingredientes, não consomem nada.
  - Equilíbrio: custo de compra dos ingredientes é menor que o preço do prato em todas as receitas (checado no teste). Pratos não podem ser vendidos, então não há ciclo de lucro.
  - Receitas removidas por custarem mais que o prato: suco_frutas, bebida_aventureiro, pao_integral (sem receita). Continuam disponíveis só para compra.
  - Teste: `scripts/registro/etapa25_cozinha_teste.js`. Etapas 23 e 24 passam a abrir COMERCIO antes de comprar/vender.
- Monstros por bioma (etapa 26): o mundo aberto sorteia cada criatura selvagem a partir do mapa de biomas (`w.biome`), não de retângulos fixos. Zona 1 = Floresta, zona 2 = Montanha, zona 3 = Pântano. Candidatos são calculados uma vez por bioma e ordenados pela distância ao ponto de origem. Teste: `scripts/registro/etapa26_monstros_bioma_teste.js`.
  - Resolvido: os 11 biomas têm monstros próprios (ver "Monstros por bioma com a arte do autor").
  - Pendente: desenho do piso por bioma (exige arte), casas das vilas, entrada de caverna, árvores e veios por bioma (regras a definir).

## Etapa 27 — Piso por bioma no mundo aberto

- `drawTiles` usa `w.biome` no mundo aberto (`w.id==='open'`). Biomas com sprite existente (montanha, tundra, vulcanica) recebem o piso próprio; os demais mantêm `hubFloor`.
- Teste: `scripts/registro/etapa27_bioma_render_teste.js` (conta tiles desenhados com o piso de gelo na tundra e zero na planície).
- Regressão etapas 2 a 27: 28/28.
- Pendente: arte de piso para planície, floresta, deserto, pântano, encantada, praia, lago e selva (ver `docs/ASSETS.md`).

## Próximo passo: Fase 2 — Vilas, casas e interiores (planejada, não iniciada)

- Escopo: lógica de posição, colisão e porta das casas (`w.doors`); interiores existentes preservados; posições das 3 vilas mantidas.
- Pendente de arte: fachadas das casas e entrada de caverna. Sem arte aprovada, usar `ARTE PENDENTE`.
- Pendente de decisão do usuário: redesenho de HUD/acampamento a partir das referências `92699592-8795-4a28-815a-3ef366a1763e.webp` e `watermarked_img_875295637236740029.jpg`. Não iniciado: depende de aprovação de arte.

## Etapa 28 — Portas, interiores e colisão (Fase 2)

- Validado sem alteração de código: as 7 portas do mundo aberto entram no interior certo, a saída devolve à posição de origem sem re-entrar em loop, a cadeia `mina -> mina_fundo` volta com profundidade correta, e as paredes do interior bloqueiam.
- Vilas: 3 vilas e 15 aldeões mantidos (teste).
- Teste: `scripts/registro/etapa28_portas_interiores_teste.js`.
- Correção de teste: `etapa8` passava a falhar por esperas fixas (400 ms e 1500 ms) para o IndexedDB; agora espera a condição real, com limite de 8 s.
- Pendente de arte: fachadas das casas e entrada de caverna (ver `docs/ASSETS.md`).

## Etapa 29 — Minas e veios (Fase 3)

- Veios do mundo aberto (`openVeins`, 15 nós): mineram só com picareta equipada (tecla Y), gastam durabilidade, esgotam, persistem em `SAVE.veins['open:i']`, reaparecem por `refreshVeins` e restauram o estado salvo em `openVeins`.
- Teste: `scripts/registro/etapa29_minas_veios_teste.js` (inclui mineração pela tecla E).
- Mina interior: passou a exigir picareta equipada (tecla Y) e gastar durabilidade, igual ao mundo aberto (linha 716 chama `mineOpen`). Decisão do usuário, validada pelo teste.
- Pendente de arte: sprite da entrada de caverna no mundo aberto (ver `docs/ASSETS.md`).

## Etapa 30 — NPCs e comércio (Fase 4)

- Validado sem alterar o jogo: 15 aldeões, um alquimista e um taverneiro por vila; poção de vida 30 moedas; quarto 10 moedas com recuperação; rumores; venda de materiais 1 por dia; sementes 2 por dia.
- Teste: `scripts/registro/etapa30_npcs_comercio_teste.js`.
- Pendência de arte: os 15 aldeões mostram `ARTE PENDENTE` (ver `docs/ASSETS.md`, Fase 4).

## Etapa 31 — Sistemas restantes (Fase 5)

- Auditoria: magias (12), animais (3), agricultura, cercas e reforja já existem e foram validados sem alterações.
- Áudio da Safe Zone: chiado reduzido (`crackle` 0,7 para 0,2). Oscilação do fogo pendente de escuta.
- Guildas: sem sistema no jogo; decisão de design pendente.
- Teste: `scripts/registro/etapa31_sistemas_auditoria_teste.js`.

## Etapa 32 — Validação final (Fase 6)

- Saves antigos: `SAVE.produtos` (ovos/leite) migra para `SAVE.itens`; campos ausentes são normalizados; `skin` fora da faixa volta a 0; save corrompido e ausência de save não quebram o jogo. Teste: `scripts/registro/etapa32_save_antigo_teste.js`.
- Estabilidade: etapa 8 passou a repetir a coleta de leite/lã (5 tentativas, 200 ms cada) em vez de um único `E` com espera fixa. Validado com 8 execuções paralelas (8/8).
- Regressão completa: etapas 2 a 32 (33 testes), 33/33.

### Relatório final

1. Implementado e testado: piso por bioma no mundo aberto (etapa 27); portas, interiores e cadeia da mina (etapa 28); veios, picareta e esgotamento, inclusive na mina interior (etapas 29); NPCs, alquimista por vila, poção 30, quarto 10 e limites diários (etapa 30); magias, animais, agricultura, cercas e reforja (etapa 31); migração de saves antigos (etapa 32).
2. Implementado sem teste visual ou sonoro: chiado da Safe Zone reduzido de 0,7 para 0,2 (etapa 31). Depende de escuta no navegador.
3. Parcialmente implementado: pisos de bioma só para montanha, tundra e vulcânica; faltam floresta, planície, deserto, pântano, encantada, praia, lago e selva. Oscilação do fogo na Safe Zone não alterada.
4. Pendente por falta de arte, conteúdo ou decisão:
   - arte: pisos de 8 biomas, fachadas das casas das 3 vilas, entrada da caverna, sprites dos 15 aldeões (mostram `ARTE PENDENTE`);
   - decisão de design: guildas (sem sistema no jogo), minerais e árvores por bioma, listas de monstros dos 8 biomas restantes;
   - escuta: oscilação do fogo na Safe Zone.
   Detalhes em `docs/ASSETS.md`.

## Correção: zona 4 de monstros e visibilidade na dungeon (etapa 26)
- `SPAWN_BIOME[4] = 'planicie'`: treant, besta, urso e javali (zona 4 de `NEW_W`) passam a nascer na planície, onde estão os pontos do mapa. Guarda `if(bi<0)continue` mantida.
- `drawWorld()`: monstros vivos e jogador são redesenhados após `drawLights()`, para não serem lavados pelo véu do bioma. O véu da dungeon segue em `globalAlpha=.45`.
- `etapa26_monstros_bioma_teste.js` lê o mapa `SPAWN_BIOME` do próprio HTML e falha se alguma zona de `NEW_W` não estiver mapeada.
- Não alterado: `rollWeapon()` e a conversão de armas repetidas em moedas (`gotWeapon()`).
- Pendente de verificação visual: contraste dos monstros na dungeon (checar no navegador).

## Auditoria do mundo aberto: frestas entre tiles e placeholders (pós PR #20)
- Causa das frestas pretas: sprites `VT.floor_masmorra` têm colunas com alpha 0 (variante 0 nas colunas 0–1; variante 3 nas colunas 14–15). Nessas colunas aparecia o fundo escuro. Correção no código: base `#6f706a` (média dos pixels opacos do piso) antes de desenhar cada piso em `drawTiles`. Os PNGs não foram alterados.
- Medição (pixels do canvas, montanha): luminância da coluna 0 passou de ~12 para ~61, igual ao restante da célula.
- Mistura de pisos: não é vazamento. `openBiomeFloor` só usa sprite para montanha, tundra e vulcânica; caminho e pedra mantêm `hubFloor`; os demais biomas usam grama. Não alterado.
- `ARTE PENDENTE` de NPC: substituído por contorno 12×16 + rótulo `[NPC]`. Sem sobreposição de texto longo.
- Casas das vilas do mundo aberto: não são desenhadas. `drawHouse` só aparece no menu e na decoração do hub. Pendente de decisão de placeholder (footprint) e arte aprovada.
- Não auditado nesta rodada: vegetação (`genVeg`), entrada de caverna/mina no mundo aberto e animais.

## Placeholders do mundo aberto: caverna e animais (etapa 34)
- Entrada da mina em (480,140): sem sprite; agora contorno 16×16 + rótulo `[CAVERNA]`.
- Animais (galinha, vaca, ovelha): sem sprite; agora contorno 12×16 + rótulo `[NOME]` (`F` para filhote, `!` para pronto), cor pela fome.
- Vegetação auditada: 949 objetos, todos os tipos com sprite.
- Pendente: arte da entrada de caverna e dos animais.

## Drop de armas: baú de recompensa do andar (etapa 35)
- Sala de chefe: o baú de recompensa do andar agora tem 75% de chance de arma (`andar:true`). Antes era garantido (`rare`).
- Baús comuns mantêm 25%; baús de tesouro e secretos mantêm a garantia.
- Monstros comuns mantêm 3% (decisão do usuário; o documento pedia 2,5%).
- Pendente: raridades com seis tiers (Lendária e Mítica). `RARN` tem 4 nomes e `RARW` tem seis pesos, com o último em 0.

## Raridade: sexto tier exibido como MITICA (etapa 36)
- O sexto tier (`RARN[5]`) passa de `ESPECIAL` para `MITICA`, mantendo o padrão sem acento dos demais nomes.
- Peso no sorteio segue 0. Só a Coração de Nyxalia usa esse tier, como arma única da trama. Nenhum save é afetado, pois saves guardam ids.
- `ESPECIAL` das árvores (`TREES_T`) não foi alterado.

## Vilas do mundo aberto: placeholder estruturado (etapa 37)
- Não há fachadas de casa para as vilas (nenhum sprite de casa é desenhado no mundo aberto).
- Cada vila ganha um contorno 40x24 no centro e o rótulo `[VILA N]`, no mesmo padrão da caverna e dos animais. Sem arte nova.
- Resolvido: ver "Casas das três vilas". O contorno só aparece sem `web2d/casas_vilas.js`.

## Fase 2, etapa 1: resolucao fisica 1344x756
- Canvas fisico 1344x756 (16:9, igual ao 480x270 logico). Desenho continua em coordenadas logicas 480x270 via `SC=CW/W` (2.8).
- Duas redefinicoes de transformacao (loop e `drawLights`) passaram a usar `SC`. `lp()` (mouse) segue em coordenadas logicas.
- `fit()` escala pelo tamanho fisico; sem mudanca de layout nem de gameplay.
- Proximas etapas: HUD e distancias em escala, T=72, MON_H=64, pisos dos recortes.

## Fase 2, etapa 2: HUD na folha de padroes
- HUD desenhado em grade propria de 672x378 (1 unidade = 2 px fisicos) por `hudSpace()`, que tambem converte os cliques. O mundo segue em 480x270.
- Medidas: status 132x76, barras 78x12, moedas/pocoes 36x14 e 32x14, nome do bioma 160x22, mapa 82x112, pausa 16x16, BAG/MAG 24x16, armas 112x44, slot 22x22, dash 32x34, magia 76x34.
- Barra segmentada por ponto ate 13 pontos; energia continua.
- Tres slots de arma por pagina; setas, Q e teclas 1-9 alcancam as demais.
- Mantidos: armadura (nao ha MP no jogo), DASH no SHIFT, F/R como recargas proprias, magia no V. Sem arte nova: retrato e icones existentes.
- Teste: `scripts/registro/etapa38_hud_padroes_teste.js`.

## Fase 2, etapa 3: camera do mundo (blocos de 72 px)
- `VS=4.5` px fisicos por unidade do mundo (antes 2,8): bloco de 16 aparece com 72 px. `CVW x CVH` (298,7 x 168) e a area visivel.
- `T`, velocidades, colisoes, posicoes e saves nao mudaram. HUD, menus e toque seguem em 480x270.
- `updCam()` segue o jogador tambem nas salas da masmorra; folga em cima e embaixo faz a barra do HUD cobrir so parede.
- Mira do mouse convertida por `VZ`; luzes, clima e recorte de vegetacao usam a area visivel nova.
- Teste: `scripts/registro/etapa39_camera_teste.js`.

## Fase 2, etapa 4: altura dos monstros
- `MON_H=70/VS`: todo monstro comum aparece com 70 px na tela (antes 108 px).
- `BOSS_H=80/VS`: chefes aparecem com 80 px. Substitui a regra de altura unica, por decisao do autor.
- Muda so o desenho. Area de acerto (`e.r`), dano, vida e velocidade seguem iguais.
- Barra de vida e icones de estado agora ficam junto do topo desenhado; antes usavam a altura do sprite original. Sombras reduzidas na mesma proporcao.
- Teste: `scripts/registro/etapa40_monstros_teste.js`.

## Monstros por bioma com a arte do autor
- 60 criaturas novas (11 biomas, 5 ou 6 por bioma) substituem os monstros antigos no mundo aberto e em todas as masmorras. Só o cervo continua, como animal.
- Elenco em `MB_DEF`: nome, comportamento (`ED[k].ai` reaproveita a IA existente), ajustes, direção de cada quadro e quadros de repouso, andar, preparo e ataque. `monBio(e)` escolhe o quadro.
- Escala pelo corpo em repouso (`h0`): 70 px na tela; golpes com braço erguido ou efeito passam disso. Chefes com 80 px, arte em `BOSS_ART`.
- Mundo aberto (até a etapa 42; hoje ver etapa 43): `spawnBiomas()` punha 4 de cada criatura (`MB_QTD`) no próprio bioma, longe de moradores. As do lago nascem na água; lúcio e serpente do lago não saem dela.
- Os tipos antigos seguem definidos em `ED`, sem aparecer, porque emprestam a IA e são usados nos testes.
- Menu: painel da direita (vida, escudo, energia, JOGAR) 10% menor (`MP=.9`).
- Teste: `scripts/registro/etapa41_monstros_biomas_teste.js`.

## Fase 2, zoom do mundo em 0,70
- Escala nova = escala atual x 0,70: `VS=ZOOM_BASE*ZOOM` = 4,5 x 0,70 = 3,15 px por unidade. Bloco de 16: 72 -> 50,4 px. Área visível: 298,7 x 168 -> 426,7 x 240 unidades.
- `MON_H=70/ZOOM_BASE` e `BOSS_H=80/ZOOM_BASE`: monstros e chefes reduzem junto com o mundo (49 e 56 px na tela).
- Escala fracionária sem borrão: `drawWorld` instala `SNF` no contexto só enquanto desenha o mundo; blocos e retângulos arredondam as duas bordas (sem frestas), sprites mantêm base e centro. Suavização desligada em tudo, inclusive nos monstros.
- HUD, menus, coordenadas, colisões e distâncias não usam `VS`. A folga das salas e interiores (`updCam`) passou a ser em px físicos, para o HUD continuar cobrindo só parede.

## Mundo aberto em territorios e chunks (etapa 43)
- Substitui a distribuicao da etapa 10, o piso da etapa 27 e os nascimentos da etapa 26 no mundo aberto.
- `generateBiomes`: 11 territorios continuos (`TERR` = centros), 1/11 da area cada, `SEMENTE` fixa. Area original (110x72) inteira na planicie, sem mover nada. Agua nova so no miolo do lago e no mar da praia.
- `genChunks`: 28x17 chunks (`CHUNK = 16`) com id, coordenadas, bioma, ocupacao, terreno, recursos, animais, monstros, pontos de nascimento (`nasc`), cenario (`deco`) e estado. Densidade e limites em `MUNDO`.
- `mundoAtualiza`: carrega criaturas a ate 2 chunks do jogador e descarrega alem de 3. Monstro nao sai do proprio bioma nem entra na Vila; morto so volta ao reentrar no mundo aberto (como antes).
- Arte: `web2d/cenario_biomas.js`, gerado por `scripts/fatiar_cenario_biomas.py` das folhas "Pisos e detalhes" (recorte sem redesenho). Cenario em `CENA`, piso em `PISO`. Sem o arquivo, vale o piso antigo.
- Animais de ambiente em `BICHO`/`BICHO_BIO`: 19 recortados das mesmas folhas (uma pose cada; o movimento e deslocamento e espelhamento) e o cervo que ja existia, na floresta.
- Arvores dos territorios usam o mesmo sistema de corte e as mesmas chaves do save (`treeKey`).
- F4 liga e desliga a depuracao (limites dos chunks, bioma, estado, pontos de nascimento). Comeca desligada.
- Pendente de arte: animal de ambiente para a vulcanica; galinha, vaca e ovelha da criacao; minerios e itens soltos das folhas nao foram usados para nao parecerem coletaveis.

## Altura dos monstros: 85 e 100 px
- `MON_H=85/VS` e `BOSS_H=100/VS`: tamanho real na tela, já com o zoom 0,70 (antes 49 e 56 px). Substitui as medidas das seções anteriores.
- Muda só o desenho e a sombra dos monstros comuns. Área de acerto, dano, vida e velocidade seguem iguais.

## Loot, raridades e classes
- Lista completa de armas, chances, pesos e magias por classe: `docs/ARMAS.md`, gerado por `node scripts/gerar-armas.js`.
- Chance de arma do monstro comum: 10% (`LOOT.monstro`; era 25%). Baús e chefes não mudaram.
- Substitui as chances anteriores (monstro 3%, baú comum 25%) e a tabela antiga do `rollWeapon()`. A conversão de arma repetida em moedas continua em `gotWeapon()`, como última proteção.
- `CLS`: escolas, arma inicial e atalhos F/R de cada classe. `podeMagia()` é conferida em `lancaMagia()`, `skillWater()`, `skillArcane()`, `magGain()`, no grimório e nos professores; `usavel()` em `owned()`, `fire()` e `equipaArma()`; `podeReceber()` na coleta e na loja.
- `SAVE.weapons` continua um mapa único id → reforja. Cada arma nova pertence a uma classe (`cls`), então o inventário de um personagem não aparece no de outro.
- Saves antigos (`lootMigra()`, uma vez): nada é apagado. `SAVE.herd` marca as armas que já existiam e `SAVE.hcls` os personagens que já jogavam. Arma antiga de escola proibida fica na bolsa, bloqueada, e pode ser vendida ou guardada.
- Arte: nenhuma nova. As armas usam os sprites que já existiam e as nove magias novas usam ícones e efeitos existentes.
- Decisão: baú da sala do chefe segue em 75%; 100% vale para baú secreto e sala do tesouro.
- Teste: `scripts/registro/etapa44_loot_classes_teste.js`.

## Personagens: jogáveis, Vila e Safe Zone
- Arte do autor em `web2d/personagens.js`, gerado por `scripts/fatiar_personagens.py` (recorte sem redesenho): 6 jogáveis, 20 NPCs da Vila de Aetherion, 7 da Safe Zone, 15 moradores das três vilas e 3 professores, 10 poses cada. Sem o arquivo, valem os sprites antigos.
- Só a imagem mudou. Posições, colisão, alcance, serviços e saves são os mesmos; o corpo tem cerca de 70 px na tela (`PERS_H=70/VS`; eram 63).
- NPCs: `npcArte()` escolhe a folha da Safe Zone (`s_`) dentro dela e a da Vila (`v_`) no resto, inclusive interiores. `npcPose()` alterna repouso e tarefas. Os retratos do diálogo saem do mesmo quadro.
- Jogáveis: `PERS_AN` define andar, golpe, magia e impulso por classe. A arte já traz a arma da classe na mão, então a arma equipada aparece nas costas e some quando há ferramenta na mão. As folhas só têm vista de frente/direita: a esquerda é espelhada e não há pose de costas nem de agachar.
- Sedna, Guardião das Almas, Escriba, Baú e Vesper atendem também na Vila, com os mesmos serviços da Safe Zone, onde continuam. O Alquimista do Capuz Verde voltou ao lugar e ao diálogo originais (poção de vida por 30), sem tirar os alquimistas das três vilas. Posições em `VILA_SERV`, criadas depois da geração do mapa: vegetação, recursos e saves não mudam.
- Moradores e professores (`p_<id>`): recortes das folhas de Ferreiros, Comerciantes, Fazendeiros, Alquimistas, Taverneiros e Professores de magia, um desenho diferente por NPC. Cada folha tem escala própria, guardada em `ref`. `NPC_RIT` dá o ritmo do trabalho contínuo de ferreiros e fazendeiros. Linhas de caminhada, retratos e itens soltos das folhas não são usados.
- Teste: `scripts/registro/etapa45_personagens_teste.js`.

## Casas das três vilas
- Arte do autor em `web2d/casas_vilas.js`, gerado por `scripts/fatiar_casas.py` das folhas `Casas` de Ferreiros, Comerciantes, Fazendeiros, Alquimistas e Taverneiros (recorte sem redesenho). 15 casas diferentes, uma por morador, no tamanho original (1 px da folha = 1 px da tela).
- `CASA_POS` dá a posição em volta do centro da vila, aberta para o sul. Vilas e moradores ficam no mesmo lugar. `poeCasas()` roda depois do mapa pronto: vegetação, veios, monstros e chaves do save não mudam; sai só o enfeite que ficaria debaixo da casa.
- A base é sólida (dois retângulos por casa) e não aceita cerca. Quem passa por trás continua visível: a casa fica translúcida.
- As casas das três vilas e os prédios das escolas não têm interior: as portas são só desenho.
- Vila de Aetherion (`CASA_VILA`): casa, santuário, taverna, arquivo, forja e loja trocam o desenho por código pela arte das folhas de Viajantes, Magos e aprendizes, Líderes de vilas, Ferreiros e Comerciantes. As portas e os interiores são os mesmos; a soleira do desenho (`ax`, `b`) cai na porta antiga. A base sólida acompanha a largura do desenho novo. Na Safe Zone, forja e loja seguem com o desenho antigo.
- Escolas: um prédio da folha de Professores de magia atrás de cada professor.
- Sem o arquivo, voltam os desenhos e as bases sólidas antigos.
- Teste: `scripts/registro/etapa46_casas_vilas_teste.js`.

## Dano, câmera e vida baixa
- Causa dos quadros perdidos: em `monBio()`, o arredondamento podia dar índice -1 no primeiro quadro do golpe. A exceção parava o desenho no meio (sem HUD e, às vezes, sem o jogador). O índice agora tem limite.
- `seguro()` isola o desenho de cada objeto e `anota()` guarda os 60 últimos erros em `window.__err`. Erro na atualização não impede o desenho nem a câmera.
- Câmera: o tremor é suave, de no máximo 2 unidades (6 px), e entra antes do limite do mapa. A câmera segue ativa durante a morte e as pausas curtas.
- `parada()`: pausa de impacto de até 0,08 s, só na mudança de fase e na morte do chefe. O crítico não pausa mais o jogo. As teclas apertadas na pausa não se perdem.
- Recuo do jogador (`recua()`): cerca de 9 unidades em 0,14 s, com as colisões de `moveE`. A força é trocada, não somada; o dash cancela.
- Invulnerável: transparência suave no lugar de sumir. `whiten()`/`tint()` usam cache.
- Vida baixa (até 34%): vinheta, contorno na barra e um aviso sonoro. Só visual e som (`G.perigo`).
- Teste: `scripts/registro/etapa47_dano_camera_teste.js`.

## Poderes de classe (36)

- `PODERES`: seis por personagem, a sexta é a suprema. Entram no fim de `SPELLS`, então as 21 magias anteriores, seus índices, atalhos (F, R, V, C) e saves não mudam. `cls` prende o poder ao personagem em `podeMagia()`; o lançamento passa por `lancaMagia()`, que confere classe, recarga e energia.
- Uso: clique no espaço da barra, teclado numérico 1–6, ou a tecla à esquerda do 1 (`'` no ABNT2, `Backquote`) para os números 1–6 lançarem poderes em vez de trocar de arma. Também dá para equipar no grimório e lançar com V. Funciona na masmorra e no mundo aberto.
- Barra (`drawPoderes`): seis espaços acima das armas, só em combate. Recarga cobre o ícone e conta os segundos; vermelho = falta energia.
- Conversões da especificação: "mana" é a energia do jogo (a regeneração já era +2/s na masmorra); distâncias em pixels de tela (÷ `VS`); dano igual ao da especificação no nível 1, crescendo como as outras magias; 30 pontos de vida = 1 coração (cura 60 → 2, 180 → 6, escudo 110 → 4, 15/s → 1 a cada 2 s); "25% de defesa" = 25% de chance de bloquear dentro do círculo.
- Recarga em tempo de jogo, não em `Date.now()`: com relógio real ela correria com o jogo pausado.
- Estados novos em `marca()`: `lento`/`lenT`, `preso`, `cego`. Chefes sofrem dano e lentidão, mas não prisão, congelamento nem cegueira, como já era.
- Aviso no solo (`avisa()`): círculo ou cone transparente com borda pontilhada; o dano sai quando o aviso termina.
- Não existem no jogo e não foram criados: atributos Inteligência/Vontade e aliados jogáveis.
- Arte: nenhuma nova. Ícones e efeitos reaproveitam os do jogo (`ic`, `FOLHA`, `boom_*`). O catálogo de ícones e as seis folhas de armas citados na especificação não foram recebidos.
- Teste: `scripts/registro/etapa48_poderes_teste.js`.

### Arte dos poderes

- Fonte: folha do autor com os 36 ícones e efeitos, folha do Tecedor, folhas das seis armas e grimórios. Nenhuma imagem nova foi gerada por IA: os quadros intermediários são os mesmos desenhos movidos, girados, ampliados ou desfeitos em blocos (`scripts/fatiar_poderes.py`).
- Arquivos: `assets/skills/<personagem>/{icons,projectiles,effects,animations}/<ID>.png`, `assets/skills/catalogo_poderes.png` e `web2d/poderes_arte.js` (o que o jogo carrega).
- Fases por poder: `surge`, `ciclo`, `impacto`, `fim`; conjuração com a arma do personagem.
- No solo: linha (projéteis), cone, fogo, gelo, terra, cura, proteção, vazio; a suprema tem anel duplo.
- Barra: ícone próprio, recarga, faixa de energia, moldura do escolhido, losango na suprema e dica ao passar o cursor.
- Fichas técnicas e inventário das magias antigas: `docs/PODERES.md` (`node scripts/gerar-poderes.js`).
