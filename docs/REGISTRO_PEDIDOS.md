# Registro de pedidos, imagens, código e estado do jogo

Data da auditoria: 2026-12-23. Branch: `claude/pensive-bardeen-q795cw` (PR #14, 164 commits à frente da `main`).

## 1. Pedidos recebidos

Foram 281 mensagens suas com texto (sem contar notificações automáticas), 69 delas com imagens. Agrupadas por tema, com o status verificado na auditoria.

| Tema | Pedidos principais | Status |
|---|---|---|
| Prompts de NPCs, cenários, menu, safe zone, interiores, monstros, magias, líderes | Geração de prompts para cada categoria | Documentos em `docs/*_PROMPTS.md`. Parte dos prompts não foi revisada contra o jogo |
| Mundo aberto (MEGA ATUALIZAÇÃO e EXPANSÃO) | Mundo 15× maior, biomas em % , vilas, NPCs, minas, cavernas, árvores, monstros por bioma | **Parcial.** Ver seção 4 |
| Biomas no mundo aberto | Dividir o mapa em biomas com porcentagens, cada um com sua aparência | **Não feito visualmente.** Os números existem, o desenho não usa |
| Monstros por bioma (PNG enviado) | Cada monstro só no seu bioma, chefes por reino | **Não atendido no mundo aberto.** Ver seção 4 |
| Sistema de corte, coleta, pedra e minério | Árvores, rochas, veios, plantações, animais | Implementado (árvores e veios aparecem no código) |
| Magias, armas, efeitos visuais, Kael (sprites, pulo, agachar, dash) | Lotes A/B/C de efeitos, sprites do Kael, livro de magia | Implementado; testes em tela registrados em conversa |
| Sons (safe zone) | Som com chiado e oscilação | Relatado como ruim; pendente |
| Escolas de magia, missões, taverneiro, alimentos, cozinha | Etapas 12 a 25 | Implementado com testes de regressão |
| Ovos/leite unificados, receitas | Etapas 24 e 25 | Implementado (commits f10e1a1, f883a01) |
| Registro completo, pacote de imagens | Relatórios anteriores | Este documento substitui o relatório anterior |

## 2. Imagens recebidas

- 69 mensagens com imagens, arquivos de `images/1` a `images/87` no ambiente.
- Referências de biomas e monstros: imagens recebidas na sequência de "monstros por bioma" (ver mensagens 87, 281 e 282 do registro).
- Imagens atuais (86 e 87): duas capturas do jogo mostrando monstros fora do bioma esperado.

## 3. Prints tirados por mim

- Nesta auditoria: nenhum print. A verificação foi feita por leitura do estado do jogo no navegador (contagens e valores).
- Anteriores (apenas no rascunho, não commitados): `inv.png`, `inv2.png`, `inv2_crop.png`, `prev.png` no scratchpad.

## 4. Estado do jogo no mundo aberto (auditoria)

Medido no navegador, com o jogo iniciado no mundo aberto (440×270 tiles):

- **Biomas:** 11 biomas com distribuição de 105% normalizada para 100%. Os valores bateram com a meta (ex.: floresta 19,05%, planície 14,29%). **Mas o desenho usa só o piso padrão de grama.** `drawTiles` ignora `w.biome` fora das masmorras.
- **Monstros (corrigido na etapa 26):** as 16 criaturas selvagens do mundo aberto nascem só no bioma da sua zona (zona 1 = Floresta, 2 = Montanha, 3 = Pântano), fora da água; a sanguessuga só em água rasa. Antes eram sorteadas por retângulos fixos (`hubZone`).
- **Vilas:** 3 vilas com 15 aldeões. Os aldeões existem, mas nenhuma casa de vila é desenhada no mundo; só há portas para os interiores.
- **Minas (veios):** 15 veios de minério no mundo aberto. Não apareceram nas capturas enviadas.
- **Cavernas:** não existem no mundo aberto. Só há o som de caverna nas masmorras.
- **Árvores:** são geradas (`genVeg`, carvalho e pinheiro), mas não apareceram nas capturas. Não confirmei a visibilidade.
- **Capturas 86 e 87:** mostram masmorras ("SELVA PROFUNDA - 1"), não o mundo aberto. Os monstros dessas telas vêm das listas de cada reino (`REALMS`/`BIOMES`), que ainda não comparei com a sua especificação por bioma.

## 5. Código alterado (resumo)

- Distribuição de biomas: `generateBiomes`, `BIOMA_PCT`, `BIOMAS` (linhas ~1468–1525).
- Vilas e aldeões: `placeVillages`, `VIL_PROF`, `openVillager`.
- Monstros e animais do mundo aberto: `genChunks`, `mundoAtualiza`, `MB_BIO`, `BICHO_BIO`.
- Veios, árvores e plantações: `openVeins`, `drawVein`, `genVeg`.
- Economia, taverneiro, comida, cozinha: etapas 22 a 25 (`FOOD`, `INGR`, `REC`, `tavMenu`, `tavComercio`).
- Testes: `scripts/registro/etapa2` a `etapa25`.

## 6. O que falta para atender o pedido

1. Fazer o mundo aberto usar `w.biome` para: piso (arte por bioma), spawn de monstros (lista por bioma) e posição de veios e árvores.
2. Desenhar as casas das vilas no mundo aberto.
3. Criar a entrada de caverna no mundo aberto (não existe).
4. Conferir as listas de monstros de cada reino contra a especificação por bioma.
5. Revisar o som da safe zone.

Itens 1 a 3 dependem de arte. Veja a lista de arquivos e especificação no relatório de resposta.
