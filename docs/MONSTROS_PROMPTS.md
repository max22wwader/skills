# Prompts de monstros — Aethelgard: As Cinzas da Trama

Fonte: `data/monsters.json` (15 monstros: 10 comuns/elite/raros e 5 chefes), `data/elements.json`, `data/spells.json`. Estatísticas, fraquezas, drops, domesticação e respawn vêm de `data/`; os prompts abaixo só descrevem **aparência** e **comportamento**. Não duplicar números no código.

Estilo: pixel art 16-bit top-down 3/4, mesma paleta e contorno escuro do restante do jogo (cinzas e brasas, acentos dourado e roxo).

## Molde de arte

```
Sprite de monstro 2D em pixel art 16-bit, visto de cima em perspectiva inclinada (top-down 3/4), spritesheet com 4 direções e animações: parado (4 quadros), andar (6), atacar (6), levar dano (3), morrer (6). Fundo transparente. Criatura: {descrição}. Cor dominante: {cores}. Escala: {pequeno | médio | grande | colossal}. Contorno escuro, sombra no chão, sem texto, quadros de {64x64 | 128x128 | 256x256}.
```

## Molde de comportamento (IA)

```
Implemente a IA do monstro {id} ({nome}). Leia stats, elementos, fraquezas, domesticação, drops, respawn e tags de data/monsters.json. Estados: ocioso -> patrulha -> alerta -> perseguição -> ataque -> fuga/morte. Raio de percepção e ataque derivados de speed e do tipo; use as fraquezas de data/elements.json. Respeite safe zones (acampamento e interiores: não entra, não ataca). Respawn por respawn_seconds e respawn_conditions. Dê os drops com a chance e min/max de data/.
```

## Visão geral

| ID | Nome | Nível | Raridade | Região | Elementos | Fraco a | Domável |
|---|---|---|---|---|---|---|---|
| MOB_001 | Lobo-de-Cinza | 3 | comum | Encosta das Cinzas, Vale Dourado | Físico | Fogo, Luz | sim |
| MOB_002 | Mula-sem-Cabeça | 16 | incomum | Vale Dourado | Fogo, Trevas | Água, Luz | montaria |
| MOB_003 | Curupira | 28 | raro | Pântano das Vozes Esquecidas | Natureza | — | não |
| MOB_004 | Lagarto-de-Pedra | 19 | incomum | Savana de Ysmara | Terra, Arcano | Água, Gelo | montaria |
| MOB_005 | Kitsune Sombria | 36 | elite | Pântano das Vozes Esquecidas | Fogo, Trevas | Luz, Água | sim |
| MOB_006 | Quetzalcoatl Jovem | 44 | raro | Savana de Ysmara | Ar, Eletricidade, Luz | Gelo, Terra | montaria |
| MOB_007 | Smilodon-de-Ferro | 24 | incomum | Ferroprofundo | Gelo | Fogo, Eletricidade | montaria |
| MOB_008 | Chacal de Anúbis | 27 | incomum | Deserto de Malakor | Terra, Trevas, Espírito | Luz, Água, Natureza | montaria |
| MOB_009 | Oni da Encosta | 38 | elite | Encosta das Cinzas | Terra, Fogo | Água, Natureza | não |
| MOB_010 | Boitatá | 42 | raro_alfa | Pântano das Vozes Esquecidas | Fogo, Espírito | Água, Terra, Luz | não |
| BOSS_001 | Leviatã de Ferroprofundo | 75 | chefe_mundial | Ferroprofundo | Fogo | Eletricidade | não |
| BOSS_002 | Kraken Jovem | 52 | elite_chefe | Coração de Nyxalia | Água | Eletricidade, Gelo, Natureza | não |
| BOSS_003 | Colosso de Ysmara | 80 | chefe_mundial | Savana de Ysmara | Terra, Natureza | Fogo, Gelo | não |
| BOSS_004 | Espectro da Aurora | 85 | chefe_mundial | Aurora Partida | Ar, Trevas, Espírito | Fogo, Gelo, Luz | não |
| BOSS_005 | Vhaelor, o Rei Partido | 98 | chefe_final | Coração de Nyxalia | Terra, Fogo, Trevas | Água, Luz, Gelo | não |

