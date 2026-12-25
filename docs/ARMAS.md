# Armas, loot e classes

Arquivo gerado por `node scripts/gerar-armas.js`; não editar à mão.

## Chance de arma por origem

| Origem | Chance |
|---|---|
| Monstro comum | 10% |
| Baú comum e baú da sala do chefe | 75% |
| Chefe | 100% (e 35% de uma segunda) |
| Baú secreto e sala do tesouro | 100% |

Animal pacífico (cervo) não entrega arma. Arma já possuída (bolsa, baú ou caída no chão) tem chance 0; sem arma elegível, nada é entregue.

## Raridade e nível

| Raridade | Peso | Multiplicador |
|---|---|---|
| COMUM | 50 | 1.00 |
| INCOMUM | 25 | 1.15 |
| RARA | 15 | 1.35 |
| EPICA | 8 | 1.65 |
| LENDARIA | 2 | 2.00 |

| Nível | Peso |
|---|---|
| 1 | 40 |
| 2 | 27 |
| 3 | 18 |
| 4 | 10 |
| 5 | 5 |

Nível máximo sorteado pelo nível do personagem: 1–2 → 1; 3–5 → 2; 6–8 → 3; 9–11 → 4; 12 ou mais → 5. Na masmorra vale também o andar + 1; chefes somam 1. Origem com 100% sobe o limite só quando não sobra arma elegível.

## Magias por classe

| Classe | Arma inicial | Escolas | Magias | F / R |
|---|---|---|---|---|
| TECEDOR DE ELEMENTOS | Cajado Elemental | fire, water, earth, air | Lanca Solar, Mare Cortante, Relampago em Cadeia, Muralha de Obsidiana, Corte de Vacuo, Raizes Prisioneiras, Explosao Ignea, Combustao, Projetil Elemental, Explosao Ignea, Lanca de Gelo, Prisao de Pedra, Laminas de Vento, Tempestade Elemental | Mare Cortante / Relampago em Cadeia |
| PORTADOR DA BRASA | Cajado de Fogo | fire | Lanca Solar, Explosao Ignea, Combustao, Faisca Flamejante, Explosao de Brasas, Coluna de Chamas, Chuva de Meteoros, Dragao de Fogo, Coracao da Fornalha | Explosao Ignea / Combustao |
| VIGIA DA GEADA | Cajado de Gelo | ice, water | Mare Cortante, Prisao de Geada, Rajada Gelida, Estilhaco Glacial, Onda Congelante, Prisao Cristalina, Lanca Glacial, Tempestade de Neve, Coracao do Inverno | Mare Cortante / Prisao de Geada |
| KAEL VARNEN | Espada Obscura | darkness | Vortice do Crepusculo, Convocar Sombra, Pacto Carmesim, Seta Sombria, Corte Sombrio, Lamina Espectral, Passo das Sombras, Ruptura Obscura, Ecos da Escuridao, Eclipse das Trevas | Seta Sombria / Vortice do Crepusculo |
| GUARDIAO DA AURORA | Cetro da Aurora | healing, protection, light, support | Pulso de Aurora, Cura da Aurora, Egide de Luz, Bencao Solar, Luz Restauradora, Escudo da Aurora, Bencao Sagrada, Pulso de Luz, Circulo de Protecao, Aurora Divina | Cura da Aurora / Egide de Luz |
| CAMINHANTE DO VAZIO | Adaga do Vazio | void, teleportation, stealth, mobility | Fenda Dimensional, Manto Oculto, Passo Vazio, Corte Dimensional, Passagem do Vazio, Veu da Ocultacao, Fenda Dimensional, Eco do Vazio, Colapso Dimensional | Manto Oculto / Passo Vazio |

