# Plano técnico para Xbox

**Situação: não existe versão para Xbox.** Nada foi compilado nem testado em um console. Java e OpenGL não são suportados no GDK, portanto não basta empacotar o programa atual.

## O que já ajuda
| Camada | Onde | No Xbox |
|---|---|---|
| Regras, mundo e rede sem janela nem OpenGL | `core` | portar a lógica; os testes definem o comportamento esperado |
| Entrada | `InputBackend` | implementar com GameInput |
| Conexão | `Connection` | implementar com Xbox Live e PlayFab Party |
| Vídeo | `engine/Gpu`, `Mesh`, `Shader`, `Target` | implementar com Direct3D 12; teste automático impede OpenGL fora desse pacote |
| Som | `Sounds`, `Voices` | XAudio2 |
| Interface por controle | `Ui.target` | já navegável sem mouse |

## Etapas
1. Inscrever a empresa no **ID@Xbox** (acordo de confidencialidade) e obter o GDK com extensões de console e um kit de desenvolvimento.
2. Escolher o motor de execução: compilar o `core` antes do tempo com GraalVM Native Image **só se** a Microsoft e a ferramenta permitirem o alvo; do contrário, portar para C++ ou C#. Decidir com um protótipo de duas semanas do `core` gerando um chunk no console.
3. Traduzir os 18 arquivos de shader de GLSL para HLSL e trocar o pacote `engine`.
4. Implementar entrada, som, salvamento (XGameSave) e suspensão/retomada.
5. Identidade Xbox, convites, privacidade e denúncia de conversa; substituir a chave local por token XSTS.
6. Metas de 60 quadros por segundo no Series S, com perfil próprio de qualidade.
7. Conferir os Xbox Requirements, classificação indicativa e certificação.

O PC com Windows é o primeiro passo natural: GameInput e o pacote MSIX podem ser testados sem kit de desenvolvimento.
