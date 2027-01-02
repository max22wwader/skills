# Relatório de testes

Gerado por `./gradlew test relatorio`. Um **cenário** é uma execução independente: outro valor, outra situação ou outra repetição.

## Como foi testado
| Bateria | O que faz |
|---|---|
| `WorldTest`, `PlayTest`, `LifeTest` | regras do jogo com servidor real e jogadores automáticos ligados por conexão em memória |
| `HuntTest` | ações ao acaso com verificação do que nunca pode mudar: soma dos itens, economia, cópias do mundo |
| `SoakTest` | quatro jogadores agindo ao acaso por cinco minutos de jogo, três vezes |
| `NetTest` | vários jogadores por TCP real, com quedas, dados inválidos e disputas |
| `DedicatedTest` | servidor dedicado em processo separado, inclusive encerrado à força |
| `InputTest` | teclado, mouse, controle simulado, opções e medição de cada som |
| `RandomTest`, `ParityTest` | mundo do JavaScript comparado ao do Java, chunk por chunk |
| `HostTest`, `PacketsTest` | servidor e página da versão HTML jogando juntos, sem navegador |
| `teste.js` (à parte, não entra na contagem) | a página pronta jogada no Chromium: criar, criaturas, fábrica, mapa, explorar, mundo antigo, toque, controle simulado, nitidez automática, música e som de ambiente e página restrita |
| `ControlTest`, `VideoTest` | jogo em janela real, com imagem lida de volta |

**Ambiente:** Ubuntu 24.04 em nuvem, 4 núcleos, sem placa de vídeo (Mesa llvmpipe, OpenGL 4.5), saída de som nula, Java 21. O que esse ambiente não permite verificar está em [Limitações](docs/LIMITACOES.md).