## TECEDOR DE ELEMENTOS — CAJADO ELEMENTAL

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `cajado_elemental` | Cajado Elemental | COMUM | 1 | 10 | os quatro | inicial |
| `tecedor_planicie_1` | Cajado do Trigal | COMUM | 1 | 10 | AR | planicie, floresta, lago |
| `tecedor_planicie_2` | Cajado Runico da Campina | INCOMUM | 1 | 11.5 | AR | planicie, floresta, lago |
| `tecedor_planicie_3` | Baculo do Vento Largo | RARA | 2 | 14.9 | AR | planicie, floresta, lago |
| `tecedor_floresta_1` | Cajado do Carvalho | COMUM | 1 | 10 | TERRA | floresta, planicie, selva |
| `tecedor_floresta_2` | Cajado Runico da Folha Viva | INCOMUM | 2 | 12.6 | TERRA | floresta, planicie, selva |
| `tecedor_floresta_3` | Baculo do Bosque | RARA | 1 | 13.5 | TERRA | floresta, planicie, selva |
| `tecedor_praia_1` | Cajado Runico da Mare | INCOMUM | 1 | 11.5 | AGUA | praia, lago, deserto |
| `tecedor_praia_2` | Cajado da Concha | COMUM | 2 | 11 | AGUA | praia, lago, deserto |
| `tecedor_praia_3` | Baculo do Recife | RARA | 3 | 16.2 | AGUA | praia, lago, deserto |
| `tecedor_lago_1` | Cajado da Lagoa | COMUM | 1 | 10 | AGUA | lago, praia, pantano |
| `tecedor_lago_2` | Cajado Runico do Nenufar | INCOMUM | 3 | 13.8 | AGUA | lago, praia, pantano |
| `tecedor_lago_3` | Baculo Primal da Ninfa | EPICA | 2 | 18.2 | AGUA | lago, praia, pantano |
| `tecedor_pantano_1` | Cajado do Lodo | COMUM | 2 | 11 | TERRA | pantano, lago, selva |
| `tecedor_pantano_2` | Baculo do Brejo | RARA | 1 | 13.5 | TERRA | pantano, lago, selva |
| `tecedor_pantano_3` | Baculo Primal da Nevoa | EPICA | 3 | 19.8 | TERRA | pantano, lago, selva |
| `tecedor_selva_1` | Cajado do Cipo | COMUM | 1 | 10 | TERRA | selva, floresta, pantano |
| `tecedor_selva_2` | Cajado da Onca | COMUM | 3 | 12 | TERRA | selva, pantano |
| `tecedor_selva_3` | Baculo da Copa | RARA | 4 | 17.6 | TERRA | selva |
| `tecedor_montanha_1` | Cajado da Rocha | COMUM | 4 | 13 | AR | montanha, tundra |
| `tecedor_montanha_2` | Baculo Primal do Pico | EPICA | 1 | 16.5 | AR | montanha, tundra |
| `tecedor_montanha_3` | Cajado Primordial da Escarpa | LENDARIA | 3 | 24 | AR | montanha, tundra |
| `tecedor_deserto_1` | Cajado da Duna | COMUM | 1 | 10 | TERRA | deserto, vulcanica, praia |
| `tecedor_deserto_2` | Cajado Runico do Oasis | INCOMUM | 4 | 15 | TERRA | deserto, vulcanica |
| `tecedor_deserto_3` | Cajado Primordial do Sol Seco | LENDARIA | 2 | 22 | TERRA | deserto, vulcanica, praia |
| `tecedor_tundra_1` | Cajado da Neve | COMUM | 3 | 12 | AGUA | tundra, montanha |
| `tecedor_tundra_2` | Cajado Runico do Gelo Antigo | INCOMUM | 1 | 11.5 | AGUA | tundra, montanha |
| `tecedor_tundra_3` | Baculo Primal da Aurora Fria | EPICA | 5 | 23.1 | AGUA | tundra |
| `tecedor_encantada_1` | Cajado Runico da Fada | INCOMUM | 5 | 16.1 | AR | encantada, masmorra |
| `tecedor_encantada_2` | Baculo Primal do Cristal | EPICA | 4 | 21.5 | AR | encantada, masmorra |
| `tecedor_encantada_3` | Cajado Primordial da Lua Azul | LENDARIA | 1 | 20 | AR | encantada, floresta, masmorra |
| `tecedor_vulcanica_1` | Cajado Runico da Cinza | INCOMUM | 1 | 11.5 | FOGO | vulcanica, deserto, masmorra |
| `tecedor_vulcanica_2` | Baculo do Magma | RARA | 5 | 18.9 | FOGO | vulcanica, masmorra |
| `tecedor_vulcanica_3` | Cajado Primordial da Caldeira | LENDARIA | 4 | 26 | FOGO | vulcanica, deserto, masmorra |
| `tecedor_masmorra_1` | Cajado da Cripta | COMUM | 1 | 10 | os quatro | masmorra, encantada, vulcanica |
| `tecedor_masmorra_2` | Cajado da Geoda | COMUM | 5 | 14 | os quatro | masmorra, encantada, vulcanica |
| `tecedor_masmorra_3` | Cajado Primordial do Abismo | LENDARIA | 5 | 28 | os quatro | masmorra, encantada, vulcanica |
| `tecedor_chefe_gelo` | Baculo do Trono de Gelo | RARA | 3 | 16.2 | os quatro | chefe: MONTANHAS GELADAS |
| `tecedor_chefe_selva` | Baculo da Raiz Antiga | RARA | 3 | 16.2 | os quatro | chefe: SELVA PROFUNDA |
| `tecedor_chefe_deserto` | Baculo Primal de Malakor | EPICA | 3 | 19.8 | os quatro | chefe: DESERTO DE MALAKOR |
| `tecedor_chefe_masmorra` | Baculo Primal do Carcereiro | EPICA | 4 | 21.5 | os quatro | chefe: MASMORRA ABISSAL |
| `tecedor_chefe_trama` | Cajado Primordial de Nyxalia | LENDARIA | 5 | 28 | os quatro | chefe: JORNADA DA TRAMA |

