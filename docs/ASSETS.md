# Assets visuais personalizados

Arraste imagens (PNG/WEBP/JPG/GIF) para a janela do jogo, ou use Pausa > AUDIO > ARQUIVOS (funciona no celular). Ficam salvas no navegador (IndexedDB) e substituem o sprite gerado, sem alterar o original. "LIMPAR ARQ." restaura tudo.

Nome do arquivo: `categoria_id.ext`. Imagem larga (largura >= 1,5x altura) vira tira de quadros lado a lado.

| Categoria | Exemplo | O que substitui |
|---|---|---|
| npc | npc_dorn.png, npc_escriba.png | sprite do NPC (2 quadros) |
| portrait | portrait_dorn.png | retrato no dialogo (44x49) |
| monster | monster_orc.png | sprite do inimigo (ids de ED: rata, goblin, orc, lobo...) |
| boss | boss_gelo.png (trama, gelo, selva, deserto, masmorra) | sprite do chefe (2 quadros) |
| weapon | weapon_espada.png | sprite e icone da arma (id da arma) |
| skin | skin_1.png | personagem N (4 quadros) |
| floor / wall / walltop | floor_0.png, floor_gelo.png | tiles do bioma: 0-5 (trama) ou gelo, selva, deserto, masmorra; floor_hub = grama da vila |
| fx | fx_boom_fire.png | animacao (tira): hit_fire, boom_ice, muzzle, dust... |
| item | item_osso.png | icone de material (10x10) |
| bg | bg_menu.png | fundo do menu principal |

A imagem e reduzida ao tamanho do sprite original mantendo proporcao (tiles e fx esticam). Prefira arte ja no tamanho final.
Audio continua com `music|sfx|amb|voice_id.ext` (ver AUDIO.md).

# Bau e inventario
- Bau (NPC Bau > GUARDAR ARMAS): move armas entre bolsa e bau mantendo o nivel; sempre fica 1 arma na bolsa. Arma no bau conta como "possuida" (sem duplicatas).
- Inventario: VENDER (2 cliques, valor por raridade e nivel), ORG: ordena (padrao/raridade/categoria/nivel), USAR pocoes, detalhes de elemento e venda.

# Pacote de assets (assets_pack.zip)
Recortado das imagens enviadas (fundo transparente, sem redesenho).
- PADRAO: o pacote esta embutido no HTML (`DEFAULT_ASSETS`, WebP em base64, ~167 KB) e e carregado automaticamente ao abrir o jogo. Nao precisa arrastar arquivos.
- Arquivos arrastados pelo usuario sobrescrevem o padrao; "LIMPAR ARQ." remove os personalizados e recarrega a pagina, voltando ao pacote padrao.
- Os arquivos abaixo sao os originais (PNG) para edicao; arraste-os para trocar algum asset:
- npc_* e portrait_*: dorn, mira, escriba, almas, lyra, ysolde, borin, lire, dren, irra, elara, alquimista (o retrato no dialogo fica otimo; o sprite pequeno do mapa perde detalhe).
- boss_trama (Tecedor das Cinzas), boss_gelo (Rainha), boss_masmorra (Feiticeiro do Vazio); monster_golem/diabrete/lobo/cultista/esqueleto (fogo) e monster_besta.
- floor_0 (lava), floor_gelo, floor_4 (neve), floor_2, floor_masmorra, floor_hub (grama).
- extras/: demais criaturas, chefes, objetos e quadros de animacao, para uso futuro (nao sao carregados por nome).

# Safe Zone e mundo aberto
- Fogueira da vila: aproxime-se, E/ENTER abre "ENTRAR NA SAFE ZONE?" (SIM/NAO). A pergunta so reaparece ao interagir de novo.
- Safe Zone (mapa separado, sem inimigos): Forja (Dorn), Loja (Mira), Almas (personagens), Atelie (skins, Sedna), Missoes (Escriba), Bau (materiais e armas), Servicos (Vesper), area de treino com 3 bonecos, Portal dos Reinos e saida (NPC Saida: volta para a fogueira).
- Fim de missao e morte levam a Safe Zone. Nada do progresso e perdido na troca de mapa (SAVE intacto).
- Mundo aberto 110x72 tiles: sem paredes internas; montanhas, lagos, caminhos de terra, florestas, ruinas, bosque secreto, 3 baus escondidos, 7 regioes descobriveis (+moedas/XP) e monstros selvagens por regiao (so atacam de perto).

