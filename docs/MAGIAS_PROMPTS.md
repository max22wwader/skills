# Prompts de magias — Aethelgard: As Cinzas da Trama

Fontes: `data/spells.json` (12 magias, 7 graus de domínio) e `data/elements.json` (13 elementos, matriz de fraquezas, 8 reações).
Estilo: efeitos 2D em pixel art 16-bit, vista top-down, spritesheet de animação, fundo transparente. Para cada magia: **Prompt de arte (VFX)** e **Prompt de implementação**. Valores de dano, custo e recarga vêm de `data/`, nunca fixos no código.

## Molde de prompt de arte (VFX)

```
Efeito de magia 2D em pixel art 16-bit, vista de cima (top-down), spritesheet horizontal de {N} quadros, fundo transparente. Magia: {nome} (elemento {elemento}). Cores: {paleta}. Animação: {início -> pico -> dissipação}. Brilho e partículas leves, contorno escuro suave, sem personagens, sem texto, quadros de 64x64.
```

## Molde de prompt de implementação

```
Implemente a magia {id} ({nome}). Leia custo, recarga, base_power, escola e efeitos de data/spells.json. Custo final = cost * (1 - mana_cost_reduction do grau de domínio do jogador); dano = (magic + base_power) * damage_multiplier do grau * multiplicador do elemento (data/elements.json). Aplique estados e reações conforme os efeitos. Respeite safe zones (sem lançar ataque no acampamento ou interior). Toque o VFX e o som ao lançar, impactar e dissipar.
```

## Magias

| ID | Nome | Elemento | Grau | Custo | Recarga | Efeito |
|---|---|---|---|---|---|---|
| SPELL_001 | Lança Solar | Fogo | 1 | 25 mana | 4s | Dano + queimadura 5s |
| SPELL_002 | Maré Cortante | Água | 1 | 22 mana | 4s | Dano em linha + Molhado |
| SPELL_003 | Prisão de Geada | Gelo | 2 | 35 mana | 10s | Congela 2,5s se Molhado |
| SPELL_004 | Relâmpago em Cadeia | Eletricidade | 3 | 45 mana | 8s | Salta até 3 alvos (+ em Molhados) |
| SPELL_005 | Muralha de Obsidiana | Terra | 2 | 30 mana | 12s | Barreira destrutível; aterra raios |
| SPELL_006 | Corte de Vácuo | Ar | 1 | 20 mana | 3s | Dano, empurrão e aceleração |
| SPELL_007 | Raízes Prisioneiras | Natureza | 2 | 32 mana | 9s | Imobiliza; espinhos/veneno |
| SPELL_008 | Pulso de Aurora | Luz | 3 | 40 mana | 14s | Cura aliados e purifica maldições |
| SPELL_009 | Vórtice do Crepúsculo | Trevas | 4 | 55 mana | 16s | Puxa; Cegueira e Silêncio 3s |
| SPELL_010 | Convocar Sombra | Espírito | 4 | 70 mana | 25s | Invoca criatura derrotada por 45s |
| SPELL_011 | Fenda Dimensional | Arcano | 5 | 90 mana | 30s | Teletransporte curto ou mais alcance |
| SPELL_012 | Pacto Carmesim | Sangue | 6 | 15% do HP | 20s | +40% Dano Mágico por 10s |

### SPELL_001 — Lança Solar (Fogo)
```
Arte: lança de fogo dourado-alaranjado que voa em linha reta, cauda de brasas, explosão curta de chamas no impacto e chamas residuais (queimadura). 8 quadros de voo + 6 de impacto, paleta laranja, amarelo e vermelho.
Implementação: projétil em linha; dano + estado burn 5s (data/statuses). Reage com Ar (Tempestade de Chamas) e Gelo (Vapor Cegante).
```

### SPELL_002 — Maré Cortante (Água)
```
Arte: lâmina de água azul-turquesa que corta o chão em linha reta, espuma branca nas bordas, respingos no fim. 6 quadros, paleta azul, turquesa e branco.
Implementação: dano em linha (todos os alvos no caminho), aplica Molhado. Prepara Prisão de Geada, Relâmpago em Cadeia e Descarga em Área.
```

### SPELL_003 — Prisão de Geada (Gelo)
```
Arte: cristais de gelo azul-claro que nascem do chão e cercam o alvo, brilho gelado, rachaduras brancas, estilhaços ao quebrar. 8 quadros, paleta azul-gelo e branco.
Implementação: congela 2,5s apenas se o alvo estiver Molhado; senão, só dano. Reação Congelamento Profundo com Água.
```

### SPELL_004 — Relâmpago em Cadeia (Eletricidade)
```
Arte: raio amarelo e azul que salta entre alvos em arcos irregulares, faíscas nos pontos de contato, flash branco. 6 quadros por salto, paleta amarelo-elétrico, azul e branco.
Implementação: salta entre até 3 inimigos, dano extra contra Molhado. Aterrado por Muralha de Obsidiana. Reação Descarga em Área com Água.
```