## Monstros

### MOB_001 — Lobo-de-Cinza (nível 3, comum)
Região: Encosta das Cinzas, Vale Dourado · Elementos: Físico · Fraco a: Fogo, Luz · Imune a: —. Domesticação: Pet/Alerta; não é montaria.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: lobo magro de pelagem cinzenta com manchas de cinza vulcânica, olhos âmbar, focinho fumegante. Escala pequeno, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: matilha, cerca a presa, flanqueia, foge com pouca vida. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_001).
```

### MOB_002 — Mula-sem-Cabeça (nível 16, incomum)
Região: Vale Dourado · Elementos: Fogo, Trevas · Fraco a: Água, Luz · Imune a: Fogo. Ativo apenas das 22h às 4h. Domesticação: Domável com ritual. Montaria: ground.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: mula negra sem cabeça, pescoço em chamas, ferraduras em brasa, crina de fogo. Escala médio, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: galopa em linha reta, escoicea, deixa rastro de fogo, só aparece à noite. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_002).
```

### MOB_003 — Curupira (nível 28, raro)
Região: Pântano das Vozes Esquecidas · Elementos: Natureza · Fraco a: — · Imune a: Natureza. Domesticação: Aliado via Ysmara.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: criatura pequena de cabelo vermelho flamejante e pés virados para trás, vestes de folhas. Escala médio, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: confunde o jogador, rastros falsos, ataca com natureza; só ajuda via Ysmara. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_003).
```

### MOB_004 — Lagarto-de-Pedra (nível 19, incomum)
Região: Savana de Ysmara · Elementos: Terra, Arcano · Fraco a: Água, Gelo · Imune a: —. Domesticação: Domável Arq. 5+; carga +120kg. Montaria: cargo.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: lagarto grande de couraça rochosa com cristais arcanos nas costas. Escala médio, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: lento, defende-se com casco, esmaga com cauda; pesado como carga. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_004).
```

### MOB_005 — Kitsune Sombria (nível 36, elite)
Região: Pântano das Vozes Esquecidas · Elementos: Fogo, Trevas · Fraco a: Luz, Água · Imune a: —. Domesticação: Contrato (familiar); não é montaria.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: raposa de nove caudas negras com chamas roxas, olhos dourados, aura sombria. Escala grande, quadros de 128x128, fundo transparente, contorno escuro, sem texto.
Comportamento: ilusões, bolas de fogo sombrio, teletransporta-se; honra o juramento em QUEST_019. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_005).
```

### MOB_006 — Quetzalcoatl Jovem (nível 44, raro)
Região: Savana de Ysmara · Elementos: Ar, Eletricidade, Luz · Fraco a: Gelo, Terra · Imune a: Ar. Domesticação: Domínio 30+. Montaria: flying.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: serpente emplumada jovem de penas turquesa e dourado, relâmpagos nas asas. Escala grande, quadros de 128x128, fundo transparente, contorno escuro, sem texto.
Comportamento: voa em círculos, mergulha, descarrega raios, voa como montaria. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_006).
```

### MOB_007 — Smilodon-de-Ferro (nível 24, incomum)
Região: Ferroprofundo · Elementos: Gelo · Fraco a: Fogo, Eletricidade · Imune a: —. Domesticação: Domável (furtividade). Montaria: combat.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: tigre-dentes-de-sabre com placas de ferro e pelo de gelo, presas metálicas. Escala médio, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: saltos rápidos, ataque em investida, gelo nas patas. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_007).
```

### MOB_008 — Chacal de Anúbis (nível 27, incomum)
Região: Deserto de Malakor · Elementos: Terra, Trevas, Espírito · Fraco a: Luz, Água, Natureza · Imune a: —. Domesticação: Domável (oferenda). Montaria: desert.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: chacal de pelagem escura com máscara dourada de Anúbis, olhos azuis fantasmas. Escala médio, quadros de 64x64, fundo transparente, contorno escuro, sem texto.
Comportamento: caça em bando, areia e trevas, invoca espíritos menores. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_008).
```

