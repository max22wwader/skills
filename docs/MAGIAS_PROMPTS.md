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

---

## Expansão: SPELL_013 a SPELL_031 e novos elementos

> **Fonte:** banco ampliado do projeto Aetherion (PR #13 do repositório; `data/npcs.json`, `spells.json`, `elements.json`, `fauna.json`). Esses arquivos ainda não estão neste branch; os ids abaixo só valem depois do merge. Tudo marcado como `provisional` no banco continua **provisório** aqui.

Elementos novos: Sonora (`ELEM_SOUND`), Temporal (`ELEM_TIME`), Gravitacional (`ELEM_GRAVITY`), Cristalina (`ELEM_CRYSTAL`), Sonhos (`ELEM_DREAM`), Vazio (`ELEM_VOID`), Astral (`ELEM_ASTRAL`). Categorias de magia em `spells.json`: Evocação, Invocação, Encantamento, Ilusão, Transmutação, Adivinhação, Runologia, Alquimia, Proteção, Restauração e Deslocamento (esta última é provisória).

| ID | Nome | Elemento | Grau | Custo | Recarga | Categoria | Efeito |
|---|---|---|---|---|---|---|---|
| SPELL_013 | Chuva de Meteoro Solar | Fogo | 5 | 75 mana | 18s | Evocacao | Meteoros de fogo caem sobre a área e deixam Queimadura (6s). |
| SPELL_014 | Tsunami Abissal | Água | 5 | 70 mana | 16s | Evocacao | Onda gigante que causa dano em área, aplica Molhado e empurra os inimigos. |
| SPELL_015 | Estalactite Glacial | Gelo | 3 | 42 mana | 8s | Evocacao | Lança de gelo perfurante que causa Lentidão (4s). |
| SPELL_016 | Tempestade de Raios | Eletricidade | 5 | 80 mana | 20s | Evocacao | Raios em área; causam +25% de dano em alvos com Aura de Água (molhados). |
| SPELL_017 | Terremoto Ancestral | Terra | 4 | 60 mana | 14s | Evocacao | Abalo contundente em área que atordoa levemente (1,5s). |
| SPELL_018 | Olho do Furacão | Ar | 4 | 58 mana | 15s | Evocacao | Puxa e dispersa os inimigos e causa dano contínuo (6s). |
| SPELL_019 | Sopro da Floresta | Natureza | 3 | 38 mana | 12s | Restauracao | Cura leve em área e remove veneno. |
| SPELL_020 | Julgamento de Solara | Luz | 6 | 95 mana | 24s | Evocacao | Dano sagrado em área; +25% contra mortos-vivos e demônios. |
| SPELL_021 | Passo das Sombras | Trevas | 2 | 28 mana | 8s | Deslocamento | Teletransporte curto para trás do alvo e furtividade breve (3s). |
| SPELL_022 | Legião do Abismo | Espírito | 6 | 110 mana | 35s | Invocacao | Invoca até 2 sombras ao mesmo tempo por 35s. |
| SPELL_023 | Singularidade Arcana | Arcano | 7 | 130 mana | 40s | Evocacao | Dano arcano massivo em área. |
| SPELL_024 | Dreno Vital | Sangue | 3 | 8% HP | 10s | Evocacao | Causa dano e recupera 40% do dano causado em HP. |
| SPELL_025 | Onda de Ressonância | Sonora | 3 | 40 mana | 9s | Evocacao | Onda sonora que vibra no alvo e o deixa Atordoado (1s). |
| SPELL_026 | Retrocesso Temporal | Temporal | 4 | 55 mana | 14s | Evocacao | Distorce o tempo do alvo e causa Lentidão (4s). |
| SPELL_027 | Poço Gravitacional | Gravitacional | 4 | 58 mana | 15s | Evocacao | Campo de gravidade que puxa o alvo e o esmaga. |
| SPELL_028 | Lança de Cristal | Cristalina | 3 | 38 mana | 8s | Evocacao | Estilhaço cristalino perfurante. |
| SPELL_029 | Pesadelo Compartilhado | Sonhos | 3 | 36 mana | 10s | Ilusao | Projeta um pesadelo na mente do alvo e causa dano contínuo por 5s. |
| SPELL_030 | Anulação do Vazio | Vazio | 5 | 78 mana | 20s | Evocacao | Rasga o espaço e causa dano em área. |
| SPELL_031 | Chuva de Estrelas | Astral | 4 | 60 mana | 13s | Evocacao | Fragmentos estelares caem sobre o alvo. |

### SPELL_013 — Chuva de Meteoro Solar (Fogo)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: meteoros de fogo laranja e preto caindo do alto, sombras circulares no chão, crateras em brasa. Paleta: laranja, vermelho, preto.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_013). Meteoros de fogo caem sobre a área e deixam Queimadura (6s).
```

### SPELL_014 — Tsunami Abissal (Água)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: onda gigante azul-profundo com espuma branca cobrindo a tela, redemoinhos. Paleta: azul-escuro, turquesa, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_014). Onda gigante que causa dano em área, aplica Molhado e empurra os inimigos.
```

### SPELL_015 — Estalactite Glacial (Gelo)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: lança de gelo cristalina perfurando em linha, trilha de geada. Paleta: azul-claro, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_015). Lança de gelo perfurante que causa Lentidão (4s).
```

### SPELL_016 — Tempestade de Raios (Eletricidade)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: raios amarelos em área caindo do céu escuro, flashes brancos. Paleta: amarelo, azul, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_016). Raios em área; causam +25% de dano em alvos com Aura de Água (molhados).
```

### SPELL_017 — Terremoto Ancestral (Terra)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: rachaduras radiais no chão, pedras saltando, onda de poeira. Paleta: marrom, cinza, ocre.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_017). Abalo contundente em área que atordoa levemente (1,5s).
```

### SPELL_018 — Olho do Furacão (Ar)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: redemoinho de vento com olho calmo no centro, folhas e poeira em espiral. Paleta: branco, cinza, azul-pálido.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_018). Puxa e dispersa os inimigos e causa dano contínuo (6s).
```

### SPELL_019 — Sopro da Floresta (Natureza)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: brisa verde com folhas e pétalas curando em área, brotos no chão. Paleta: verde, dourado-claro.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_019). Cura leve em área e remove veneno.
```

### SPELL_020 — Julgamento de Solara (Luz)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: feixe e círculo de luz sagrada caindo do alto, asas e símbolo solar. Paleta: dourado, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_020). Dano sagrado em área; +25% contra mortos-vivos e demônios.
```

### SPELL_021 — Passo das Sombras (Trevas)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: silhueta que se dissolve em sombra e reaparece atrás do alvo, fumaça roxa. Paleta: roxo, preto.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_021). Teletransporte curto para trás do alvo e furtividade breve (3s).
```

### SPELL_022 — Legião do Abismo (Espírito)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: duas sombras gigantes emergindo de um portal escuro, olhos brancos. Paleta: azul-esverdeado, preto, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_022). Invoca até 2 sombras ao mesmo tempo por 35s.
```

### SPELL_023 — Singularidade Arcana (Arcano)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: esfera arcana colapsando e explodindo em onda de runas violeta e dourada. Paleta: roxo, dourado, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_023). Dano arcano massivo em área.
```

### SPELL_024 — Dreno Vital (Sangue)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: filetes vermelhos sugando energia do alvo para o conjurador. Paleta: vermelho, preto.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_024). Causa dano e recupera 40% do dano causado em HP.
```

### SPELL_025 — Onda de Ressonância (Sonora)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: anéis concêntricos de onda sonora vibrando no ar, distorção. Paleta: branco, ciano, rosa-pálido.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_025). Onda sonora que vibra no alvo e o deixa Atordoado (1s).
```

### SPELL_026 — Retrocesso Temporal (Temporal)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: relógio espectral com ponteiros girando ao contrário, alvo em câmera lenta. Paleta: sépia, dourado, azul.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_026). Distorce o tempo do alvo e causa Lentidão (4s).
```

### SPELL_027 — Poço Gravitacional (Gravitacional)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: esfera negra com anel de poeira sendo sugada, chão afundando. Paleta: preto, roxo, cinza.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_027). Campo de gravidade que puxa o alvo e o esmaga.
```

### SPELL_028 — Lança de Cristal (Cristalina)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: estilhaço de cristal facetado perfurando com brilho prismático. Paleta: ciano, rosa, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_028). Estilhaço cristalino perfurante.
```

### SPELL_029 — Pesadelo Compartilhado (Sonhos)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: névoa de pesadelo com rostos distorcidos envolvendo o alvo. Paleta: roxo-escuro, azul, magenta.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_029). Projeta um pesadelo na mente do alvo e causa dano contínuo por 5s.
```

### SPELL_030 — Anulação do Vazio (Vazio)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: rasgo negro no espaço com bordas violeta engolindo a luz. Paleta: preto, violeta.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_030). Rasga o espaço e causa dano em área.
```

### SPELL_031 — Chuva de Estrelas (Astral)
```
Arte: efeito de magia 2D em pixel art 16-bit, top-down, spritesheet com fases criando (6), carregando (8, loop) e lançando + impacto (12), fundo transparente: fragmentos estelares caindo em arco com rastro luminoso. Paleta: azul-noite, dourado, branco.
Implementação: siga o molde de implementação, lendo custo, recarga, base_power e efeitos de data/spells.json (SPELL_031). Fragmentos estelares caem sobre o alvo.
```

### Novas reações

| ID | Reação | Elementos | Efeito |
|---|---|---|---|
| REACT_009 | Ressonância Estilhaçante | Sonora + Cristalina | Ressonância estilhaça o cristal e reduz a armadura do alvo. |
| REACT_010 | Colapso Estelar | Gravitacional + Fogo | Gravidade comprime o fogo e puxa os alvos para o centro. |
| REACT_011 | Estase Absoluta | Temporal + Gelo | O tempo para e o gelo prende o alvo. |
| REACT_012 | Dreno Dimensional | Vazio + Arcano | O vazio engole a magia do alvo, silenciando-o. |
| REACT_013 | Pesadelo Profundo | Sonhos + Trevas | Sonhos e trevas despertam o medo do alvo. |
| REACT_014 | Alinhamento Cósmico | Astral + Luz | Luz estelar remove efeitos negativos. |

Use o mesmo prompt de reação da seção anterior, combinando as cores dos dois elementos.
