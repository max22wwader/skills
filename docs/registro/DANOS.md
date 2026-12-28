# Padrões de dano por ataque dos monstros

Gerado por `scripts/registro/danos.js` a partir do código (`ED`, `AIT`, `updEnemies`). Não editar à mão.

- Contato: todo monstro causa `dmg` de `ED` ao encostar (exceto o cervo, com 0). O jogador tem 0,9 s de invencibilidade após cada dano.
- Dano recebido passa primeiro pela armadura (`P.armor`), depois pela vida.

| Tipo | Família (IA) | Dano de contato | Ataque especial | Alcance / recarga |
|---|---|---|---|---|
| besouro_fogo | chargeAI | 1 (1 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 120 px / 2.4 s |
| slime_fogo | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 80 px / 1.6–2.4 s |
| tartaruga_fogo | chargeAI | 1 (2 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 140 px / 2.5 s |
| golem_fogo | ramo próprio | 1 | Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador. | 54 px (ativa o golpe) / 1,8–2,6 s |
| boneco_gelo | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 70 px / 1.8–2.6 s |
| caranguejo_gelo | chargeAI | 1 (1 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 130 px / 2.2 s |
| elemental_gelo | impAI | 1 | Lança 2 projéteis de dano 1 após conjurar e teleporta para perto do jogador. | - / 2,2–3,2 s |
| esqueleto_gelo | ramo próprio | 1 | Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2. | 190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1))) |
| golem_gelo | ramo próprio | 1 | Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador. | 54 px (ativa o golpe) / 1,8–2,6 s |
| lobo_gelo | recuoAI | 1 | Recua e depois dá o bote. Dano só por contato. | 95 px / 1.6–2.4 s |
| slime_gelo | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 80 px / 1.6–2.4 s |
| yeti_gelo | chargeAI | 1 (2 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 140 px / 2.5 s |
| rata | ramo próprio | 1 | Bote rápido (lunge). Dano só por contato. | - |
| cultista | ramo próprio | 1 | Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2. | 190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1))) |
| golem | ramo próprio | 1 | Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador. | 54 px (ativa o golpe) / 1,8–2,6 s |
| esqueleto | ramo próprio | 1 | Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2. | 190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1))) |
| goblin | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 70 px / 1.2–2 s |
| orc | chargeAI | 1 (2 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 140 px / 2.5 s |
| garg | chargeAI | 1 (2 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 170 px / 2.2 s |
| morcego | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 95 px / 1.3–2.0 s |
| gosma | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 75 px / 1.5–2.2 s |
| diabrete | impAI | 1 | Lança 2 projéteis de dano 1 após conjurar e teleporta para perto do jogador. | - / 2,2–3,2 s |
| treant | treantAI | 1 | Invoca raízes no jogador (2, ou 3 no andar 3+). A 1ª raiz dá dano 1 após 0,9 s; a 2ª e a 3ª, após 1,05 s e 1,2 s. Raio de acerto 24 px. | - / 2,4–3,2 s |
| javali | chargeAI | 1 (1 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 130 px / 2.2 s |
| lobo | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 85 px / 1.1–1.8 s |
| urso | ramo próprio | 1 | Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador. | 54 px (ativa o golpe) / 1,8–2,6 s |
| cervo | fleeAI | 0 | Foge do jogador. Sem ataque. | - |
| besta | chargeAI | 1 (1 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 150 px / 1.6 s |
| lobo_floresta | recuoAI | 1 | Recua e depois dá o bote. Dano só por contato. | 95 px / 1.6–2.4 s |
| cogu_esporo | esporoAI | 1 | Solta 8 esporos em anel, projéteis de dano 1. | 72 px / 3–4 s |
| ra_toxica | cuspeAI | 1 | Cuspe a até 130 px: telegrafa 0,45 s e dispara 1 projétil de dano 1 (110 px/s, dura 2 s). Entre os cuspes, salta com alcance de 110 px. | 130 px (cuspe) / 2,2–3 s |
| sanguessuga | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 50 px / 1.6–2.4 s |
| aranha_cristal | lungeAI | 1 | Bote dirigido. Dano só por contato durante o bote. | 100 px / 1.4–2.2 s |
| besouro_minerio | chargeAI | 1 (1 na carga) | Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano. | 120 px / 2.4 s |
| esqueleto_pantano | ramo próprio | 1 | Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2. | 190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1))) |
| escorpiao | ramo próprio | 1 | Sem ataque | - |
| verme_areia | ramo próprio | 1 | Sem ataque | - |
| besouro_dourado | ramo próprio | 1 | Sem ataque | - |
| cascavel | ramo próprio | 1 | Sem ataque | - |
| elemental_areia | ramo próprio | 1 | Sem ataque | - |
| fada_sombria | ramo próprio | 1 | Sem ataque | - |
| fada_flor | ramo próprio | 1 | Sem ataque | - |
| golem_runico | ramo próprio | 1 | Sem ataque | - |
| raposa_mistica | ramo próprio | 1 | Sem ataque | - |
| cristal_arcano | ramo próprio | 1 | Sem ataque | - |
| treant_encantado | ramo próprio | 1 | Sem ataque | - |
| lobo_cinzento | ramo próprio | 1 | Sem ataque | - |
| javali_bravo | ramo próprio | 1 | Sem ataque | - |
| treant_floresta | ramo próprio | 1 | Sem ataque | - |
| aranha_musgo | ramo próprio | 1 | Sem ataque | - |
| druida_sombrio | ramo próprio | 1 | Sem ataque | - |
| lucio | ramo próprio | 1 | Sem ataque | - |
| sapo_chifrudo | ramo próprio | 1 | Sem ataque | - |
| serpente_lago | ramo próprio | 1 | Sem ataque | - |
| ninfa_agua | ramo próprio | 1 | Sem ataque | - |
| elemental_agua | ramo próprio | 1 | Sem ataque | - |
| guardiao_lago | ramo próprio | 1 | Sem ataque | - |
| golem_pedra | ramo próprio | 1 | Sem ataque | - |
| troll | ramo próprio | 1 | Sem ataque | - |
| lobo_branco | ramo próprio | 1 | Sem ataque | - |
| morcego_gigante | ramo próprio | 1 | Sem ataque | - |
| golem_cristal | ramo próprio | 1 | Sem ataque | - |
| hiena | ramo próprio | 1 | Sem ataque | - |
| bufalo | ramo próprio | 1 | Sem ataque | - |
| serpente_dourada | ramo próprio | 1 | Sem ataque | - |
| aguia | ramo próprio | 1 | Sem ataque | - |
| golem_terra | ramo próprio | 1 | Sem ataque | - |
| caranguejo | ramo próprio | 1 | Sem ataque | - |
| tartaruga | ramo próprio | 1 | Sem ataque | - |
| polvo | ramo próprio | 1 | Sem ataque | - |
| serpente_mar | ramo próprio | 1 | Sem ataque | - |
| esqueleto_pirata | ramo próprio | 1 | Sem ataque | - |
| sapo_venenoso | ramo próprio | 1 | Sem ataque | - |
| crocodilo | ramo próprio | 1 | Sem ataque | - |
| aranha_pantano | ramo próprio | 1 | Sem ataque | - |
| treant_pantano | ramo próprio | 1 | Sem ataque | - |
| lesma_acida | ramo próprio | 1 | Sem ataque | - |
| druida_pantano | ramo próprio | 1 | Sem ataque | - |
| pantera | ramo próprio | 1 | Sem ataque | - |
| gorila | ramo próprio | 1 | Sem ataque | - |
| louva_deus | ramo próprio | 1 | Sem ataque | - |
| naja | ramo próprio | 1 | Sem ataque | - |
| aranha_selva | ramo próprio | 1 | Sem ataque | - |
| treant_selva | ramo próprio | 1 | Sem ataque | - |
| urso_polar | ramo próprio | 1 | Sem ataque | - |
| lobo_artico | ramo próprio | 1 | Sem ataque | - |
| elemental_cristal | ramo próprio | 1 | Sem ataque | - |
| gigante_gelo | ramo próprio | 1 | Sem ataque | - |
| aranha_gelo | ramo próprio | 1 | Sem ataque | - |
| elemental_fogo | ramo próprio | 1 | Sem ataque | - |
| golem_magma | ramo próprio | 1 | Sem ataque | - |
| lagarto_fogo | ramo próprio | 1 | Sem ataque | - |
| escorpiao_brasa | ramo próprio | 1 | Sem ataque | - |
| demonio_alado | ramo próprio | 1 | Sem ataque | - |
| dragao | ramo próprio | 1 | Sem ataque | - |

## Ramos por tipo (em `updEnemies`)

- Rato: presente. Golem/urso: AUSENTE.