### MOB_009 — Oni da Encosta (nível 38, elite)
Região: Encosta das Cinzas · Elementos: Terra, Fogo · Fraco a: Água, Natureza · Imune a: —. Domesticação: Invocação demoníaca.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: oni vermelho grande de rocha vulcânica, chifres, clava de obsidiana em brasa. Escala grande, quadros de 128x128, fundo transparente, contorno escuro, sem texto.
Comportamento: lento, golpes pesados em área, imune a fogo parcial, enfurece com pouca vida. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_009).
```

### MOB_010 — Boitatá (nível 42, raro_alfa)
Região: Pântano das Vozes Esquecidas · Elementos: Fogo, Espírito · Fraco a: Água, Terra, Luz · Imune a: Fogo

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: serpente-de-fogo gigante azul-esverdeada de fogo-fátuo, corpo luminoso, olhos brancos. Escala grande, quadros de 128x128, fundo transparente, contorno escuro, sem texto.
Comportamento: rastro de fogo espectral, ataca em arco, espírito do pântano. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (MOB_010).
```

### BOSS_001 — Leviatã de Ferroprofundo (nível 75, chefe_mundial)
Região: Ferroprofundo · Elementos: Fogo · Fraco a: Eletricidade · Imune a: —

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: leviatã colossal de lava e ferro em lagos subterrâneos, escamas incandescentes. Escala colossal, quadros de 256x256, fundo transparente, contorno escuro, sem texto.
Comportamento: emerge de lagos de lava, ondas de fogo, fraco a eletricidade, ataques em fases. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (BOSS_001).
```

### BOSS_002 — Kraken Jovem (nível 52, elite_chefe)
Região: Coração de Nyxalia · Elementos: Água · Fraco a: Eletricidade, Gelo, Natureza · Imune a: —

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: kraken jovem de tentáculos azul-violeta com ventosas luminescentes. Escala grande, quadros de 128x128, fundo transparente, contorno escuro, sem texto.
Comportamento: tentáculos em arcos, jatos de água, fraco a eletricidade, gelo e natureza. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (BOSS_002).
```

### BOSS_003 — Colosso de Ysmara (nível 80, chefe_mundial)
Região: Savana de Ysmara · Elementos: Terra, Natureza · Fraco a: Fogo, Gelo · Imune a: —

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: colosso de pedra coberto de musgo e raízes, tamanho de colina, olhos de seiva. Escala colossal, quadros de 256x256, fundo transparente, contorno escuro, sem texto.
Comportamento: golpes lentos, terremotos, raízes, fraco a fogo e gelo. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (BOSS_003).
```

### BOSS_004 — Espectro da Aurora (nível 85, chefe_mundial)
Região: Aurora Partida · Elementos: Ar, Trevas, Espírito · Fraco a: Fogo, Gelo, Luz · Imune a: —

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: espectro etéreo de aurora, véus de luz azul e roxa, feição sem rosto, asas fantasmas. Escala colossal, quadros de 256x256, fundo transparente, contorno escuro, sem texto.
Comportamento: voa, ataques de luz e trevas, rápido para um chefe, fases. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (BOSS_004).
```

### BOSS_005 — Vhaelor, o Rei Partido (nível 98, chefe_final)
Região: Coração de Nyxalia · Elementos: Terra, Fogo, Trevas · Fraco a: Água, Luz, Gelo · Imune a: —. Chefe de história: não renasce. Domesticação: Chefe final em 3 fases.

```
Arte: Sprite de monstro 2D em pixel art 16-bit, top-down 3/4, spritesheet (4 direções: parado, andar, atacar, dano, morrer). Criatura: rei partido de armadura negra rachada com brasas, coroa quebrada, lâmina de trevas. Escala colossal, quadros de 256x256, fundo transparente, contorno escuro, sem texto.
Comportamento: três fases, pilares de fogo, terra e trevas, fala antes de cada fase. Siga o molde de IA, lendo stats, fraquezas e drops de data/monsters.json (BOSS_005).
```

## Como usar

1. Gerar a arte de cada monstro com o prompt de arte e aprovar o visual.
2. Passar o prompt de comportamento à engine (`defold/` ou `godot/`).
3. Qualquer valor ou regra fora de `data/` deve ficar marcado como **provisório**. Observação do próprio banco: a tag `dimensional` de BOSS_004 e BOSS_005 é uma premissa a confirmar com a lore.
