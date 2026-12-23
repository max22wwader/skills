# Chefe Ashen Weaver (trama)

Gerado por `scripts/registro/chefe.js` a partir do código (`updBoss`, `updFx`, `updHazards`, `BPAT`). Não editar à mão.

Chefe com 700 PV. Contato: dano 1 (sem contato durante a introdução).
Invencibilidade de 0,9 s após cada dano recebido. A armadura absorve dano antes da vida.

## Fases

| Fase | Limite de PV | Padrões possíveis | Velocidade | Ao entrar |
|---|---|---|---|---|
| 1 | acima de 50% | correntes, ondas, chamas, rajada | ×1,00 | - |
| 2 | 25% a 50% | correntes, ondas, chamas, rajada, espiral, salto | ×1,28 | onda de 100 px/s, 2 cultistas |
| 3 (fúria) | abaixo de 25% | correntes, ondas, chamas, espiral, salto, rajada | ×1,56 | onda de 100 px/s com dano 2, 1 cultista |

## Ataques

| Padrão | Efeito | Dano | Quantidade (fase 1/2/3) | Cadência e duração |
|---|---|---|---|---|
| correntes | braços giram em volta do chefe, alcance até 160 px; na fase 2+ lançam lanças | 1 por contato; lança 1 | braços 3/4/5; lanças na fase 2+ | lanças após 0,85 s de telegrafia, a cada 0,43 s (fase 2) e 0,35 s (fúria); braços por 4,2 s |
| ondas | anéis com abertura de passagem | 1 (fase 1-2); 2 (fúria) | 3/4/5 ondas | intervalo 0,95 s ÷ (1 + 0,15 × fase); velocidade 85/95/105 px/s; abertura 1,15 rad (fase 1-2) ou 0,9 rad (fúria) |
| chamas | marca 3/5/7 pontos (o primeiro sobre o jogador); ao explodir, zona de fogo | explosão 2 em raio 24 px; fogo: dano 1 a cada 0,7 s por 2,6 s, raio 18 px | 3/5/7 explosões | telegrafia de 0,9 s + 0,12 s por marca; duração 2,3 s |
| espiral | tiros em espiral girando | 1 por tiro | 2 tiros (fase 1); 3 (fases 2 e 3) por disparo | disparo a cada 0,07 s (fase 1), 0,05 s (fase 2), 0,04 s (fúria); 3 s de duração; velocidade 78 |
| rajada | anel de tiros | 1 por tiro | 14/16/18 tiros | disparo a cada 0,6 s (fase 1), 0,47 s (fase 2), 0,38 s (fúria); 1,9 s de duração; velocidade 62 |
| salto | pousa sobre a posição do jogador e cria onda | pouso 2 em raio 33 px (marca 28 px + jogador 5 px); onda 1 (fase 2) ou 2 (fúria) | 1 pouso | marca no chão de 1,05 s; voo entre 0,15 s e 1,16 s do ataque (pouso no fim); duração 1,3 s |

Observação: a velocidade da fase também acelera as cadências (lanças, espiral e rajada). Ataques não se repetem em sequência (o último padrão sai do sorteio).