## PORTADOR DA BRASA — CAJADO DE FOGO

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `fogo` | Cajado de Fogo | COMUM | 1 | 11 | FOGO | inicial |
| `brasa_planicie_1` | Cajado de Brasa do Trigal | COMUM | 1 | 11 | FOGO | planicie, floresta, lago |
| `brasa_planicie_2` | Cajado Igneo da Campina | INCOMUM | 1 | 12.6 | FOGO | planicie, floresta, lago |
| `brasa_planicie_3` | Cajado Ardente do Vento Largo | RARA | 2 | 16.3 | FOGO | planicie, floresta, lago |
| `brasa_floresta_1` | Cajado de Brasa do Carvalho | COMUM | 1 | 11 | FOGO | floresta, planicie, selva |
| `brasa_floresta_2` | Cajado Igneo da Folha Viva | INCOMUM | 2 | 13.9 | FOGO | floresta, planicie, selva |
| `brasa_floresta_3` | Cajado Ardente do Bosque | RARA | 1 | 14.9 | FOGO | floresta, planicie, selva |
| `brasa_praia_1` | Cajado Igneo da Mare | INCOMUM | 1 | 12.6 | FOGO | praia, lago, deserto |
| `brasa_praia_2` | Cajado de Brasa da Concha | COMUM | 2 | 12.1 | FOGO | praia, lago, deserto |
| `brasa_praia_3` | Cajado Ardente do Recife | RARA | 3 | 17.8 | FOGO | praia, lago, deserto |
| `brasa_lago_1` | Cajado de Brasa da Lagoa | COMUM | 1 | 11 | FOGO | lago, praia, pantano |
| `brasa_lago_2` | Cajado Igneo do Nenufar | INCOMUM | 3 | 15.2 | FOGO | lago, praia, pantano |
| `brasa_lago_3` | Baculo de Chamas da Ninfa | EPICA | 2 | 20 | FOGO | lago, praia, pantano |
| `brasa_pantano_1` | Cajado de Brasa do Lodo | COMUM | 2 | 12.1 | FOGO | pantano, lago, selva |
| `brasa_pantano_2` | Cajado Ardente do Brejo | RARA | 1 | 14.9 | FOGO | pantano, lago, selva |
| `brasa_pantano_3` | Baculo de Chamas da Nevoa | EPICA | 3 | 21.8 | FOGO | pantano, lago, selva |
| `brasa_selva_1` | Cajado de Brasa do Cipo | COMUM | 1 | 11 | FOGO | selva, floresta, pantano |
| `brasa_selva_2` | Cajado de Brasa da Onca | COMUM | 3 | 13.2 | FOGO | selva, pantano |
| `brasa_selva_3` | Cajado Ardente da Copa | RARA | 4 | 19.3 | FOGO | selva |
| `brasa_montanha_1` | Cajado de Brasa da Rocha | COMUM | 4 | 14.3 | FOGO | montanha, tundra |
| `brasa_montanha_2` | Baculo de Chamas do Pico | EPICA | 1 | 18.2 | FOGO | montanha, tundra |
| `brasa_montanha_3` | Baculo Infernal da Escarpa | LENDARIA | 3 | 26.4 | FOGO | montanha, tundra |
| `brasa_deserto_1` | Cajado de Brasa da Duna | COMUM | 1 | 11 | FOGO | deserto, vulcanica, praia |
| `brasa_deserto_2` | Cajado Igneo do Oasis | INCOMUM | 4 | 16.4 | FOGO | deserto, vulcanica |
| `brasa_deserto_3` | Baculo Infernal do Sol Seco | LENDARIA | 2 | 24.2 | FOGO | deserto, vulcanica, praia |
| `brasa_tundra_1` | Cajado de Brasa da Neve | COMUM | 3 | 13.2 | FOGO | tundra, montanha |
| `brasa_tundra_2` | Cajado Igneo do Gelo Antigo | INCOMUM | 1 | 12.6 | FOGO | tundra, montanha |
| `brasa_tundra_3` | Baculo de Chamas da Aurora Fria | EPICA | 5 | 25.4 | FOGO | tundra |
| `brasa_encantada_1` | Cajado Igneo da Fada | INCOMUM | 5 | 17.7 | FOGO | encantada, masmorra |
| `brasa_encantada_2` | Baculo de Chamas do Cristal | EPICA | 4 | 23.6 | FOGO | encantada, masmorra |
| `brasa_encantada_3` | Baculo Infernal da Lua Azul | LENDARIA | 1 | 22 | FOGO | encantada, floresta, masmorra |
| `brasa_vulcanica_1` | Cajado Igneo da Cinza | INCOMUM | 1 | 12.6 | FOGO | vulcanica, deserto, masmorra |
| `brasa_vulcanica_2` | Cajado Ardente do Magma | RARA | 5 | 20.8 | FOGO | vulcanica, masmorra |
| `brasa_vulcanica_3` | Baculo Infernal da Caldeira | LENDARIA | 4 | 28.6 | FOGO | vulcanica, deserto, masmorra |
| `brasa_masmorra_1` | Cajado de Brasa da Cripta | COMUM | 1 | 11 | FOGO | masmorra, encantada, vulcanica |
| `brasa_masmorra_2` | Cajado de Brasa da Geoda | COMUM | 5 | 15.4 | FOGO | masmorra, encantada, vulcanica |
| `brasa_masmorra_3` | Baculo Infernal do Abismo | LENDARIA | 5 | 30.8 | FOGO | masmorra, encantada, vulcanica |
| `brasa_chefe_gelo` | Cajado Ardente do Trono de Gelo | RARA | 3 | 17.8 | FOGO | chefe: MONTANHAS GELADAS |
| `brasa_chefe_selva` | Cajado Ardente da Raiz Antiga | RARA | 3 | 17.8 | FOGO | chefe: SELVA PROFUNDA |
| `brasa_chefe_deserto` | Baculo de Chamas de Malakor | EPICA | 3 | 21.8 | FOGO | chefe: DESERTO DE MALAKOR |
| `brasa_chefe_masmorra` | Baculo de Chamas do Carcereiro | EPICA | 4 | 23.6 | FOGO | chefe: MASMORRA ABISSAL |
| `brasa_chefe_trama` | Baculo Infernal de Nyxalia | LENDARIA | 5 | 30.8 | FOGO | chefe: JORNADA DA TRAMA |

