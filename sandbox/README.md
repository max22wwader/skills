# Sandbox (Godot 4.4+)

Base de um jogo de fazenda e construção em 2.5D, offline e sem monstros. Projeto independente do Aethelgard (`web2d/`, `desktop/`).

Abra `project.godot` no Godot e aperte F5. Mover: WASD, setas, analógico ou toque. Conversar: E, botão direito ou A.

## Pastas
| Pasta | Conteúdo |
|---|---|
| `core/` | Infraestrutura: relógio, save, entrada, estado da partida |
| `systems/` | Regras, uma pasta por sistema, sem depender de cena |
| `actors/` | Corpos na cena: jogador e NPCs |
| `ui/` | HUD e controles de toque; só escutam sinais |
| `data/` | Conteúdo em JSON: itens, NPCs, falas, conquistas |
| `scenes/` | Mapas; `main.tscn` é a demonstração |
| `assets/` | Arte e áudio |
| `tests/` | Testes automáticos |

`systems/farming`, `building`, `fishing` e `hunting` estão vazias, reservadas às próximas etapas.

## Autoloads (a ordem importa)
`SaveManager` → `GameClock` → `InputRouter` → `GameState` → `NpcSimulation` → `Dialogue`. As seções do save carregam nessa ordem: os NPCs precisam do relógio já restaurado.

## Uso
```gdscript
# HUD: basta ligar aos sinais
survival.stat_changed.connect(_on_stat_changed)     # (stat, value, max_value)
survival.level_changed.connect(_on_level_changed)   # (stat, level, previous)
survival.fainted.connect(_on_fainted)
survival.consume({SurvivalStats.Stat.HUNGER: 30.0})

# Novo sistema no save: {} em on_load significa partida nova
SaveManager.register_section(&"farming", to_save, from_save)

# Fala inédita (texto vazio se o NPC estiver dormindo)
var text: String = Dialogue.talk(&"rosa")

# NPC sempre em dia, mesmo sem corpo na cena
var open: bool = NpcSimulation.agent(&"rosa").is_shop_open()
```
Novo NPC: uma entrada em `data/npcs.json`. Novas falas: `data/dialogue_pt_br.json`, com `when` opcional.

## Garantias e limites
- **Save**: SHA-256 com salt novo a cada gravação, escrita em `.tmp` conferida antes da troca e cópia `.bak`. Detecta corrupção e edição casual. Não impede quem descompilar o jogo, porque o segredo está nele; isso vale para qualquer jogo offline.
- **Diálogo**: a fala inteira nunca se repete, nem mudando pontuação, maiúsculas ou ordem das palavras. Os fragmentos reaparecem em outras combinações. Se o repertório acabar, entra uma fala com contador, sempre inédita.
- **Histórico**: é gravado junto com a partida (a cada dia, ao fechar e ao ir para segundo plano). Se o jogo travar, falas ouvidas depois do último save podem voltar.
- **NPCs**: andam em linha reta, sem desviar de obstáculos. Vendem pelo preço base, não pelo preço do dia.

## Testes
```bash
godot --headless --path sandbox --import
godot --headless --path sandbox res://tests/test_runner.tscn
```
Aprovado: "0 falhas" e nenhum `SCRIPT ERROR` na saída.