# Sheets embutidas no HTML (nao ficam em DEFAULT_ASSETS)
Estas sheets estao no codigo como data URL (PNG), carregadas por `sheetLoad`:
| Chave | Tamanho | Uso |
|---|---|---|
| kael_<linha> (10 linhas) | 144x200 px (8 quadros 18x20 por linha) | Kael skin 0: `KAEL_SHEETS` |
| atk_espada | 144x20 | ataque da espada (`ATK_MAP`) |
| atk_cajado | 144x20 | ataque de fogo e gelo (sheet do autor, alfa binario) |
| atk_livro | 144x20 | ataque do livro (sheet 7, reduzida ou nativa) |
| atk_lanca, atk_martelo, atk_adaga, atk_arco | 144x20 | embutidas, sem arma no jogo ainda |
| mon_golem_gelo | 192x24 (8 quadros 24x24) | Golem de Gelo, sprite do autor (`71.png`), altura no jogo definida por `MON_H` |
| fx_vortex | 1344x180 (8 quadros 168 px) | Vórtice Arcano (`vortice`, `70.png`), troca de quadro pelo tempo de vida |
| fx_geada | 1344x179 (8 quadros 168 px) | Prisão de Geada (`geada`, `72.png`), desenho procedural como reserva |
| fx_relampago | 1344x171 (8 quadros 168 px) | Relâmpago em Cadeia (`rel`, `73.png`), desenhado em cada alvo atingido (escala 0,6) |
| fx_aurora | 1344x162 (8 quadros 168 px) | Pulso de Aurora (`aurora`, `74.png`), raio de 72 px |
| fx_bau_loot | 72x16 (4 quadros 18x16) | Baú de loot: fechado, abrindo, abrindo mais, aberto |
| mon_<tipo> (demais) | 144x20 | opcional por monstro, nenhuma carregada |
| livro (LIVRO_PX) | 16x16 (pixels em codigo) | mao e icone do Livro de Magia |

Regra: sheet de ataque com alfa binario (0 ou 255), sem fundo cinza. Reducao 2x feita por amostragem direta.

## Padrão de tamanho dos sprites (item 8 do roadmap)

Padrão atual (24 px em 2026-12-22, 85 px na tela desde 2026-12-25): todos os monstros são desenhados com altura única de 85 px na tela, chefes 100 px (`MON_H` em `drawEnemy`), escalados a partir do sprite original. O chefe tem altura própria de 100 px na tela (`BOSS_H`). Essa escala fracionária pode deixar pixels irregulares, aceito pelo autor. Tabela de referência das alturas originais:

| Classe | Altura (px) | Exemplos |
| --- | --- | --- |
| Pequeno | 12 a 16 | Rata (16×12), Sanguessuga (18×14), Besouro de Minério (20×16) |
| Comum | 17 a 24 | Gosma, Goblin, Morcego, Lobo da Floresta, Cogumelo Esporo, Rã Tóxica, Aranha de Cristal, Esqueleto do Pântano |
| Elite | 25 a 30 | Golem, Orc, Urso, Cervo, Garg, Yeti, Tartaruga de Fogo |
| Grande | 31 a 40 | Treant (32×38) |
| Chefe | 48 a 52 | Ashen Weaver (48×52) |

Regra: novo sprite deve ficar na faixa da sua classe e ser desenhado no tamanho da especificação. Se for preciso reduzir um sprite fora da faixa, a arte deve ser refeita pelo autor, não escalada no código.

## Pedidos de arte — Expansão (Etapa 1)

Nenhum PNG novo foi criado pelo Claude. Os sistemas abaixo ficam **desligados** até a arte chegar. Tamanhos seguem o padrão atual: tile 16 px, ferramenta na mão 18x11 (como `w_machado`), ícone de inventário 20x20 (como `i_machado`), ícone de material 10x10 (como `mat_*`), Kael 18x20, monstro comum 24 px de altura.

