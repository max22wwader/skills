# Poderes dos seis personagens

Gerado por `node scripts/gerar-poderes.js`; não editar à mão. Medidas em pixels de tela. Dano com arma e personagem no nível 1. "Alvo" = inimigo mais próximo ou ponto à frente.

Arte em `assets/skills/<personagem>/{icons,projectiles,effects,animations}/<ID>.png`, recortada das folhas do autor por `scripts/fatiar_poderes.py`. Fases da animação: surgimento, ciclo, impacto e fim; a conjuração usa a arma do personagem (`animations/conjuracao.png`).

## Tecedor de Elementos

Escola: Elementos (fogo, água/gelo, terra e ar). Pasta: `assets/skills/tecedor_elementos/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Projetil Elemental | `elem_projectile` | ataque | 12 | 1,2 s | 320 px | linha de 25 px | imediata | 32 | fogo, agua, terra e ar em rodizio | projectiles | 4+8+4+4 |
| Explosao Ignea | `elem_fire_burst` | ataque | 25 | 4,5 s | alvo | raio de 80 px | 3 s | 68 + queima | erupcao em area que queima por 3s | effects | 4+6+3+4 |
| Lanca de Gelo | `elem_ice_lance` | ataque | 22 | 3,5 s | 360 px | linha de 38 px | 2,5 s | 52 | atravessa e deixa 40% mais lento | projectiles | 4+6+3+4 |
| Prisao de Pedra | `elem_stone_prison` | controle | 30 | 8 s | alvo | raio de 80 px | 2,5 s | 40 | prende inimigos em area por 2,5s | effects | 4+6+3+4 |
| Laminas de Vento | `elem_wind_blades` | ataque | 20 | 2,8 s | 300 px | linha de 57 px | imediata | 3 x 18 | tres laminas em leque que repelem | projectiles | 4+6+3+4 |
| Tempestade Elemental | `elem_maelstrom_ult` | suprema | 75 | 35 s | em si | raio de 180 px | 3 s | 6 x 35 | vortice dos quatro elementos em volta de voce | effects | 4+8+4+4 |

## Portador da Brasa

Escola: Piromancia. Pasta: `assets/skills/portador_brasa/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Faisca Flamejante | `ember_spark` | ataque | 10 | 1 s | 260 px | linha de 25 px | imediata | 28 | disparo rapido de brasa | projectiles | 4+6+3+4 |
| Explosao de Brasas | `ember_burst` | ataque | 20 | 3,8 s | alvo | raio de 64 px | imediata | 55 | detonacao imediata no alvo | effects | 4+6+3+4 |
| Coluna de Chamas | `ember_pillar` | ataque | 28 | 6 s | alvo | raio de 70 px | imediata | 85 | pilar de fogo no solo marcado | effects | 4+6+3+4 |
| Chuva de Meteoros | `ember_meteor` | ataque | 40 | 12 s | alvo | raio de 110 px | 1,4 s | 4 x 35 | quatro meteoros na area marcada | effects | 4+4+3+4 |
| Dragao de Fogo | `ember_dragon` | ataque | 45 | 14 s | 420 px | linha de 69 px | imediata | 115 | avanca e queima tudo no caminho | projectiles | 4+6+3+4 |
| Coracao da Fornalha | `ember_furnace_ult` | suprema | 80 | 40 s | em si | raio de 200 px | 4 s | 260 + queima | nova de fogo; o solo queima por 4s | effects | 4+8+4+4 |

## Vigia da Geada

Escola: Gelo e água. Pasta: `assets/skills/vigia_geada/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Estilhaco Glacial | `frost_shard` | ataque | 12 | 1,4 s | 300 px | linha de 25 px | 2,5 s | 30 | cristal que deixa 20% mais lento | projectiles | 4+6+3+4 |
| Onda Congelante | `frost_wave` | ataque | 26 | 5,5 s | 240 px | cone de 60° | 1,5 s | 50 | cone frontal que congela por 1,5s | effects | 4+6+3+4 |
| Prisao Cristalina | `frost_prison` | controle | 32 | 9 s | alvo | raio de 60 px | 3 s | 45 | enclausura o alvo por 3s | effects | 4+6+3+4 |
| Lanca Glacial | `frost_lance` | ataque | 28 | 4,5 s | 380 px | linha de 44 px | imediata | 72 + 2 x 12 | atravessa e solta fragmentos | projectiles | 4+6+3+4 |
| Tempestade de Neve | `frost_blizzard` | ataque | 42 | 15 s | alvo | raio de 130 px | 5 s | 10 x 10 | nevasca de 5s: 50% mais lentos | effects | 4+6+3+4 |
| Coracao do Inverno | `frost_winter_ult` | suprema | 80 | 42 s | em si | raio de 190 px | 3,5 s | 190 | congela tudo em volta por 3,5s | effects | 4+8+4+4 |

## Kael Varnen

Escola: Trevas. Pasta: `assets/skills/kael_varnen/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Corte Sombrio | `dark_slash` | ataque | 14 | 1,5 s | 120 px | cone de 115° | imediata | 42 | arco de trevas a frente | effects | 4+6+3+4 |
| Lamina Espectral | `dark_spectral` | ataque | 22 | 4 s | 220 px | linha de 32 px | imediata | 65 + vida | fere em linha e rouba 10% em vida | projectiles | 4+6+3+4 |
| Passo das Sombras | `dark_step` | mobilidade | 18 | 5 s | 160 px | linha de 57 px | imediata | 30 | avanco que fere no trajeto | effects | 4+6+3+4 |
| Ruptura Obscura | `dark_rupture` | ataque | 28 | 7 s | em si | raio de 75 px | imediata | 78 | golpe no chao em volta de voce | effects | 4+6+3+4 |
| Ecos da Escuridao | `dark_echoes` | invocacao | 35 | 14 s | em si | raio de 50 px | 4 s | 3 x 25 | tres sombras atacam por 4s | effects | 4+8+3+4 |
| Eclipse das Trevas | `dark_eclipse_ult` | suprema | 85 | 45 s | em si | raio de 170 px | imediata | 240 | domo de eclipse em volta de voce | effects | 4+8+4+4 |

