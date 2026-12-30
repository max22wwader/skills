# Relatorio da reconstrucao (2026-12-30)

Jogo: `web2d/aetherion_soulknight.html`. Branch: `claude/pensive-bardeen-q795cw`. Copia anterior: commit `82467a9`.

## O que mudou
| Area | Mudanca |
|---|---|
| Chefes | Poderes antigos removidos. 25 novos, 5 por chefe, com aviso no chao e saida possivel. Vida, contato e limites de fase iguais. |
| Historia | Prologo, abertura e fim de cada reino, falas dos chefes, jornada com Ysolde e final com escolha. O save so ganha `SAVE.hist`. |
| Combate | Uma arma por vez na tela durante a conjuracao. |
| Visual | Brilho em tochas, tiros, portais e golpes; vinheta; sombras ovais; luz atras do personagem na mochila e na tela de personagens. |
| Interface | Paineis translucidos na luta; linhas da mochila que se tocavam separadas; tela de vitoria com o nome do chefe. |
| Codigo | Cinco funcoes sem uso removidas. `fatiar_personagens.py` preserva a correcao manual de `d4` e `d5`. |

Nao mudaram: IDs de itens, inventario, progressao, atributos dos inimigos, geracao dos biomas.

## Pedido de realismo 3D
O jogo e 2D em Canvas. PBR, iluminacao global, HDRI e ray tracing nao se aplicam; foram usados os equivalentes 2D (luz, brilho, sombra, vinheta).

## Imagens
625 imagens embutidas e 931 do repositorio conferidas: nenhuma corrompida ou vazia. A conferencia foi tecnica (arquivo), nao uma revisao artistica de cada PNG. Nenhum PNG foi redesenhado nesta etapa.

## Testes
- Regressao completa depois da mescla com a `main` (`85db792`): 65 de 66 scripts passam. O `etapa45` contava 57 folhas e a `main` trouxe mais uma (`d2b`, Vigia sem a lanca); teste atualizado e passando.
- Aplicativo Windows: os testes fecham o prologo antes de andar; resultado no CI do PR.
- `npm test`: 63 passam, 0 falham.
- Jogo extraido do APK: abre, joga e termina sem erro no Chromium em modo de toque.
- `chefes_poderes_teste.js`: 25 poderes, 60 combinacoes de poder e fase, todas com saida.
- `historia_teste.js`: prologo, reinos, final e save antigo intacto.
- `jornada_teste.js`: 5 reinos, 18 andares, pelas portas, ate a vitoria. O robo tem vida infinita e dano fixo: prova o percurso, nao a dificuldade.
- Tela de celular emulada (844x390, toque): prologo, luta e escolha final.

## Desempenho
Quadro pesado (12 inimigos, 40 tiros), sem placa de video: mediana de 10,3 ms antes e 11,8 ms depois. Na qualidade ECONOMICO o brilho e a vinheta ficam desligados.

## O que falta
- Testar em celular real: desempenho, toque e som.
- Dificuldade dos novos poderes jogada por uma pessoa.
- O andar do Tecedor tem so 2 poses; faltam quadros do autor.
- Restam bordas de 1 a 2 px em alguns recortes; o Cavaleiro ainda troca de arma no golpe do cetro.
- O APK e de teste (debug). A Play Store exige uma versao assinada com chave propria.
- Arquivos que o jogo nao carrega, mantidos ate decisao do autor: `web2d/armas_golpes.js` (5,8 MB), `web2d/assets_pack.zip` (7,5 MB) e `web2d/assets_pack/`.
