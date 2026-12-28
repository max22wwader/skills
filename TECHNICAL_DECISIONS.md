# Decisões técnicas
| Decisão | Motivo | Descartado |
|---|---|---|
| Electron | Chromium incluído: funciona em Windows limpo e offline, com áudio, IndexedDB e controle previsíveis | Tauri e Neutralino (dependem do WebView2 do sistema); reescrita nativa (descaracteriza o jogo) |
| Jogo intacto + camada injetada na montagem | Uma só fonte do jogo; atualizações em `web2d/` entram sozinhas | Cópia adaptada do HTML |
| Protocolo interno `jogo://` | Origem estável para saves, sem servidor local, com CSP | `file://`, servidor HTTP |
| Conteúdo reaproveitado entre janelas | Trocar para sem bordas não perde a partida | Reiniciar o app |
| NSIS + zip | Instala sem administrador, com atalhos e desinstalador; zip abre sem extrair a cada uso | Portátil autoextraível (início lento) |

Dependências (só de desenvolvimento): electron, electron-builder, playwright-core.

## Sandbox (`sandbox/`)
| Decisão | Motivo | Descartado |
|---|---|---|
| Projeto separado | Regras opostas às do Aethelgard (sem monstros) | Misturar em `godot/` |
| Tempo como um único inteiro | Clima, preço e NPCs derivam dele; pular horas é igual a esperar | Contadores por sistema |
| NPC simulado por intervalo, sem nó | Custo quase zero fora da câmera e resultado idêntico | Nós ativos o tempo todo |
| Payload do save como texto | O hash cobre os bytes exatos | Hash do dicionário reserializado |
