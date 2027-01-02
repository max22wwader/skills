# Tarefas
## Pendentes
1. Testar em PC com Windows 10 e 11, com controle físico e placa de vídeo real.
2. Assinatura digital do instalador (exige certificado).
3. Atualizar as regressões `etapa35`, `41`, `44` e `45` às regras atuais.
4. Decidir a animação da Espada de Fogo do Portador e o drop de armas de outra classe.
5. Opcional: importar o save da versão do navegador.

### Vortex
1. Testar em PC com placa de vídeo real, controle físico, caixas de som e dois computadores em rede.
2. Ouvir e ajustar os sons e as músicas.
3. Continuar o polimento até completar o tempo pedido: ajuste de dificuldade com jogadores reais, mais desempenho.
4. Antes de qualquer modo online: criptografia da conexão e contas.

## Concluídas
- Aplicativo desktop, ícone, instalador e testes automatizados.
- Vortex: jogo, testes, documentação e empacotamento da versão 0.9.0.
- Vortex 0.11.0: mundo de 256 de altura, cavernas novas, bússola, gravação GZIP e conversão de mundos antigos.
- Vortex 0.10.0: materiais, luz indireta e volumétrica, canoa, coice e apoio dos pés.

## Vortex: fila (recebida em 2026-12-29)
Os arquivos enviados servem só de referência de função; nada é executado nem copiado deles.
- [x] Versão HTML para teste no navegador (`vortex/web`)
- [x] Mapa próprio: tela de mapa, minimapa, pontos marcados com direção na bússola, visão de caverna
- [x] Editor de interface: mover, escalar e desligar cada elemento da tela; armadura, durabilidade e efeitos configuráveis
- [x] Texturas conectadas próprias: vidro, estante e arenito sem emendas
- [x] Física visual: destroços ao quebrar blocos, itens que tombam, criaturas que caem ao morrer, ondas
- [x] Navegador: criaturas, criação de itens, comércio, missões e submundo (0.13.0)
- [x] Volume dos sons nivelado, música e vida do cenário no navegador, nitidez automática, economia sem lucro infinito (0.15.0)
- [x] Encomendas, quatro construções novas, combate mais justo e mapa no navegador (0.14.0)
- [x] Shaders mais leves sem perder o visual: `luz.glsl`, `agua.frag`, `ceu.frag`, `final.frag`, `bloco.frag`, com medição e comparação de imagem
- [x] Navegador: tela inicial, painel de jogo, configurações completas, câmera e personagem 3D, recuperação da placa de vídeo (0.16.0)
- [x] Criação em grade 3x3, livro de receitas e cenas de queda e de sono (0.17.0)
- [x] Embornal com 18 vagas (0.19.0)
- [x] Marcos de viagem
- [x] Frutas, itens e bichos em 3D, regeneração, mudas, galinha e ovelha; editor de personagem; 53 conquistas (0.18.0)
- [x] Desempenho sem perda gráfica (0.18.0): resultados em `vortex/docs/DESEMPENHO.md`
- [x] Saco de dormir, cochilo, fogueira que recupera e minérios com brilho (0.18.0)
- [x] Descarte do que a rocha esconde também no programa (`Sight`, `Sections`)
- [x] Névoa por profundidade: a atual já é (atenuação por distância na cor do céu); sem mudança
- [x] Árvore cortada tomba inteira; ferramenta nas costas
- [x] Itens leves boiam e pesados afundam; folhagem e palha amortecem queda
- [x] Pás de moinho com pano: não há moinho no jogo; não se aplica
- [x] Itens entre vários jogadores, mensagens malformadas e isolamento de erros no servidor
- [x] Companheiros no mapa, mostrar lugar e sussurro
- [x] Ferramenta nas costas vista por outro jogador em rede
- [x] "Ver amigos no mapa" ao criar o mundo; Braseiro com quatro jogadores; volta pelo mesmo portal
- [x] Troca, encomenda, fornalha, forja e grade com 4 jogadores: cada ação confere com a regra (item 77)
- [x] Árvores cortadas por aldeia, acampamento, farol e palafita (só em mundos novos)
- [x] Desenho do mundo em lote e frutas finas enviadas à parte no navegador (0.22.0)
- [x] Barra de tempo dos efeitos e ganhos em números na forja (0.22.0)
- [x] Desfazer aprimoramento na forja devolvendo metade do material (0.23.0)
- [x] Bênçãos próprias no altar (0.24.0)
- [x] Busca de blocos soltos em todas as construções, 14 mundos cada, nas duas dimensões (0.22.1)
- [x] Abertura do mundo mais rápida no navegador (0.22.2)
- [x] Controles e painéis do celular sem se cobrir, em seis tamanhos de tela (0.24.1)
- [x] Pausa que abria sozinha ao renascer ou fechar a mochila depressa no navegador (0.24.1)
- [x] Aparência, baú, forja, bancada, mercado e marco no celular (0.24.2)
- [x] Telas com texto maior e contraste alto (0.24.3)
- [x] Oficinas com texto maior e aviso de conquista no celular (0.24.4)
- [x] Conversa, comandos e tela de queda no celular (0.24.5)
- [x] Metade, Soltar e agachar preso no toque (0.24.6)
- [x] Entradas ao acaso também pelo toque: `macaco.js … toque`, 14 mundos sem erro
- [x] Desempenho da 0.24.6 conferido contra a 0.17.0 e a 0.23.0, sem piora
- [x] Mundos de dez versões antigas (0.17.0 a 0.24.5) abertos na 0.24.6: blocos, bolsa e posição iguais
- [x] Cópias de mundos entre navegador e computador (0.25.0)
- [x] Firefox: funções principais, três qualidades de imagem e cópias (`firefox.js`)
- [x] Conversa sem cobrir medidores, dificuldade gravada e comandos em português (0.25.2)
- [x] Sessão longa no navegador sem vazamento de memória; regras do mundo na cópia (0.25.3)
- [x] Falhas de disco e de banco, duas abas no mesmo mundo (0.25.4)
- [x] Opções estragadas e sistema em outro idioma (0.25.5)
- [x] Todo item pode ser obtido e serve para algo; samambaia, escama e madeiras (0.25.6)
- [x] O que as dicas dizem dos bichos é verdade; porta aberta deixa passar (0.25.7)
- [x] Missão feita antes da vez conta (0.25.8)
- [x] Dono do mundo protegido; perdoar e lista de banidos (0.25.9)
- [x] Bichos mansos: cria, espera, viagem (0.25.10)
- [x] Cabaça derrama e enche em água rasa; segurar usar não repete (0.25.11)
- [x] Moradores: tiro não fere, saram e são substituídos (0.25.12)
- [x] Bicho manso atravessa o portal; altar de chefe lembra o descanso (0.25.13)
- [x] Vitória por queda, lava ou fogo conta; curral não afasta silvestres (0.25.14)
- [x] Lava endurece água, escada cai sem parede, noites e marcos corrigidos (0.25.15)
- [x] Lava na fornalha e fim do desperdício de cura, água e fruta (0.25.16)
- [x] Acontecimentos da noite só anunciam o que acontece (0.25.17)
- [x] Chefe e vigia voltam para casa, bicho satisfeito e Capim Dourado (0.25.18)
- [x] HUD do navegador sem sobreposição em 12 tamanhos de tela (0.25.19)
- [x] Mapa com a seta sempre visível e painéis do celular revistos (0.25.20)
- [x] Folhas do menu e texto das oficinas revistos no navegador (0.25.21)
- [x] Mérito da cria para quem alimentou (0.25.22)
- [x] Colher com qualquer coisa na mão (0.25.23)
- [x] Nascimento longe de todos e ajudantes de chefe livres (0.25.24)
- [x] Nome de região longe dos marcos e janela mínima (0.25.25)
- [x] Abertura de mundos com arquivos editados, nomes reservados e acentos (0.25.26)
- [x] Dono do mundo sempre entra; zona morta em 0% (0.25.27)
- [x] Sair, trocar a qualidade e cancelar a reconexão sem derrubar o jogo; macaco no computador (0.25.28)
- [x] Cancelar e reabrir um mundo; marco guardado ao fechar; partidas ao acaso no computador (0.25.29)
- [x] Motivo da saída sempre chega; mesmo personagem em dois computadores (0.25.30)
- [x] Rede local lenta e quedas no meio da entrada (0.25.31)
- [x] Dois jogos no mesmo mundo comparados com o servidor (0.25.32)
- [x] Atraso e rajadas na rede local (0.25.33)
- [x] Portais, canoas e sono a dois (0.25.34)
- [x] Fechar e reabrir no meio da partida (0.25.35)
- [x] Voltar a lugares conhecidos e canoa largada (0.25.36)
- [x] Gravação conjunta contra quedas (0.25.37)
- [x] 0.25.38: gravação automática do navegador aos poucos, sem pausa. (0.25.38)
- [x] 0.25.39: luz do terreno que chega mais barata, com resultado idêntico. (0.25.39)
- [x] 0.25.40: entrada no mundo mais rápida (terreno pedido sem esperar o envio, sons de fundo preparados no menu). (0.25.40)
- [x] 0.25.41: terreno invisível na volta do Braseiro corrigido no navegador. (0.25.41)
- [x] 0.25.42: queda de conexão percebida logo e fila de terreno sob controle em computador lento. (0.25.42)
- [x] 0.25.43: o terreno segue o ritmo de cada computador, sozinho, em rede e no navegador. (0.25.43)
- [x] 0.25.44: combustível, flechas fincadas e fôlego guardados ao sair do mundo. (0.25.44)
- [x] 0.25.45: copas, água, areia e pares de bichos continuam de onde pararam ao reabrir o mundo. (0.25.45)
- [x] 0.25.46: cortar uma árvore derruba só a copa dela. (0.25.46)
- [x] 0.25.47: nuvens, ondas e poças sem salto ao viajar ou a cada hora de jogo. (0.25.47)
- [x] 0.25.48: copa cai inteira também no corte de cima para baixo. (0.25.48)
- [x] 0.25.49: sem itens infinitos ao pôr e recolher blocos; folha colocada não cai com a árvore vizinha. (0.25.49)
- [x] 0.25.50: construções nascem limpas; altar e baús nunca perdidos (0.25.50)
- [x] 0.25.51: caminho a pé até cada altar e baú das construções (0.25.51)
- [x] 0.25.52: jogador, moradores e animais saem do poço; chegada fora da copa (0.25.52)
- [x] 0.25.53: bichos desistem de destino impossível e nadam para a margem (0.25.53)
- [x] 0.25.54: bicho manso contorna obstáculo, animais evitam espinho e encomenda aceita é a lida (0.25.54)
- [x] 0.25.55: inimigos que atiram voltam a acertar, empurrão igual a cada golpe e Guardião alcança quem sobe (0.25.55)
- [x] 0.25.56: dano fraco não blinda contra golpe forte (0.25.56)
- [x] 0.25.57: flecha cravada cai e mochila cheia não arrasta itens (0.25.57)
- [x] 0.25.58: curral de cerca segura bicho de qualquer tamanho (0.25.58)
- [x] 0.25.59: peixe e voador não ficam imóveis (0.25.59)
- [x] 0.25.60: perseguição dá a volta em obstáculos (0.25.60)
- [x] 0.25.61: criaturas largas acham passagem (0.25.61)
- [x] 0.25.62: bicho manso preso alcança o dono (0.25.62)
- [ ] Investigar: `LeaveTest` t102 (expulsar) caiu uma vez em 02/01/2027 ao entrar no mundo alheio; não repetiu em 400 entradas pela rede, 120 pelo cliente e uma bateria refeita. O teste agora diz o motivo mostrado na tela e o quadro
- [x] 0.25.63: conversa não cobre as barras (0.25.63)
- [x] 0.25.64: nomes na tela não se cobrem (0.25.64)
- [x] 0.25.65: número impossível no arquivo não prende ninguém (0.25.65)
- [x] 0.25.66: pedaço de mundo com número impossível abre (0.25.66)
- [x] 0.25.67: avisos demais esperam a vez (0.25.67)
- [ ] Fila: mais mundos ao acaso
- [x] Regiões no mapa, figuras no diário e ícones com a forma real no navegador
