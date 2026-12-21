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
| floor / wall / walltop | floor_2.png, wall_2.png | tiles do bioma N (0-5); floor_hub = grama da vila |
| fx | fx_boom_fire.png | animacao (tira): hit_fire, boom_ice, muzzle, dust... |
| item | item_osso.png | icone de material (10x10) |
| bg | bg_menu.png | fundo do menu principal |

A imagem e reduzida ao tamanho do sprite original mantendo proporcao (tiles e fx esticam). Prefira arte ja no tamanho final.
Audio continua com `music|sfx|amb|voice_id.ext` (ver AUDIO.md).

# Bau e inventario
- Bau (NPC Bau > GUARDAR ARMAS): move armas entre bolsa e bau mantendo o nivel; sempre fica 1 arma na bolsa. Arma no bau conta como "possuida" (sem duplicatas).
- Inventario: VENDER (2 cliques, valor por raridade e nivel), ORG: ordena (padrao/raridade/categoria/nivel), USAR pocoes, detalhes de elemento e venda.