| Arquivo | Tamanho | Quadros/estados | Uso |
|---|---|---|---|
| w_picareta.png | 18x11 | 1 (lateral direita; espelhado para esquerda) | ferramenta na mão |
| w_enxada.png | 18x11 | 1 | ferramenta na mão |
| w_regador.png | 18x11 | 1 | ferramenta na mão |
| w_foice.png | 18x11 | 1 | ferramenta na mão |
| i_picareta.png, i_enxada.png, i_regador.png, i_foice.png | 20x20 | 1 cada | inventário |
| mat_ferro.png, mat_prata.png, mat_esmeralda.png, mat_minerio_magico.png | 10x10 | 1 cada | materiais de mineração |
| deposito_pedra.png, deposito_carvao.png, deposito_cobre.png, deposito_ferro.png, deposito_ouro.png, deposito_cristal.png | 16x16 | 3 (intacto, danificado, esgotado) | nó de minério no mundo |
| fruta_maca.png, fruta_laranja.png, fruta_banana.png, fruta_vermelha.png | 10x10 | 1 cada | coleta de frutas |
| planta_<cultura>.png (trigo, milho, cenoura, batata, tomate, abobora, morango, repolho) | 16x16 | 6 estágios: terra preparada, semente, broto, jovem, adulta, colheita | agricultura (48 quadros no total) |
| animal_<especie>.png (vaca, ovelha, galinha, porco, cabra, cavalo, pato, coelho) | a confirmar: proposta 16x16 para pequenos e 24x24 para grandes | 7: parado 2, andar 2, comendo 2, dormindo 1 + filhote (2/3 do tamanho) | pecuária |
| cerca_*.png (horizontal, vertical, 4 cantos) | 16x16 | 6 peças | construção de cercados |
| portao.png | 16x16 | 2 (fechado, aberto) | cercado |
| curral.png, galinheiro.png, estabulo.png, celeiro.png | proposta: 48x48, 32x32, 64x48, 64x64 | 1 cada | construções |
| tileset_mina.png, tileset_caverna.png | sheet 16x16 por tile | paredes, piso, minério | minas e cavernas |
| tileset_templo.png, tileset_ruina.png, tileset_vila.png, tileset_escola.png | sheet 16x16 por tile | paredes, piso, decoração | ambientes de Ato |
| fundo_interior_<ambiente>.png | 480x270 | 1 | fundo de cada instância |

Pendente do roteiro: NPCs, diálogos e nomes dos locais de cada Ato. Os campos ficam com o texto `[PLACEHOLDER]` até o roteiro chegar.

## Folhas recebidas (Etapa 1 → entrega)

Arquivos originais, sem alteração, em `assets/sheets/`. Ainda não são usados pelo jogo.

| Arquivo | Conteúdo | Observação |
|---|---|---|
| `ferramentas_sheet.webp` | espada, machado, picareta, enxada, regador, foice, arco, martelo, vara; sequências de uso | fundo branco na visualização; checar transparência antes de fatiar |
| `minerios_sheet.webp` | 9 linhas de depósitos (pedra, carvão, cobre, ferro, prata, ouro, esmeralda, cristal, minério mágico), intacto/danificado/fragmentos | grade 6 colunas; fragmentos têm tamanho menor |
| `cultivos_sheet.png` | 9 culturas × 6 estágios (terra, semente, broto, jovem, adulta, colheita) | 1344×756 RGBA; grade 6 colunas × 9 linhas |
| `animais_sheet.webp` | vaca, ovelha, galinha, porco, cabra, cavalo, pato, coelho; 8 quadros cada, adultos e filhotes | pedidos de 7 estados; sheet tem 8 colunas |
| `construcoes_sheet.webp` | cercas (madeira e pedra), portões, celeiro, estábulo, galinheiro, cochos, poço, moinho, casas, depósitos, pontes, pisos | mistura peças de tamanhos diferentes; precisa de recorte manual |

**Próximo passo:** confirmar a grade de cada folha (tamanho da célula) para fatiar nos nomes da tabela acima. Sem confirmação, o jogo continua com os sistemas desligados ou com texto provisório.

## Recortes das folhas (pela grade visível)

Script: `scripts/fatiar_folhas.py`. Gera 197 PNGs em `assets/sheets/recortes/` (pastas `ferramentas/`, `minerios/`, `cultivos/`, `animais/`, `construcoes/`) e o índice `assets/sheets/recortes/manifesto.csv` (arquivo, folha de origem, largura, altura).

