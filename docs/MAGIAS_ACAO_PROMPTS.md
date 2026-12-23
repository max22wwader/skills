# Prompts de ação de magia — criar, carregar e lançar

Complementa `docs/MAGIAS_PROMPTS.md`. Fontes: `data/spells.json` (custo, recarga, base_power, graus de domínio) e `data/elements.json` (elementos, reações, janela de reação).
Valores de custo, recarga, dano e redução por grau vêm sempre de `data/`. Tudo o que não está lá (tempo de carga, cancelamento, limites) está marcado como **provisório**.

## 1. Fluxo da ação

```
OCIOSO -> CRIANDO -> CARREGANDO -> LANÇANDO -> RECARGA -> OCIOSO
              \          \
               +----------+--> CANCELADO (custo parcial ou nenhum)
```

| Fase | O que o jogador faz | O que acontece |
|---|---|---|
| **Criando** | Toca/pressiona o botão da magia | Valida mana/HP, safe zone e recarga; reserva o custo; abre o círculo de conjuração e a animação de início do conjurador |
| **Carregando** | Mantém pressionado | Energia acumula (efeito cresce); mira aparece; pode mover devagar; soltar lança, arrastar mira, cancelar com botão ou esquiva |
| **Lançando** | Solta o botão | Animação de disparo, projétil/área sai, custo é consumido, VFX de impacto |
| **Recarga** | — | Ícone da magia escurece e enche até liberar; tempo = cooldown * (1 - cooldown_reduction do grau) |

Inspiração de controle (estilo Soul Knight, só a ideia): botão grande de magia no canto, mira automática no inimigo mais próximo e, se segurar, mira manual.

## 2. Regras (spec)

- **Bloqueios**: em safe zone (acampamento, interiores) não se cria magia ofensiva (cura e utilidade podem ser permitidas); sem mana ou HP suficiente (Sangue) não inicia; em recarga não inicia; efeitos de Silêncio (SPELL_009) bloqueiam a criação.
- **Custo**: custo final = `cost * (1 - mana_cost_reduction do grau)`; Sangue custa % do HP (`hp_percent`). Reservar na criação e consumir só ao lançar; se cancelar, devolver (provisório: devolve 100%).
- **Carga (provisório)**: magias instantâneas (tap) lançam no mínimo; segurar acima de ~0,4 s entra em carga. Nível de carga 0 a 3 (barra no círculo). Cada nível aumenta alcance/tamanho em ~+15% e consome mana extra em ~+10% (a confirmar). Dano continua `(magic + base_power) * damage_multiplier * elemento`.
- **Interrupção**: levar dano grande (acima de um limite, provisório), ser empurrado ou atordoado cancela a carga e dispara uma versão fraca ou nada.
- **Mira**: automática no alvo mais próximo; ao segurar, mostra linha ou área prevista (linha para Maré Cortante, círculo para Vórtice, cone para Corte de Vácuo).
- **Reações**: a janela `reaction_window_seconds` de `elements.json` conta a partir do impacto.
- **Acessibilidade**: modo "toque = lançar" sem carga e vibração leve em cada fase.

## 3. Prompts de arte por fase (molde)

```
Criando — Efeito de magia 2D em pixel art 16-bit, top-down, spritesheet de 6 quadros, fundo transparente: círculo de conjuração aos pés do conjurador, runas do elemento {elemento}, partículas subindo, brilho na mão. Cores: {paleta}.

Carregando — Loop de 8 quadros, fundo transparente: energia do elemento {elemento} se concentrando na mão/arma, orbe que cresce por 3 níveis (pequeno, médio, grande), faíscas orbitando, anel de progresso no círculo. Cores: {paleta}.

Lançando — 6 quadros de disparo + 6 de impacto, fundo transparente: liberação do orbe, rastro e explosão do elemento {elemento}, dissipação final. Cores: {paleta}.
```

### Pose do conjurador (spritesheet do personagem)

```
Animações de Kael em pixel art 16-bit, top-down 3/4, 4 direções: conjurar (mão estendida, 4 quadros), carregar (postura firme, braço atrás, loop de 6 quadros), lançar (braço à frente, 4 quadros), cancelar (recuo, 3 quadros). Capa esfarrapada balançando, cajado ou arma na outra mão.
```

## 4. Tabela de paleta e sensação por elemento

