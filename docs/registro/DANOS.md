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

## Ramos por tipo (em `updEnemies`)

- Rato: presente. Golem/urso: presente.
