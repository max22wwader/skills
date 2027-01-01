# Jogar em rede local

## Criar
1. Abra ou crie um mundo.
2. Aperte **Esc** e escolha **Abrir para a LAN**. O jogo mostra o endereço, por exemplo `192.168.0.10:27420`.
3. Na primeira vez o Windows pergunta sobre o firewall: permita em **redes privadas**.

## Entrar
1. No outro computador: **Jogar em rede (LAN)**. Mundos abertos aparecem sozinhos na lista.
2. Se não aparecer, digite o endereço mostrado no anfitrião. A porta é opcional quando é a 27420.

Os dois precisam da mesma versão do jogo e estar na mesma rede. Cada jogador usa um nome diferente.

## Se não conectar
| Sintoma | Verifique |
|---|---|
| Não aparece na lista | redes Wi-Fi de visitantes costumam isolar os aparelhos; tente pelo endereço |
| Tempo esgotado | firewall do anfitrião: libere TCP 27420 (jogo) e UDP 27421 (busca) |
| "Nome em uso" ou recusado | troque o nome, ou use o computador em que esse nome entrou pela primeira vez |
| Versões diferentes | atualize os dois |

Se a conexão cair, o jogo tenta voltar 6 vezes. O personagem fica guardado no mundo do anfitrião.

## Permissões
Quem abre o mundo é operador. Comandos: `/op nome`, `/expulsar nome`, `/banir nome` (vale também para quem já saiu), `/perdoar nome`, `/banidos`, `/modo`, `/tp`, `/dar`, `/hora`, `/clima`, `/evento`, `/invocar`, `/dimensao`, `/xp`, `/dificuldade`, `/salvar`. `/ajuda` mostra como escrever cada um. Ninguém consegue expulsar, banir ou rebaixar quem abriu o mundo. Todos podem usar `/ajuda`, `/sussurro nome texto`, `/r texto` (responde), `/lista`, `/semente` e `/localizar`.

## Servidor dedicado
`VortexServidor.exe [pasta-do-mundo] [porta]` roda sem janela do jogo. No console: `lista`, `salvar`, `parar`. As regras ficam em `regras.properties` na pasta do mundo; escreva seu nome em `operadores` antes de iniciar.

**Use somente em redes de confiança.** O tráfego não é criptografado; não exponha a porta na internet.