- Recorte com alfa original, **sem redimensionar**. Tamanhos variam de 41×39 a 321×210 px.
- Os nomes das peças de uso (`uso_L2_*`, `uso_L3_*`) e de construções (`constr_r*`) vêm da leitura visual da folha e precisam de confirmação.
- Animais: 4 quadros de adulto, 3 de filhote e 1 dormindo, nessa ordem da folha.
- Cultivos: colunas = terra, semente, broto, jovem, adulta, colheita.

**Atenção:** os tamanhos da tabela acima (18x11, 20x20, 10x10, 16x16) são menores que os recortes. Reduzir para esses tamanhos altera a arte do usuário, então não foi feito. Precisa de aprovação antes de ligar no jogo.

## Arte aplicada no jogo

- `w_picareta` (18x11): gerado de `assets/sheets/recortes/ferramentas/ferr_picareta.png` (115x125) por vizinho mais próximo, sem suavização, centralizado em 18x11. Arquivo: `assets/sheets/w_picareta.png`. Embutido no HTML como `ART_W_PICARETA` e carregado no boot por `loadArtSprites()`. Ao equipar com Y, `drawPick()` desenha na mão do Kael.
- Teste: `scripts/registro/etapa9_picareta_arte_teste.js` (exit 0). Regressões etapa2 e etapa5 também passam.
- Pendente: `w_enxada`, `w_regador`, `w_foice`, com a mesma redução. O quadro de uso com a mão não foi usado porque a proporção (84x100) daria 9 px de largura.

### Enxada, regador e foice (mesmo critério)

- `w_enxada`, `w_regador`, `w_foice` (18x11): reduzidos de `recortes/ferramentas/ferr_<ferramenta>.png` por vizinho mais próximo, centralizados em 18x11, em `assets/sheets/w_<ferramenta>.png`. Embutidos no HTML e carregados por `loadArtSprites()`.
- Teste: `scripts/registro/etapa9_ferramentas_arte_teste.js` (exit 0). Regressões etapa2, etapa5 e etapa6 passam.
- Limitação: o regador em 11 px de altura perde o detalhe do bico e da alça. Se ficar ruim em jogo, a solução é o quadro de uso com a mão ou aprovação para outra escala.

## Folha de vilas e interiores (recebida em 23/12)

- Arquivo: `assets/sheets/vilas_sheet.jpeg` (1344×756, sem alteração). Veio num zip com uma só imagem.
- Conteúdo: casa de palha, casa de dois andares, taverna com barris e mesas, ferraria, moinho, poço, torre de vigia; interiores com tiles de parede e madeira, mesas, cadeiras, bar, barris, lareira, forno, cama, armário, estante, baú, tapete, caixas, sacos, frutas, lenha, bigorna e mesa de forja.
- **Não integrado.** A folha não tem grade fixa, e os tamanhos de peça são mistos. Precisa de recorte manual com a grade confirmada, como foi feito com as outras folhas.
- A legenda escrita na própria imagem ("Modular 16-bit action...") não é texto do jogo.
- Ainda não existem no repositório: `assets/trade/trade_ui_elements.png`, `assets/dialogue/dialogue_bubble_pack.png`, `assets/npcs/villagers_professions.png`. O sistema de comércio, os balões e os aldeões ainda não foram implementados.

## Pisos de bioma no mundo aberto (etapa 27)

Mapeamento em `BIOMA_PISO` (`web2d/aetherion_soulknight.html`), usando somente sprites já embutidos (`floor_gelo`, `floor_masmorra`, `floor_4`):

| Bioma | Piso | Situação |
| --- | --- | --- |
| montanha | floor_masmorra | Aplicado. Sprite de masmorra usado como rocha; revisar com arte própria. |
| tundra | floor_gelo | Aplicado. |
| vulcanica | floor_4 | Aplicado. Confirmar visualmente se é lava/terreno ígneo. |
| floresta, planicie | hubFloor (grama) | Sem sprite próprio. Pendência. |
| deserto | hubFloor (grama) | Pendência: falta piso de areia. `floor_2` existe, mas não foi confirmado como deserto, então não foi usado. |
| pantano, encantada, praia, lago, selva | hubFloor (grama) | Pendência de arte de piso. |