## VIGIA DA GEADA — CAJADO DE GELO

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `gelo` | Cajado de Gelo | COMUM | 1 | 8 | GELO | inicial |
| `geada_planicie_1` | Cajado Frio do Trigal | COMUM | 1 | 8 | GELO | planicie, floresta, lago |
| `geada_planicie_2` | Cajado de Geada da Campina | INCOMUM | 1 | 9.2 | GELO | planicie, floresta, lago |
| `geada_planicie_3` | Cajado Glacial do Vento Largo | RARA | 2 | 11.9 | GELO | planicie, floresta, lago |
| `geada_floresta_1` | Cajado Frio do Carvalho | COMUM | 1 | 8 | GELO | floresta, planicie, selva |
| `geada_floresta_2` | Cajado de Geada da Folha Viva | INCOMUM | 2 | 10.1 | GELO | floresta, planicie, selva |
| `geada_floresta_3` | Cajado Glacial do Bosque | RARA | 1 | 10.8 | GELO | floresta, planicie, selva |
| `geada_praia_1` | Cajado de Geada da Mare | INCOMUM | 1 | 15.6 | AGUA | praia, lago, deserto |
| `geada_praia_2` | Cajado Frio da Concha | COMUM | 2 | 15 | AGUA | praia, lago, deserto |
| `geada_praia_3` | Cajado Glacial do Recife | RARA | 3 | 22 | AGUA | praia, lago, deserto |
| `geada_lago_1` | Cajado Frio da Lagoa | COMUM | 1 | 13.6 | AGUA | lago, praia, pantano |
| `geada_lago_2` | Cajado de Geada do Nenufar | INCOMUM | 3 | 18.8 | AGUA | lago, praia, pantano |
| `geada_lago_3` | Baculo Polar da Ninfa | EPICA | 2 | 24.7 | AGUA | lago, praia, pantano |
| `geada_pantano_1` | Cajado Frio do Lodo | COMUM | 2 | 8.8 | GELO | pantano, lago, selva |
| `geada_pantano_2` | Cajado Glacial do Brejo | RARA | 1 | 10.8 | GELO | pantano, lago, selva |
| `geada_pantano_3` | Baculo Polar da Nevoa | EPICA | 3 | 15.8 | GELO | pantano, lago, selva |
| `geada_selva_1` | Cajado Frio do Cipo | COMUM | 1 | 8 | GELO | selva, floresta, pantano |
| `geada_selva_2` | Cajado Frio da Onca | COMUM | 3 | 9.6 | GELO | selva, pantano |
| `geada_selva_3` | Cajado Glacial da Copa | RARA | 4 | 14 | GELO | selva |
| `geada_montanha_1` | Cajado Frio da Rocha | COMUM | 4 | 10.4 | GELO | montanha, tundra |
| `geada_montanha_2` | Baculo Polar do Pico | EPICA | 1 | 13.2 | GELO | montanha, tundra |
| `geada_montanha_3` | Baculo do Zero da Escarpa | LENDARIA | 3 | 19.2 | GELO | montanha, tundra |
| `geada_deserto_1` | Cajado Frio da Duna | COMUM | 1 | 8 | GELO | deserto, vulcanica, praia |
| `geada_deserto_2` | Cajado de Geada do Oasis | INCOMUM | 4 | 12 | GELO | deserto, vulcanica |
| `geada_deserto_3` | Baculo do Zero do Sol Seco | LENDARIA | 2 | 17.6 | GELO | deserto, vulcanica, praia |
| `geada_tundra_1` | Cajado Frio da Neve | COMUM | 3 | 16.3 | AGUA | tundra, montanha |
| `geada_tundra_2` | Cajado de Geada do Gelo Antigo | INCOMUM | 1 | 15.6 | AGUA | tundra, montanha |
| `geada_tundra_3` | Baculo Polar da Aurora Fria | EPICA | 5 | 31.4 | AGUA | tundra |
| `geada_encantada_1` | Cajado de Geada da Fada | INCOMUM | 5 | 12.9 | GELO | encantada, masmorra |
| `geada_encantada_2` | Baculo Polar do Cristal | EPICA | 4 | 17.2 | GELO | encantada, masmorra |
| `geada_encantada_3` | Baculo do Zero da Lua Azul | LENDARIA | 1 | 16 | GELO | encantada, floresta, masmorra |
| `geada_vulcanica_1` | Cajado de Geada da Cinza | INCOMUM | 1 | 9.2 | GELO | vulcanica, deserto, masmorra |
| `geada_vulcanica_2` | Cajado Glacial do Magma | RARA | 5 | 15.1 | GELO | vulcanica, masmorra |
| `geada_vulcanica_3` | Baculo do Zero da Caldeira | LENDARIA | 4 | 20.8 | GELO | vulcanica, deserto, masmorra |
| `geada_masmorra_1` | Cajado Frio da Cripta | COMUM | 1 | 8 | GELO | masmorra, encantada, vulcanica |
| `geada_masmorra_2` | Cajado Frio da Geoda | COMUM | 5 | 11.2 | GELO | masmorra, encantada, vulcanica |
| `geada_masmorra_3` | Baculo do Zero do Abismo | LENDARIA | 5 | 22.4 | GELO | masmorra, encantada, vulcanica |
| `geada_chefe_gelo` | Cajado Glacial do Trono de Gelo | RARA | 3 | 13 | GELO | chefe: MONTANHAS GELADAS |
| `geada_chefe_selva` | Cajado Glacial da Raiz Antiga | RARA | 3 | 13 | GELO | chefe: SELVA PROFUNDA |
| `geada_chefe_deserto` | Baculo Polar de Malakor | EPICA | 3 | 15.8 | GELO | chefe: DESERTO DE MALAKOR |
| `geada_chefe_masmorra` | Baculo Polar do Carcereiro | EPICA | 4 | 17.2 | GELO | chefe: MASMORRA ABISSAL |
| `geada_chefe_trama` | Baculo do Zero de Nyxalia | LENDARIA | 5 | 22.4 | GELO | chefe: JORNADA DA TRAMA |

