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
- **Etapas 5 a 8:** pendentes. Dependem de arte (ver `ASSETS.md`) ou do roteiro para os cenários.