## Guardião da Aurora

Escola: Luz sagrada. Pasta: `assets/skills/guardiao_aurora/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Luz Restauradora | `light_heal` | cura | 18 | 4 s | em si | raio de 45 px | imediata | cura 2 | recupera 2 de vida | effects | 4+6+3+4 |
| Escudo da Aurora | `light_shield` | defesa | 25 | 8 s | em si | raio de 50 px | 5 s | absorve 4 | absorve 4 de dano por 5s | effects | 4+6+3+4 |
| Bencao Sagrada | `light_blessing` | suporte | 22 | 12 s | em si | raio de 45 px | 6 s | +20% dano | +20% dano e +15% velocidade (6s) | effects | 4+6+3+4 |
| Pulso de Luz | `light_pulse` | ataque | 20 | 5 s | em si | raio de 90 px | 1,5 s | 45 | repele e cega por 1,5s | effects | 4+6+3+4 |
| Circulo de Protecao | `light_circle` | suporte | 35 | 14 s | em si | raio de 110 px | 6 s | cura 3 | 6s: cura 1 a cada 2s e bloqueia 25% | effects | 4+6+3+4 |
| Aurora Divina | `light_aurora_ult` | suprema | 90 | 50 s | em si | raio de 220 px | imediata | 140 + cura 6 | cura 6, limpa tiros e fere inimigos | effects | 4+8+4+4 |

## Caminhante do Vazio

Escola: Vazio dimensional. Pasta: `assets/skills/caminhante_vazio/`.

| Nome | ID | Tipo | Custo | Recarga | Alcance | Área | Duração | Dano/benefício | Descrição | Efeito | Quadros |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Corte Dimensional | `void_slash` | ataque | 15 | 1,3 s | 110 px | cone de 97° | imediata | 38 | rasgo curto a frente | effects | 4+6+3+4 |
| Passagem do Vazio | `void_blink` | mobilidade | 20 | 4,5 s | 200 px | linha de 50 px | imediata | 35 | teleporte que fere na chegada | effects | 4+6+3+4 |
| Veu da Ocultacao | `void_stealth` | mobilidade | 24 | 10 s | em si | raio de 50 px | 3,5 s | +60% no golpe | invisivel 3,5s - proximo golpe +60% | effects | 4+6+3+4 |
| Fenda Dimensional | `void_rift` | ataque | 32 | 8 s | alvo | raio de 75 px | 0,8 s | 58 | suga inimigos e explode | effects | 4+6+3+4 |
| Eco do Vazio | `void_echo` | invocacao | 28 | 9 s | em si | raio de 75 px | 3 s | 60 | clone que explode ao ser tocado ou em 3s | effects | 4+6+3+4 |
| Colapso Dimensional | `void_collapse_ult` | suprema | 85 | 42 s | alvo | raio de 160 px | 1 s | 230 | singularidade que puxa e explode | effects | 4+8+4+4 |

## Magias anteriores (mantidas sem mudança)

| Nome | ID | Tipo | Custo | Recarga | Descrição |
|---|---|---|---|---|---|
| Lanca Solar | `lanca` | ataque | 10 | 3 s | lanca perfurante que explode |
| Mare Cortante | `mare` | ataque | 12 | 4 s | onda que empurra e molha (f) |
| Prisao de Geada | `geada` | ataque | 14 | 7 s | congela inimigos em area |
| Relampago em Cadeia | `rel` | ataque | 18 | 6 s | raio que salta entre alvos (r) |
| Muralha de Obsidiana | `obsid` | defesa | 12 | 9 s | muro que bloqueia tiros |
| Corte de Vacuo | `vacuo` | ataque | 8 | 2,5 s | lamina de ar que atravessa |
| Raizes Prisioneiras | `raizes` | ataque | 13 | 8 s | prende e fere inimigos |
| Pulso de Aurora | `aurora` | suporte | 16 | 9 s | pulso de luz: cura e repele |
| Vortice do Crepusculo | `vortice` | ataque | 22 | 10 s | puxa inimigos para o centro |
| Convocar Sombra | `sombra` | ataque | 28 | 14 s | aliado sombrio luta por voce |
| Fenda Dimensional | `fenda` | mobilidade | 36 | 12 s | teleporte com onda arcana |
| Pacto Carmesim | `pacto` | suporte | 1 vida | 16 s | sacrifica 1 vida: dano x1.6 (8s) |
| Explosao Ignea | `explosao` | ataque | 16 | 6 s | explode no alvo e incendeia |
| Combustao | `combustao` | ataque | 18 | 10 s | area em chamas por 4 segundos |
| Rajada Gelida | `rajada` | ataque | 9 | 3 s | cinco cristais de gelo em leque |
| Seta Sombria | `seta` | ataque | 9 | 3 s | tres sombras que perseguem |
| Cura da Aurora | `cura` | cura | 22 | 10 s | recupera 2 de vida |
| Egide de Luz | `egide` | defesa | 18 | 12 s | escudo cheio e 50% de bloqueio (6s) |
| Bencao Solar | `bencao` | suporte | 20 | 16 s | dano +10% (12s) e regeneracao (8s) |
| Manto Oculto | `manto` | mobilidade | 20 | 14 s | invisivel por 5s - 1. golpe x1.5 |
| Passo Vazio | `passo` | mobilidade | 10 | 4 s | avanco curto sem receber dano |