### SPELL_005 — Muralha de Obsidiana (Terra)
```
Arte: muralha de rochas negras vítreas com reflexos roxos que sobe do chão, rachaduras e poeira, e se estilhaça ao destruir. 8 quadros de subida, 6 de destruição, paleta preto, roxo e cinza.
Implementação: barreira destrutível com vida própria, sem dano; aterra Eletricidade inimiga. Respeita colisão.
```

### SPELL_006 — Corte de Vácuo (Ar)
```
Arte: meia-lua branco-azulada translúcida que corta o ar, linhas de vento e folhas ao redor, rastro curto. 5 quadros, paleta branco, azul-pálido e cinza.
Implementação: dano rápido, empurrão e aceleração (haste). Reação Tempestade de Chamas com Fogo.
```

### SPELL_007 — Raízes Prisioneiras (Natureza)
```
Arte: raízes verdes e espinhosas que brotam do chão e prendem o alvo, folhas, gotas verdes de veneno. 8 quadros, paleta verde-musgo, marrom e verde-lima.
Implementação: imobiliza e causa dano de espinhos/veneno. Reação Crescimento Selvagem com Água.
```

### SPELL_008 — Pulso de Aurora (Luz)
```
Arte: onda circular dourada e branca que se expande do centro, partículas de luz subindo, aura quente em aliados e símbolo solar no chão. 8 quadros, paleta dourado, branco e rosa-pálido.
Implementação: cura aliados e remove maldições; não causa dano. Reação Purificação Divina com Espírito.
```

### SPELL_009 — Vórtice do Crepúsculo (Trevas)
```
Arte: redemoinho roxo-escuro e preto com centro vazio, fios de sombra puxando para dentro, olhos brancos fracos no centro. 8 quadros em loop, paleta roxo, preto e magenta.
Implementação: puxa inimigos, causa Cegueira e Silêncio por 3s. Reação Corrupção Espiritual com Espírito.
```

### SPELL_010 — Convocar Sombra (Espírito)
```
Arte: círculo espectral azul-esverdeado no chão, silhueta translúcida da criatura derrotada que emerge de névoa, olhos brilhantes. 8 quadros de invocação, paleta azul-esverdeado, cinza e branco.
Implementação: invoca por 45s uma criatura derrotada (usa monsters.json), sem dano direto do conjurador. Custo e recarga de data/.
```

### SPELL_011 — Fenda Dimensional (Arcano)
```
Arte: fenda vertical roxa e dourada que se abre no ar com bordas serrilhadas, estrelas e distorção, fecha com estalo. 8 quadros de abertura, 6 de fechamento, paleta roxo, dourado e branco.
Implementação: teletransporte curto ou ampliação de alcance, sem dano. Bloqueado onde a lore proibir (ex.: arenas travadas).
```

### SPELL_012 — Pacto Carmesim (Sangue)
```
Arte: runa vermelha-escura no chão, filetes de sangue subindo em espiral até o conjurador, aura carmesim pulsante por 10s. 8 quadros de ativação + loop de aura, paleta vermelho, preto e rosa-escuro.
Implementação: consome 15% do HP e concede +40% de dano mágico por 10s. Recusado pelo Culto da Aurora; bloqueado se HP insuficiente.
```

## Reações elementais (efeito visual extra)

| ID | Reação | Elementos | Visual |
|---|---|---|---|
| REACT_001 | Descarga em Área | Água + Eletricidade | arcos elétricos pela poça, em área |
| REACT_002 | Congelamento Profundo | Água + Gelo | bloco de gelo total sobre o alvo |
| REACT_003 | Tempestade de Chamas | Fogo + Ar | redemoinho de fogo em área |
| REACT_004 | Lama Pesada | Terra + Água | poça de lama marrom que prende |
| REACT_005 | Vapor Cegante | Fogo + Gelo | nuvem de vapor branco que cega |
| REACT_006 | Crescimento Selvagem | Natureza + Água | vegetação rápida que prende alvos |
| REACT_007 | Purificação Divina | Luz + Espírito | clarão dourado que fere o profano |
| REACT_008 | Corrupção Espiritual | Trevas + Espírito | fumaça roxa que contamina o alvo |

```
Prompt de arte (qualquer reação): efeito de reação elemental em pixel art 16-bit, top-down, spritesheet de 8 quadros, fundo transparente, combinando as cores de {elemento_1} e {elemento_2}, com flash central, partículas e área de efeito circular.
Prompt de implementação: dispare a reação quando os dois elementos se encontrarem dentro de reaction_window_seconds de data/elements.json, aplicando o efeito da reação e tocando o VFX. Não empilhe a mesma reação no mesmo alvo dentro da janela.
```

## Como usar

1. Gerar o VFX de cada magia com o prompt de arte e aprovar o visual.
2. Passar o prompt de implementação (o molde, ou o específico) à engine (`defold/` ou `godot/`).
3. Qualquer valor ou regra fora de `data/` deve ficar marcado como **provisório**.