| Elemento | Paleta | Criando | Carregando | Lançando |
|---|---|---|---|---|
| Fogo | laranja, vermelho, amarelo | círculo de brasas | orbe incandescente que cresce | rajada e explosão de chamas |
| Água | azul, turquesa, branco | ondas no chão | bolha que gira | jato em linha com respingos |
| Gelo | azul-claro, branco | cristais ao redor | floco que se forma | estilhaço de gelo |
| Eletricidade | amarelo, azul | faíscas nos dedos | esfera crepitante | raio ramificado |
| Terra | preto, roxo, cinza | rachaduras no chão | rocha que se junta | muralha ou projétil rochoso |
| Ar | branco, azul-pálido | redemoinho de folhas | espiral de vento | corte em meia-lua |
| Natureza | verde, marrom | raízes brotando | semente que cresce | raízes ou espinhos |
| Luz | dourado, branco | símbolo solar | esfera luminosa | pulso circular de cura |
| Trevas | roxo, preto, magenta | sombra que sobe | vazio que puxa | vórtice que arrasta |
| Espírito | azul-esverdeado | círculo espectral | silhueta que se forma | invocação emergindo |
| Arcano | roxo, dourado | runas flutuantes | fenda que abre | teletransporte/alcance |
| Sangue | vermelho, preto | runa carmesim | filetes subindo em espiral | aura pulsante |

## 5. Exemplos por magia (3 fases)

**SPELL_001 Lança Solar** — criando: círculo de brasas; carregando: lança de fogo que cresce na mão, mira em linha; lançando: projétil com rastro e explosão, queimadura 5s.
**SPELL_004 Relâmpago em Cadeia** — criando: faíscas nos dedos; carregando: esfera elétrica, mostra até 3 alvos; lançando: raio salta entre alvos.
**SPELL_005 Muralha de Obsidiana** — criando: rachaduras no chão; carregando: rochas sobem, mostra o tamanho da muralha; lançando: muralha ergue com poeira.
**SPELL_008 Pulso de Aurora** — criando: símbolo solar no chão; carregando: orbe dourado cresce, círculo de cura; lançando: onda dourada que cura e purifica.
**SPELL_011 Fenda Dimensional** — criando: runas flutuantes; carregando: fenda que se abre, destino visível; lançando: teletransporte com estalo.
**SPELL_012 Pacto Carmesim** — criando: runa carmesim; carregando: sangue sobe em espiral, barra de HP piscando; lançando: aura de +40% por 10s.

## 6. Prompt de implementação

```
Implemente o sistema de ação de magia com a máquina de estados OCIOSO -> CRIANDO -> CARREGANDO -> LANÇANDO -> RECARGA (e CANCELADO).
Entrada: botão da magia (toque/mouse/controle): toque rápido = lançar no nível 0; segurar = carregar; soltar = lançar; botão de cancelar ou esquiva = cancelar. Mira automática no alvo mais próximo; ao segurar, mira manual.
Validações antes de CRIANDO: safe zone (bloqueia magia ofensiva), mana ou HP suficiente (Sangue: hp_percent), recarga, Silêncio.
Dados: custo, recarga, base_power, escola e efeitos de data/spells.json; redução de custo, de recarga e multiplicador de dano do grau do jogador; multiplicadores de elemento e reações de data/elements.json. Nada de números fixos no código; tempos de carga e limites provisórios em configuração separada.
Em CRIANDO e CARREGANDO, toque os VFX de cada fase; em LANÇANDO, dispare o efeito da magia (projétil, linha, área, barreira, invocação, teletransporte, buff) e consuma o custo. Ao cancelar, devolva o custo reservado.
Ao fim da recarga, avise a interface (ícone cheio). Emita eventos para testes: spell_started, spell_charged(nível), spell_cast, spell_cancelled, spell_cooldown_end.
```

## 7. Prompt de interface

```
Crie a interface de magia: botão circular grande no canto inferior direito com ícone da magia ativa; anel de progresso de carga (3 níveis) ao redor; ícone escurecendo durante a recarga com contagem; barra de mana e, para Sangue, barra de HP piscando. Mini-botões para alternar entre as magias equipadas. Mensagens curtas e claras: "Sem mana", "Em recarga", "Silenciado", "Local seguro".
```

## Como usar

1. Gerar a arte de cada fase (criando, carregando, lançando) com os moldes da seção 3 e a paleta da seção 4.
2. Passar os prompts de implementação e de interface à engine (`defold/` ou `godot/`).
3. Confirmar os valores provisórios (tempo de carga, bônus por nível, devolução de custo, limite de interrupção) com a lore e o balanceamento.