## KAEL VARNEN — ESPADA OBSCURA

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `espada_obscura` | Espada Obscura | COMUM | 1 | 13 | TREVAS | inicial |
| `kael_planicie_1` | Espada Sombria do Trigal | COMUM | 1 | 13 | TREVAS | planicie, floresta, lago |
| `kael_planicie_2` | Lamina Umbria da Campina | INCOMUM | 1 | 15 | TREVAS | planicie, floresta, lago |
| `kael_planicie_3` | Sabre Obscuro do Vento Largo | RARA | 2 | 19.3 | TREVAS | planicie, floresta, lago |
| `kael_floresta_1` | Espada Sombria do Carvalho | COMUM | 1 | 13 | TREVAS | floresta, planicie, selva |
| `kael_floresta_2` | Lamina Umbria da Folha Viva | INCOMUM | 2 | 16.4 | TREVAS | floresta, planicie, selva |
| `kael_floresta_3` | Sabre Obscuro do Bosque | RARA | 1 | 17.6 | TREVAS | floresta, planicie, selva |
| `kael_praia_1` | Lamina Umbria da Mare | INCOMUM | 1 | 15 | TREVAS | praia, lago, deserto |
| `kael_praia_2` | Espada Sombria da Concha | COMUM | 2 | 14.3 | TREVAS | praia, lago, deserto |
| `kael_praia_3` | Sabre Obscuro do Recife | RARA | 3 | 21.1 | TREVAS | praia, lago, deserto |
| `kael_lago_1` | Espada Sombria da Lagoa | COMUM | 1 | 13 | TREVAS | lago, praia, pantano |
| `kael_lago_2` | Lamina Umbria do Nenufar | INCOMUM | 3 | 17.9 | TREVAS | lago, praia, pantano |
| `kael_lago_3` | Montante do Breu da Ninfa | EPICA | 2 | 23.6 | TREVAS | lago, praia, pantano |
| `kael_pantano_1` | Espada Sombria do Lodo | COMUM | 2 | 14.3 | TREVAS | pantano, lago, selva |
| `kael_pantano_2` | Sabre Obscuro do Brejo | RARA | 1 | 17.6 | TREVAS | pantano, lago, selva |
| `kael_pantano_3` | Montante do Breu da Nevoa | EPICA | 3 | 25.7 | TREVAS | pantano, lago, selva |
| `kael_selva_1` | Espada Sombria do Cipo | COMUM | 1 | 13 | TREVAS | selva, floresta, pantano |
| `kael_selva_2` | Espada Sombria da Onca | COMUM | 3 | 15.6 | TREVAS | selva, pantano |
| `kael_selva_3` | Sabre Obscuro da Copa | RARA | 4 | 22.8 | TREVAS | selva |
| `kael_montanha_1` | Espada Sombria da Rocha | COMUM | 4 | 16.9 | TREVAS | montanha, tundra |
| `kael_montanha_2` | Montante do Breu do Pico | EPICA | 1 | 21.5 | TREVAS | montanha, tundra |
| `kael_montanha_3` | Ceifadora da Escarpa | LENDARIA | 3 | 31.2 | TREVAS | montanha, tundra |
| `kael_deserto_1` | Espada Sombria da Duna | COMUM | 1 | 13 | TREVAS | deserto, vulcanica, praia |
| `kael_deserto_2` | Lamina Umbria do Oasis | INCOMUM | 4 | 19.4 | TREVAS | deserto, vulcanica |
| `kael_deserto_3` | Ceifadora do Sol Seco | LENDARIA | 2 | 28.6 | TREVAS | deserto, vulcanica, praia |
| `kael_tundra_1` | Espada Sombria da Neve | COMUM | 3 | 15.6 | TREVAS | tundra, montanha |
| `kael_tundra_2` | Lamina Umbria do Gelo Antigo | INCOMUM | 1 | 15 | TREVAS | tundra, montanha |
| `kael_tundra_3` | Montante do Breu da Aurora Fria | EPICA | 5 | 30 | TREVAS | tundra |
| `kael_encantada_1` | Lamina Umbria da Fada | INCOMUM | 5 | 20.9 | TREVAS | encantada, masmorra |
| `kael_encantada_2` | Montante do Breu do Cristal | EPICA | 4 | 27.9 | TREVAS | encantada, masmorra |
| `kael_encantada_3` | Ceifadora da Lua Azul | LENDARIA | 1 | 26 | TREVAS | encantada, floresta, masmorra |
| `kael_vulcanica_1` | Lamina Umbria da Cinza | INCOMUM | 1 | 15 | TREVAS | vulcanica, deserto, masmorra |
| `kael_vulcanica_2` | Sabre Obscuro do Magma | RARA | 5 | 24.6 | TREVAS | vulcanica, masmorra |
| `kael_vulcanica_3` | Ceifadora da Caldeira | LENDARIA | 4 | 33.8 | TREVAS | vulcanica, deserto, masmorra |
| `kael_masmorra_1` | Espada Sombria da Cripta | COMUM | 1 | 13 | TREVAS | masmorra, encantada, vulcanica |
| `kael_masmorra_2` | Espada Sombria da Geoda | COMUM | 5 | 18.2 | TREVAS | masmorra, encantada, vulcanica |
| `kael_masmorra_3` | Ceifadora do Abismo | LENDARIA | 5 | 36.4 | TREVAS | masmorra, encantada, vulcanica |
| `kael_chefe_gelo` | Sabre Obscuro do Trono de Gelo | RARA | 3 | 21.1 | TREVAS | chefe: MONTANHAS GELADAS |
| `kael_chefe_selva` | Sabre Obscuro da Raiz Antiga | RARA | 3 | 21.1 | TREVAS | chefe: SELVA PROFUNDA |
| `kael_chefe_deserto` | Montante do Breu de Malakor | EPICA | 3 | 25.7 | TREVAS | chefe: DESERTO DE MALAKOR |
| `kael_chefe_masmorra` | Montante do Breu do Carcereiro | EPICA | 4 | 27.9 | TREVAS | chefe: MASMORRA ABISSAL |
| `kael_chefe_trama` | Ceifadora de Nyxalia | LENDARIA | 5 | 36.4 | TREVAS | chefe: JORNADA DA TRAMA |