Regra: o piso do bioma só é usado em grama livre. Caminho (`w.path`) e pedra (`hubCobble`) mantêm o piso original. A área original da vila é planície, então não muda.

Pendências de arte (não criar sem aprovação do usuário): piso de planície, floresta, deserto, pântano, encantada, praia, lago e selva.

## Fase 2 — Vilas, casas e interiores (etapa 28)

- Fachadas das casas: sem arte no repositório. Nenhum sprite de casa foi criado. Pendência: fachadas das casas das 3 vilas (sprite ainda não aprovado).
- Entrada de caverna no mundo aberto: sem arte no repositório. Pendência: sprite da entrada (a mina existe só como interior, acessível pela porta `mina`).
- Interiores em uso (sem arte nova): `casa`, `santuario`, `taverna`, `arquivo`, `forja`, `loja`, `mina`, e a cadeia `mina -> mina_fundo`.
- NPCs de vila: 3 vilas e 15 aldeões mantidos, sem alteração de posição.

## Fase 4 — NPCs e comércio de vila (etapa 30)

- Sprites de aldeões: os 15 NPCs das vilas (`vilaN_<profissão>`) não têm sprite no jogo. Mostram `ARTE PENDENTE` (`drawNpcOne`). Funcionam normalmente: diálogo, comércio e limites diários. Nenhum sprite foi criado.
- Pendência: sprites dos 15 aldeões (ferreiro, comerciante, fazendeiro, alquimista, taverneiro × 3 vilas), pelo mesmo fluxo de arte aprovada.
- Regras validadas (sem arte): um alquimista e um taverneiro por vila; poção de vida `30` moedas; quarto do taverneiro `10` moedas (recupera vida e energia); rumores do taverneiro; comerciante aceita 1 venda por dia por vila; fazendeiro vende 2 pacotes de sementes por dia.

## Fase 5 — Sistemas restantes (etapa 31)

- Auditado sem reconstruir: 12 magias com id e nome; 3 animais (galinha, vaca, ovelha); agricultura (`farmAct`, `plotNear`); cercas (`buildFence`, `openFences`); reforja com o Ferreiro (5 níveis).
- Guildas: não existem como sistema no jogo. Os nomes aparecem só em `docs/NPC_PROMPTS.md` e `docs/NPCS_MUNDO_PROMPTS.md`. Pendente: decisão de design antes de implementar.
- Áudio da Safe Zone: o chiado (camada `crackle`) caiu de 0,7 para 0,2, reduzindo de cerca de 1,75 para 0,5 eventos por segundo. Pendente: ouvir a oscilação da camada de fogo (LFO 0,9 Hz), não alterada, porque ela também é usada por fogueiras fora da Safe Zone.

## Monstros por bioma (`web2d/monstros_biomas.js`)
- Cópias recortadas das 11 folhas do autor (`Biomas/<bioma>/Monstros/*.webp`), sem redesenho nem redimensionamento, em WebP sem perda. Os originais não foram alterados.
- Gerado por `scripts/fatiar_monstros_biomas.py "<pasta de PNGs>" web2d/monstros_biomas.js`. Não editar à mão.
- O HTML do jogo carrega esse arquivo da mesma pasta. Para testar com um arquivo só: `node scripts/empacotar_jogo.js <saida.html>`.

## Personagens (`web2d/personagens.js`)

- Gerado por `python3 -I scripts/fatiar_personagens.py "<pasta de PNGs>/Npcs" web2d/personagens.js`. Não editar à mão.
- Origem: `Personagens jogaveis`, `Npcs da villa Aetherion`, `Npcs da safe zone` e as folhas `Npc` de Ferreiros, Comerciantes, Fazendeiros, Alquimistas, Taverneiros e Professores de magia. Pixels originais, WebP sem perda.

## Casas das vilas (`web2d/casas_vilas.js`)

- Gerado por `python3 -I scripts/fatiar_casas.py "<pasta de PNGs>/Npcs" web2d/casas_vilas.js`. Não editar à mão.
- Origem: folhas `Casas` de Ferreiros, Comerciantes, Fazendeiros, Alquimistas, Taverneiros, Viajantes, Magos e aprendizes, Líderes de vilas e Professores de magia. Pixels originais, WebP sem perda.
