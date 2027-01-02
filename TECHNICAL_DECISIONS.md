# Decisões técnicas
| Decisão | Motivo | Descartado |
|---|---|---|
| Electron | Chromium incluído: funciona em Windows limpo e offline, com áudio, IndexedDB e controle previsíveis | Tauri e Neutralino (dependem do WebView2 do sistema); reescrita nativa (descaracteriza o jogo) |
| Jogo intacto + camada injetada na montagem | Uma só fonte do jogo; atualizações em `web2d/` entram sozinhas | Cópia adaptada do HTML |
| Protocolo interno `jogo://` | Origem estável para saves, sem servidor local, com CSP | `file://`, servidor HTTP |
| Conteúdo reaproveitado entre janelas | Trocar para sem bordas não perde a partida | Reiniciar o app |
| NSIS + zip | Instala sem administrador, com atalhos e desinstalador; zip abre sem extrair a cada uso | Portátil autoextraível (início lento) |

Dependências (só de desenvolvimento): electron, electron-builder, playwright-core.

## Vortex
| Decisão | Motivo | Descartado |
|---|---|---|
| Java 21 + LWJGL 3 | pedido do dono do projeto; acesso direto a OpenGL e OpenAL | motores prontos |
| Servidor autoritativo também sozinho | um só caminho de regras; rede e testes usam o mesmo código | regras duplicadas no cliente |
| Texturas, modelos e sons por código | origem comprovada e pacote pequeno | bancos de recursos |
| `jpackage` com Java embutido | abre sem instalar nada | exigir Java do jogador |
| Mapas de material calculados das texturas | sem arquivos novos; toda textura ganha relevo | pintar mapas à mão, pacotes de shader |
| Canoa como veículo | cabe no mundo do jogo e na água existente | carro ou armas de fogo |
| Chunk aloca faixas sob demanda | dobrar a altura sem dobrar a memória | vetor fixo de 256 de altura |
| Física visual só no cliente | não pesa na rede nem muda regras | corpos rígidos no servidor |
| Mundo antigo sobe 14 blocos | o mar novo fica em 64 e as terras baixas continuam casando | recriar mundos, manter dois níveis de mar |
| Navegador: mesmo Java compilado por TeaVM | uma só regra de mundo, provada igual por teste | reescrever em JavaScript, WebAssembly |
| Navegador roda o servidor inteiro em segundo plano | mesmas regras, sem segunda versão do jogo para manter | regras simplificadas na página |
| Grades novas de construções entram no fim da lista | as antigas não mudam de lugar em mundos já criados | sortear tudo de novo |
| Mundo, seres e personagens gravados juntos, tudo ou nada (`Vault.together`) | uma queda não perde nem dobra itens | cada arquivo na hora em que muda |
| Um arquivo por chunk alterado | troca atômica simples; poucos chunks são alterados | arquivo de região |
| Descarte por ligação entre faces de seção, na página | não muda um pixel e custa pouco | consulta de oclusão da placa (atrasa um quadro) |
| Aparência por peças prontas em código curto | cabe no pacote de rede, valida no servidor | imagem enviada pelo jogador |
| Prêmio de conquista deduzido, não gravado | impossível receber em dobro | lista de prêmios entregues |
| OpenGL isolado em `engine` | permite outro sistema de vídeo no futuro | chamadas espalhadas |
| Regras de geração gravadas em cada mundo (`geracao` em `mundo.dat`, `Generator.RULES`) | mudança no terreno exige regra nova; mundos existentes continuam encaixando no que já foi explorado | uma regra só para todos |
| Posição enviada aos shaders reduzida a cada 102400 blocos; coeficientes de ruído com até duas casas (a emenda que resta fica a 51200 blocos do centro) | nuvens, ondas e poças sem salto no mundo jogável | reduzir a cada 1024 (o céu trocava em x = 0) |
| Cascalho, samambaia, capim-dourado e folhas guardam no estado (meta 1) que foram postos por alguém (`Blocks.laid`) | fecha os ciclos de ganho sem tirar nada de quem colhe na natureza; `TapTest` confere todas as trocas e receitas | tirar o extra de todos |
| Página: seções dividem poucas páginas de memória e são desenhadas em lote (`placa.js`, `WEBGL_multi_draw`) | dez vezes menos chamadas com a mesma imagem; sem o recurso, desenha uma a uma | um buffer por seção |
- Cópia de mundo é um zip igual à pasta do programa. Só entram nomes conhecidos, cada arquivo é conferido, e abrir sempre cria um mundo novo. O personagem adotado perde a chave do computador de origem, senão o servidor barraria o próprio dono; os demais mantêm a sua.