## GUARDIAO DA AURORA — CETRO DE LUZ

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `cetro_aurora` | Cetro da Aurora | COMUM | 1 | 10 | LUZ | inicial |
| `aurora_planicie_1` | Cetro Claro do Trigal | COMUM | 1 | 10 | LUZ | planicie, floresta, lago |
| `aurora_planicie_2` | Cetro Bento da Campina | INCOMUM | 1 | 11.5 | LUZ | planicie, floresta, lago |
| `aurora_planicie_3` | Cetro Radiante do Vento Largo | RARA | 2 | 14.9 | LUZ | planicie, floresta, lago |
| `aurora_floresta_1` | Cetro Claro do Carvalho | COMUM | 1 | 10 | LUZ | floresta, planicie, selva |
| `aurora_floresta_2` | Cetro Bento da Folha Viva | INCOMUM | 2 | 12.6 | LUZ | floresta, planicie, selva |
| `aurora_floresta_3` | Cetro Radiante do Bosque | RARA | 1 | 13.5 | LUZ | floresta, planicie, selva |
| `aurora_praia_1` | Cetro Bento da Mare | INCOMUM | 1 | 11.5 | LUZ | praia, lago, deserto |
| `aurora_praia_2` | Cetro Claro da Concha | COMUM | 2 | 11 | LUZ | praia, lago, deserto |
| `aurora_praia_3` | Cetro Radiante do Recife | RARA | 3 | 16.2 | LUZ | praia, lago, deserto |
| `aurora_lago_1` | Cetro Claro da Lagoa | COMUM | 1 | 10 | LUZ | lago, praia, pantano |
| `aurora_lago_2` | Cetro Bento do Nenufar | INCOMUM | 3 | 13.8 | LUZ | lago, praia, pantano |
| `aurora_lago_3` | Cetro Sagrado da Ninfa | EPICA | 2 | 18.2 | LUZ | lago, praia, pantano |
| `aurora_pantano_1` | Cetro Claro do Lodo | COMUM | 2 | 11 | LUZ | pantano, lago, selva |
| `aurora_pantano_2` | Cetro Radiante do Brejo | RARA | 1 | 13.5 | LUZ | pantano, lago, selva |
| `aurora_pantano_3` | Cetro Sagrado da Nevoa | EPICA | 3 | 19.8 | LUZ | pantano, lago, selva |
| `aurora_selva_1` | Cetro Claro do Cipo | COMUM | 1 | 10 | LUZ | selva, floresta, pantano |
| `aurora_selva_2` | Cetro Claro da Onca | COMUM | 3 | 12 | LUZ | selva, pantano |
| `aurora_selva_3` | Cetro Radiante da Copa | RARA | 4 | 17.6 | LUZ | selva |
| `aurora_montanha_1` | Cetro Claro da Rocha | COMUM | 4 | 13 | LUZ | montanha, tundra |
| `aurora_montanha_2` | Cetro Sagrado do Pico | EPICA | 1 | 16.5 | LUZ | montanha, tundra |
| `aurora_montanha_3` | Cetro Celestial da Escarpa | LENDARIA | 3 | 24 | LUZ | montanha, tundra |
| `aurora_deserto_1` | Cetro Claro da Duna | COMUM | 1 | 10 | LUZ | deserto, vulcanica, praia |
| `aurora_deserto_2` | Cetro Bento do Oasis | INCOMUM | 4 | 15 | LUZ | deserto, vulcanica |
| `aurora_deserto_3` | Cetro Celestial do Sol Seco | LENDARIA | 2 | 22 | LUZ | deserto, vulcanica, praia |
| `aurora_tundra_1` | Cetro Claro da Neve | COMUM | 3 | 12 | LUZ | tundra, montanha |
| `aurora_tundra_2` | Cetro Bento do Gelo Antigo | INCOMUM | 1 | 11.5 | LUZ | tundra, montanha |
| `aurora_tundra_3` | Cetro Sagrado da Aurora Fria | EPICA | 5 | 23.1 | LUZ | tundra |
| `aurora_encantada_1` | Cetro Bento da Fada | INCOMUM | 5 | 16.1 | LUZ | encantada, masmorra |
| `aurora_encantada_2` | Cetro Sagrado do Cristal | EPICA | 4 | 21.5 | LUZ | encantada, masmorra |
| `aurora_encantada_3` | Cetro Celestial da Lua Azul | LENDARIA | 1 | 20 | LUZ | encantada, floresta, masmorra |
| `aurora_vulcanica_1` | Cetro Bento da Cinza | INCOMUM | 1 | 11.5 | LUZ | vulcanica, deserto, masmorra |
| `aurora_vulcanica_2` | Cetro Radiante do Magma | RARA | 5 | 18.9 | LUZ | vulcanica, masmorra |
| `aurora_vulcanica_3` | Cetro Celestial da Caldeira | LENDARIA | 4 | 26 | LUZ | vulcanica, deserto, masmorra |
| `aurora_masmorra_1` | Cetro Claro da Cripta | COMUM | 1 | 10 | LUZ | masmorra, encantada, vulcanica |
| `aurora_masmorra_2` | Cetro Claro da Geoda | COMUM | 5 | 14 | LUZ | masmorra, encantada, vulcanica |
| `aurora_masmorra_3` | Cetro Celestial do Abismo | LENDARIA | 5 | 28 | LUZ | masmorra, encantada, vulcanica |
| `aurora_chefe_gelo` | Cetro Radiante do Trono de Gelo | RARA | 3 | 16.2 | LUZ | chefe: MONTANHAS GELADAS |
| `aurora_chefe_selva` | Cetro Radiante da Raiz Antiga | RARA | 3 | 16.2 | LUZ | chefe: SELVA PROFUNDA |
| `aurora_chefe_deserto` | Cetro Sagrado de Malakor | EPICA | 3 | 19.8 | LUZ | chefe: DESERTO DE MALAKOR |
| `aurora_chefe_masmorra` | Cetro Sagrado do Carcereiro | EPICA | 4 | 21.5 | LUZ | chefe: MASMORRA ABISSAL |
| `aurora_chefe_trama` | Cetro Celestial de Nyxalia | LENDARIA | 5 | 28 | LUZ | chefe: JORNADA DA TRAMA |