## Resultados
<!-- resultados -->
| Nº | Sistema | Cenários | Aprovados | Falhas | Pulados |
|---|---|---|---|---|---|
| 1 | Criação de mundo | 10 | 10 | 0 | 0 |
| 2 | Geração de chunks | 60 | 60 | 0 | 0 |
| 3 | Salvamento | 12 | 12 | 0 | 0 |
| 4 | Carregamento | 12 | 12 | 0 | 0 |
| 5 | Quebra de blocos | 18 | 18 | 0 | 0 |
| 6 | Colocação de blocos | 31 | 31 | 0 | 0 |
| 7 | Coleta de itens | 77 | 77 | 0 | 0 |
| 8 | Criação de ferramentas | 223 | 223 | 0 | 0 |
| 9 | Uso do machado | 18 | 18 | 0 | 0 |
| 10 | Uso do escudo | 18 | 18 | 0 | 0 |
| 11 | Tocha | 12 | 12 | 0 | 0 |
| 12 | Lanterna | 12 | 12 | 0 | 0 |
| 13 | Lamparina | 12 | 12 | 0 | 0 |
| 14 | Iluminação na mão | 21 | 21 | 0 | 0 |
| 15 | Ativação do Totem do Bebê de Batata e dos itens de renascimento | 21 | 21 | 0 | 0 |
| 16 | Morte do jogador | 16 | 16 | 0 | 0 |
| 17 | Renascimento | 17 | 17 | 0 | 0 |
| 18 | Saque dos monstros | 38 | 38 | 0 | 0 |
| 19 | Dano recebido | 18 | 18 | 0 | 0 |
| 20 | Dano causado | 21 | 21 | 0 | 0 |
| 21 | Fome | 14 | 14 | 0 | 0 |
| 22 | Experiência | 11 | 11 | 0 | 0 |
| 23 | Surgimento de animais | 28 | 28 | 0 | 0 |
| 24 | IA dos animais | 65 | 65 | 0 | 0 |
| 25 | IA dos monstros | 29 | 29 | 0 | 0 |
| 26 | Entrada na dimensão | 11 | 11 | 0 | 0 |
| 27 | Retorno da dimensão | 19 | 19 | 0 | 0 |
| 28 | Multiplayer em rede local | 68 | 68 | 0 | 0 |
| 29 | Sincronização de blocos | 18 | 18 | 0 | 0 |
| 30 | Sincronização de inventário | 62 | 62 | 0 | 0 |
| 31 | Reconexão | 35 | 35 | 0 | 0 |
| 32 | Conflitos entre jogadores | 53 | 53 | 0 | 0 |
| 33 | Teclado e mouse | 64 | 64 | 0 | 0 |
| 34 | Controle | 53 | 53 | 0 | 0 |
| 35 | Qualidade gráfica | 65 | 65 | 0 | 0 |
| 36 | Computadores fracos | 21 | 21 | 0 | 0 |
| 37 | Mundo grande | 10 | 10 | 0 | 0 |
| 38 | Fechamento inesperado | 14 | 14 | 0 | 0 |
| 39 | Salvamento corrompido | 11 | 11 | 0 | 0 |
| 40 | Servidor dedicado | 20 | 20 | 0 | 0 |
| 41 | Canoa e física de veículo | 23 | 23 | 0 | 0 |
| 42 | Materiais, luz indireta e volumétrica | 20 | 20 | 0 | 0 |
| 43 | Coordenadas globais, chunks e bússola | 31 | 31 | 0 | 0 |
| 44 | Mundo infinito: determinismo, streaming e gravação | 31 | 31 | 0 | 0 |
| 45 | Cavernas e camadas verticais | 76 | 76 | 0 | 0 |
| 46 | Conversão de mundos antigos | 11 | 11 | 0 | 0 |
| 47 | Versão de navegador: mesmo mundo do Java | 21 | 21 | 0 | 0 |
| 48 | Mapa, minimapa e marcos | 48 | 48 | 0 | 0 |
| 49 | Organização da tela de jogo | 40 | 40 | 0 | 0 |
| 50 | Texturas que emendam entre blocos | 23 | 23 | 0 | 0 |
| 51 | Física visual | 27 | 27 | 0 | 0 |
| 53 | Versão de navegador: servidor, criaturas, criação e gravação | 114 | 114 | 0 | 0 |
| 54 | Encomendas dos moradores | 40 | 40 | 0 | 0 |
| 55 | Farol, acampamento, palafita e mina | 20 | 20 | 0 | 0 |
| 56 | Invariantes: itens, economia e cópias do mundo | 11 | 11 | 0 | 0 |
| 57 | Grade de criação, descobertas e cenas | 378 | 378 | 0 | 0 |
| 58 | Conquistas e aparência: regras | 39 | 39 | 0 | 0 |
| 59 | Frutas, regeneração e mudas | 34 | 34 | 0 | 0 |
| 60 | Galinha, ovelha e itens no chão | 24 | 24 | 0 | 0 |
| 61 | Modelos 3D de frutas, itens e seres | 435 | 435 | 0 | 0 |
| 62 | Personagem: imagem da aparência | 34 | 34 | 0 | 0 |
| 63 | Telas de personagem e conquistas | 26 | 26 | 0 | 0 |
| 64 | Saco de dormir, cochilo e fogueira | 35 | 35 | 0 | 0 |
| 65 | Desempenho do núcleo | 36 | 36 | 0 | 0 |
| 66 | O que não se vê não pesa: rocha fechada e frutas distantes | 36 | 36 | 0 | 0 |
| 67 | Água e folhas: o que boia, o que afunda e o que amortece | 29 | 29 | 0 | 0 |
| 68 | Árvore cortada tomba inteira | 41 | 41 | 0 | 0 |
| 69 | Ferramenta guardada nas costas | 15 | 15 | 0 | 0 |
| 70 | Embornal: vagas a mais | 16 | 16 | 0 | 0 |
| 71 | Marco de viagem | 21 | 21 | 0 | 0 |
| 72 | Figuras do diário | 22 | 22 | 0 | 0 |
| 73 | Itens entre vários jogadores | 24 | 24 | 0 | 0 |
| 74 | Mensagens malformadas | 30 | 30 | 0 | 0 |
| 75 | Companheiros no mapa, lugares mostrados e sussurro | 29 | 29 | 0 | 0 |
| 76 | Braseiro com quatro jogadores | 19 | 19 | 0 | 0 |
| 77 | Comércio, encomendas e criação entre jogadores | 24 | 24 | 0 | 0 |
| 78 | Ganhos do aprimoramento na forja | 17 | 17 | 0 | 0 |
| 79 | Desfazer aprimoramento na forja | 15 | 15 | 0 | 0 |
| 80 | Bênçãos no Altar de Rezas | 13 | 13 | 0 | 0 |
| 81 | Cópias de mundos entre navegador e computador | 31 | 31 | 0 | 0 |
| 82 | Comandos: mensagens, clima por nome e dificuldade gravada | 21 | 21 | 0 | 0 |
| 83 | Disco que recusa gravar ou ler por um tempo | 12 | 12 | 0 | 0 |
| 84 | Números em português em qualquer idioma do sistema | 12 | 12 | 0 | 0 |
| 85 | Todo item pode ser obtido e serve para alguma coisa | 21 | 21 | 0 | 0 |
| 86 | O que as dicas contam sobre os bichos é verdade | 28 | 28 | 0 | 0 |
| 87 | Missão feita antes da vez não precisa ser repetida | 25 | 25 | 0 | 0 |
| 88 | Expulsar, banir e perdoar em mundo aberto na rede | 16 | 16 | 0 | 0 |
| 89 | Bicho manso: cria, espera, segue e viaja | 15 | 15 | 0 | 0 |
| 90 | Cabaça: encher em água rasa e derramar | 14 | 14 | 0 | 0 |
| 91 | Morador: tiro não fere, sara em paz e é substituído | 16 | 16 | 0 | 0 |
| 92 | De quem é a vitória sobre bicho e chefe | 14 | 14 | 0 | 0 |
| 93 | Lava sobre água, escada sem parede, noite sobrevivida e viagem sem sede | 18 | 18 | 0 | 0 |
| 94 | Nada se gasta à toa e a lava queima na fornalha | 21 | 21 | 0 | 0 |
| 95 | Acontecimentos da noite: só anuncia o que acontece | 14 | 14 | 0 | 0 |
| 96 | Volta para casa e bicho satisfeito | 18 | 18 | 0 | 0 |
| 97 | Nome de região não cobre a seta no mapa | 21 | 21 | 0 | 0 |
| 98 | Mérito da cria e distância por extenso | 12 | 12 | 0 | 0 |
| 99 | Colheita com qualquer coisa na mão | 15 | 15 | 0 | 0 |
| 100 | Ajudantes de chefe e nascimento longe de todos | 11 | 11 | 0 | 0 |
| 101 | Abrir mundo com arquivos editados, reservados ou de outra versão | 65 | 65 | 0 | 0 |
| 102 | Sair da partida e desistir de reconectar | 32 | 32 | 0 | 0 |
| 103 | Nenhuma riqueza sem fim: trocas, receitas e blocos recolhidos | 32 | 32 | 0 | 0 |
| 104 | Construções nascem limpas: sem copa solta, altar e baús no lugar | 22 | 22 | 0 | 0 |
| 105 | Chega-se a pé a cada altar e baú das construções | 15 | 15 | 0 | 0 |
| 106 | Quem cai no poço sai: jogador, moradores e animais; chegada fora da copa das árvores | 34 | 34 | 0 | 0 |
| 107 | Bicho nenhum insiste num destino impossível nem boia para sempre no lago | 22 | 22 | 0 | 0 |
| 108 | Bicho não fica parado no espinho, passeia desviando e o manso contorna espinho, fosso e lava para seguir o dono | 38 | 38 | 0 | 0 |
| 109 | Quem atira mira onde o jogador está, não atira em parede, todo golpe empurra igual e o Guardião alcança quem sobe | 36 | 36 | 0 | 0 |
| 110 | Golpes quase ao mesmo tempo: vale o mais forte; espinho não blinda contra monstro; quem renasce tem folga | 30 | 30 | 0 | 0 |
| 111 | Flecha cravada cai quando o bloco sai; mochila cheia não arrasta item do chão | 20 | 20 | 0 | 0 |
| 112 | Curral de cerca segura bicho de qualquer tamanho, e filhote só cresce onde cabe | 24 | 24 | 0 | 0 |
| 113 | Peixe na tona e voador debaixo do teto não ficam imóveis | 20 | 20 | 0 | 0 |
| 114 | Quem persegue dá a volta em perigo e passa onde cabe | 29 | 29 | 0 | 0 |
| 115 | Criatura larga escolhe passagem onde cabe | 14 | 14 | 0 | 0 |
| 116 | Bicho manso preso alcança o dono, e chega fora da parede | 6 | 6 | 0 | 0 |

