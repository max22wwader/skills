# Ficha para a Microsoft Store

Textos prontos para copiar no Partner Center. Imagens: `captura-1.png` a `captura-6.png` (1920x1080, tiradas do jogo).

| Campo | Resposta |
|---|---|
| Nome | A decidir (ver "Pendências") |
| Tipo e categoria | Jogo; gêneros: Ação e aventura, RPG |
| Preço | Gratuito |
| Idioma | Português (Brasil) |
| Sistema | Windows 10 versão 1809 ou mais novo, 64 bits |
| Coleta dados pessoais? | Não |
| Política de privacidade | https://github.com/max22wwader/skills/blob/main/desktop/loja/PRIVACIDADE.md |
| Controles | Teclado, mouse e controle |
| Compras no jogo, anúncios, internet | Não |

**Descrição curta:** Explore masmorras em pixel art, enfrente chefes e domine seis classes.

**Descrição:**

A Trama está em cinzas. Escolha um entre seis heróis e desça às masmorras, onde cada sala é uma luta.

Enfrente criaturas em selvas, montanhas geladas, desertos, encostas de cinzas e masmorras abissais. Encontre armas, combine magias e volte à vila para conversar, comprar e se preparar para a próxima descida.

Jogue sem internet, sem anúncios e sem compras.

**Recursos:**
- Seis classes, cada uma com armas e poderes próprios
- Masmorras com salas diferentes a cada partida
- Chefes e criaturas de vários reinos
- Vila com personagens, lojas e missões
- Teclado, mouse ou controle
- Funciona sem internet

**Justificativa da permissão `runFullTrust`** (o Partner Center pergunta; em inglês para o revisor):
The game is a Win32 desktop application built with Electron. runFullTrust is required to run a packaged Win32 executable. The game does not access the network, does not run elevated and only writes its own save files.

**Observação para o revisor:** No account or internet connection is needed. Press Enter or click JOGAR to start; WASD to move, J to attack, Esc to pause.

**Classificação etária:** o questionário deve ser respondido pelo dono da conta. Fatos do jogo: combate de fantasia contra monstros, sem pessoas reais; aparecem uma taverna e a palavra "sangue"; sem apostas com dinheiro, sexo, drogas, conversa entre jogadores ou compras.

## Pendências

1. **Nome.** "Soul Knight" já é um jogo conhecido de outro estúdio, do mesmo gênero, o que pode gerar recusa ou reclamação. A tela inicial do jogo já diz "Aetherion: As Cinzas da Trama"; publicar com esse nome evita as duas coisas.
2. **Direitos.** Quem publica declara ter direito sobre toda a arte e o conteúdo.
3. **Dados da conta.** Depois de reservar o nome, o Partner Center mostra em *Identidade do produto*: `Package/Identity/Name`, `Package/Identity/Publisher` e `PublisherDisplayName`. Eles não são secretos e substituem os valores provisórios de `build.appx` em `desktop/package.json`. Sem isso o pacote é recusado.
4. Imagens de capa com o nome: criar depois da decisão do item 1.