## CAMINHANTE DO VAZIO — ADAGA DO VAZIO

| ID | Arma | Raridade | Nível | Dano | Elemento | Onde |
|---|---|---|---|---|---|---|
| `adaga_vazio` | Adaga do Vazio | COMUM | 1 | 7.5 | VAZIO | inicial |
| `vazio_planicie_1` | Adaga Oca do Trigal | COMUM | 1 | 7.5 | VAZIO | planicie, floresta, lago |
| `vazio_planicie_2` | Adaga Fendida da Campina | INCOMUM | 1 | 8.6 | VAZIO | planicie, floresta, lago |
| `vazio_planicie_3` | Punhal do Vazio do Vento Largo | RARA | 2 | 11.1 | VAZIO | planicie, floresta, lago |
| `vazio_floresta_1` | Adaga Oca do Carvalho | COMUM | 1 | 7.5 | VAZIO | floresta, planicie, selva |
| `vazio_floresta_2` | Adaga Fendida da Folha Viva | INCOMUM | 2 | 9.5 | VAZIO | floresta, planicie, selva |
| `vazio_floresta_3` | Punhal do Vazio do Bosque | RARA | 1 | 10.1 | VAZIO | floresta, planicie, selva |
| `vazio_praia_1` | Adaga Fendida da Mare | INCOMUM | 1 | 8.6 | VAZIO | praia, lago, deserto |
| `vazio_praia_2` | Adaga Oca da Concha | COMUM | 2 | 8.3 | VAZIO | praia, lago, deserto |
| `vazio_praia_3` | Punhal do Vazio do Recife | RARA | 3 | 12.2 | VAZIO | praia, lago, deserto |
| `vazio_lago_1` | Adaga Oca da Lagoa | COMUM | 1 | 7.5 | VAZIO | lago, praia, pantano |
| `vazio_lago_2` | Adaga Fendida do Nenufar | INCOMUM | 3 | 10.4 | VAZIO | lago, praia, pantano |
| `vazio_lago_3` | Punhal Astral da Ninfa | EPICA | 2 | 13.6 | VAZIO | lago, praia, pantano |
| `vazio_pantano_1` | Adaga Oca do Lodo | COMUM | 2 | 8.3 | VAZIO | pantano, lago, selva |
| `vazio_pantano_2` | Punhal do Vazio do Brejo | RARA | 1 | 10.1 | VAZIO | pantano, lago, selva |
| `vazio_pantano_3` | Punhal Astral da Nevoa | EPICA | 3 | 14.9 | VAZIO | pantano, lago, selva |
| `vazio_selva_1` | Adaga Oca do Cipo | COMUM | 1 | 7.5 | VAZIO | selva, floresta, pantano |
| `vazio_selva_2` | Adaga Oca da Onca | COMUM | 3 | 9 | VAZIO | selva, pantano |
| `vazio_selva_3` | Punhal do Vazio da Copa | RARA | 4 | 13.2 | VAZIO | selva |
| `vazio_montanha_1` | Adaga Oca da Rocha | COMUM | 4 | 9.8 | VAZIO | montanha, tundra |
| `vazio_montanha_2` | Punhal Astral do Pico | EPICA | 1 | 12.4 | VAZIO | montanha, tundra |
| `vazio_montanha_3` | Lamina do Nada da Escarpa | LENDARIA | 3 | 18 | VAZIO | montanha, tundra |
| `vazio_deserto_1` | Adaga Oca da Duna | COMUM | 1 | 7.5 | VAZIO | deserto, vulcanica, praia |
| `vazio_deserto_2` | Adaga Fendida do Oasis | INCOMUM | 4 | 11.2 | VAZIO | deserto, vulcanica |
| `vazio_deserto_3` | Lamina do Nada do Sol Seco | LENDARIA | 2 | 16.5 | VAZIO | deserto, vulcanica, praia |
| `vazio_tundra_1` | Adaga Oca da Neve | COMUM | 3 | 9 | VAZIO | tundra, montanha |
| `vazio_tundra_2` | Adaga Fendida do Gelo Antigo | INCOMUM | 1 | 8.6 | VAZIO | tundra, montanha |
| `vazio_tundra_3` | Punhal Astral da Aurora Fria | EPICA | 5 | 17.3 | VAZIO | tundra |
| `vazio_encantada_1` | Adaga Fendida da Fada | INCOMUM | 5 | 12.1 | VAZIO | encantada, masmorra |
| `vazio_encantada_2` | Punhal Astral do Cristal | EPICA | 4 | 16.1 | VAZIO | encantada, masmorra |
| `vazio_encantada_3` | Lamina do Nada da Lua Azul | LENDARIA | 1 | 15 | VAZIO | encantada, floresta, masmorra |
| `vazio_vulcanica_1` | Adaga Fendida da Cinza | INCOMUM | 1 | 8.6 | VAZIO | vulcanica, deserto, masmorra |
| `vazio_vulcanica_2` | Punhal do Vazio do Magma | RARA | 5 | 14.2 | VAZIO | vulcanica, masmorra |
| `vazio_vulcanica_3` | Lamina do Nada da Caldeira | LENDARIA | 4 | 19.5 | VAZIO | vulcanica, deserto, masmorra |
| `vazio_masmorra_1` | Adaga Oca da Cripta | COMUM | 1 | 7.5 | VAZIO | masmorra, encantada, vulcanica |
| `vazio_masmorra_2` | Adaga Oca da Geoda | COMUM | 5 | 10.5 | VAZIO | masmorra, encantada, vulcanica |
| `vazio_masmorra_3` | Lamina do Nada do Abismo | LENDARIA | 5 | 21 | VAZIO | masmorra, encantada, vulcanica |
| `vazio_chefe_gelo` | Punhal do Vazio do Trono de Gelo | RARA | 3 | 12.2 | VAZIO | chefe: MONTANHAS GELADAS |
| `vazio_chefe_selva` | Punhal do Vazio da Raiz Antiga | RARA | 3 | 12.2 | VAZIO | chefe: SELVA PROFUNDA |
| `vazio_chefe_deserto` | Punhal Astral de Malakor | EPICA | 3 | 14.9 | VAZIO | chefe: DESERTO DE MALAKOR |
| `vazio_chefe_masmorra` | Punhal Astral do Carcereiro | EPICA | 4 | 16.1 | VAZIO | chefe: MASMORRA ABISSAL |
| `vazio_chefe_trama` | Lamina do Nada de Nyxalia | LENDARIA | 5 | 21 | VAZIO | chefe: JORNADA DA TRAMA |

## Armas anteriores ao sistema

Não são mais sorteadas nem vendidas. Continuam nos saves antigos e funcionam para os personagens que já existiam, quando a escola da classe permite.

Tocha Elemental, Orbe de Vento, Espada Longa Runica, Livro de Magia, Adaga Silente, Lanca de Guarda, Machado de Batalha, Arco Curto, Cajado Tempestade, Cajado Peconhento, Cajado Arcano, Arcabuz Rubro, Arco Glacial, Lanca de Cipo, Machado de Malakor, Cajado Sombrio, Tocha Solar, Lamina da Aurora, Coracao de Nyxalia.