| Bateria | Casos | Aprovados | Falhas | Pulados |
|---|---|---|---|---|
| AheadTest | 25 | 25 | 0 | 0 |
| AimTest | 36 | 36 | 0 | 0 |
| ArrivalTest | 36 | 36 | 0 | 0 |
| BackTest | 15 | 15 | 0 | 0 |
| BanTest | 16 | 16 | 0 | 0 |
| BlowTest | 30 | 30 | 0 | 0 |
| BraseiroTest | 19 | 19 | 0 | 0 |
| BuoyTest | 29 | 29 | 0 | 0 |
| BurstTest | 10 | 10 | 0 | 0 |
| CampTest | 27 | 27 | 0 | 0 |
| CanoeTest | 21 | 21 | 0 | 0 |
| ChaseTest | 43 | 43 | 0 | 0 |
| CineTest | 12 | 12 | 0 | 0 |
| ClearingTest | 37 | 37 | 0 | 0 |
| CloseTest | 1 | 1 | 0 | 0 |
| ControlTest | 40 | 40 | 0 | 0 |
| CopiesTest | 23 | 23 | 0 | 0 |
| CopyScreenTest | 1 | 1 | 0 | 0 |
| CradleTest | 12 | 12 | 0 | 0 |
| CrashTest | 44 | 44 | 0 | 0 |
| CreditTest | 14 | 14 | 0 | 0 |
| CursorTest | 8 | 8 | 0 | 0 |
| DedicatedTest | 10 | 10 | 0 | 0 |
| DetailTest | 12 | 12 | 0 | 0 |
| DiaryTest | 22 | 22 | 0 | 0 |
| DiskTest | 12 | 12 | 0 | 0 |
| DriftTest | 20 | 20 | 0 | 0 |
| DropTest | 10 | 10 | 0 | 0 |
| EventTest | 14 | 14 | 0 | 0 |
| FeatsTest | 27 | 27 | 0 | 0 |
| FieldTest | 13 | 13 | 0 | 0 |
| FigureTest | 34 | 34 | 0 | 0 |
| FuzzTest | 30 | 30 | 0 | 0 |
| GainsTest | 11 | 11 | 0 | 0 |
| GoodbyeTest | 14 | 14 | 0 | 0 |
| GourdTest | 12 | 12 | 0 | 0 |
| GridTest | 385 | 385 | 0 | 0 |
| HollowTest | 12 | 12 | 0 | 0 |
| HostTest | 64 | 64 | 0 | 0 |
| HudTest | 7 | 7 | 0 | 0 |
| HuntTest | 26 | 26 | 0 | 0 |
| InfiniteWorldTest | 149 | 149 | 0 | 0 |
| InputTest | 273 | 273 | 0 | 0 |
| JoinsTest | 23 | 23 | 0 | 0 |
| KillTest | 10 | 10 | 0 | 0 |
| LairTest | 11 | 11 | 0 | 0 |
| LanguageTest | 12 | 12 | 0 | 0 |
| LeaveTest | 24 | 24 | 0 | 0 |
| LedgerTest | 24 | 24 | 0 | 0 |
| LifeTest | 275 | 275 | 0 | 0 |
| LightTest | 14 | 14 | 0 | 0 |
| LoadTest | 22 | 22 | 0 | 0 |
| LookTest | 26 | 26 | 0 | 0 |
| LooseTest | 20 | 20 | 0 | 0 |
| MapTest | 40 | 40 | 0 | 0 |
| MarkTest | 20 | 20 | 0 | 0 |
| MaterialsTest | 9 | 9 | 0 | 0 |
| MatesTest | 48 | 48 | 0 | 0 |
| MirrorTest | 64 | 64 | 0 | 0 |
| MonkeyTest | 7 | 7 | 0 | 0 |
| NeighborTest | 16 | 16 | 0 | 0 |
| NetTest | 88 | 88 | 0 | 0 |
| OpenTest | 62 | 62 | 0 | 0 |
| OrchardTest | 34 | 34 | 0 | 0 |
| OutlastTest | 18 | 18 | 0 | 0 |
| PackTest | 16 | 16 | 0 | 0 |
| PacketsTest | 68 | 68 | 0 | 0 |
| ParityTest | 11 | 11 | 0 | 0 |
| PenTest | 24 | 24 | 0 | 0 |
| PendingTest | 21 | 21 | 0 | 0 |
| PetTest | 21 | 21 | 0 | 0 |
| PhysicsTest | 25 | 25 | 0 | 0 |
| PlayTest | 350 | 350 | 0 | 0 |
| PromiseTest | 28 | 28 | 0 | 0 |
| ProtocolTest | 1 | 1 | 0 | 0 |
| RandomTest | 10 | 10 | 0 | 0 |
| ReachTest | 21 | 21 | 0 | 0 |
| RegionNameTest | 21 | 21 | 0 | 0 |
| ReopenTest | 19 | 19 | 0 | 0 |
| RoamTest | 18 | 18 | 0 | 0 |
| ScreenTest | 53 | 53 | 0 | 0 |
| SharedTest | 24 | 24 | 0 | 0 |
| SightTest | 10 | 10 | 0 | 0 |
| SlowTest | 8 | 8 | 0 | 0 |
| SmokeTest | 1 | 1 | 0 | 0 |
| SoakTest | 3 | 3 | 0 | 0 |
| SolidsTest | 431 | 431 | 0 | 0 |
| StuckTest | 22 | 22 | 0 | 0 |
| TapTest | 32 | 32 | 0 | 0 |
| ThornTest | 38 | 38 | 0 | 0 |
| TimberTest | 31 | 31 | 0 | 0 |
| TreefallTest | 9 | 9 | 0 | 0 |
| TripTest | 10 | 10 | 0 | 0 |
| VideoTest | 73 | 73 | 0 | 0 |
| WardrobeTest | 12 | 12 | 0 | 0 |
| WasteTest | 21 | 21 | 0 | 0 |
| WellTest | 34 | 34 | 0 | 0 |
| WorldTest | 88 | 88 | 0 | 0 |
| YardTest | 24 | 24 | 0 | 0 |
| **Total** | **4101** | **4101** | **0** | **0** |
<!-- fim -->

## Também conferido à mão, por capturas de tela
Menus, inventário, oficina, forja, comércio, morte e renascimento pelo Totem; aldeia de dia e de noite; Submundo; chefe; segunda e terceira pessoa; duas janelas na mesma partida; programa empacotado aberto fora do ambiente de desenvolvimento.

Os defeitos encontrados e corrigidos estão no [CHANGELOG](CHANGELOG.md).
