# Mudanças

## 0.9.0
Primeira versão completa de ponta a ponta.

**Jogo:** mundo infinito com 11 biomas, Submundo do Braseiro com 4, aldeias, templos, ruínas, engenhos e fortes; animais, monstros e chefes; sobrevivência e RPG; seis itens de renascimento; quatro modos; rede local e servidor dedicado; vídeo em quatro níveis; som e música sintetizados; teclado, mouse e controle.

**Defeitos corrigidos durante os testes**
- Itens podiam ser duplicados com um pedido de inventário inválido.
- Atravessar o portal podia derrubar o servidor.
- O portal não apagava ao quebrar certos blocos da moldura.
- A proteção contra trapaça de movimento se recarregava a cada recusa.
- O pulo não alcançava um bloco inteiro.
- O endereço ":" era aceito na tela de rede.
- Criar um item não tocava som.
- `/dimensao` devolvia o jogador ao ponto de partida; o efeito do portal continuava após a chegada.
- Quem estava na rede via "Reconectando" quando o anfitrião encerrava; agora recebe o motivo.
- Desligar o computador com o jogo aberto não salvava o mundo.
- A mesma chave de identidade era enviada a todos os anfitriões; agora cada entrada é assinada e o segredo não é enviado.
- Um servidor encerrado à força podia não reabrir logo em seguida no Windows; um jogador novo só era gravado depois de um minuto.
- O mundo aparecia com bordas cortadas enquanto carregava; agora surge da neblina.
- Raios de sol lavavam a imagem; totem estourava de brilho na mão.
