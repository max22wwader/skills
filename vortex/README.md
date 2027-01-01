# VORTEX

Sobrevivência, exploração, construção e RPG em um Brasil de blocos. Java 21, OpenGL, feito do zero: código, texturas, modelos, sons e músicas são deste projeto.

## Jogar

**Windows:** baixe o artefato `vortex-windows` da última execução do fluxo *Vortex* na aba Actions do GitHub.
- `Vortex-0.25.50.exe` instala por usuário, com atalhos e desinstalador.
- `Vortex-portatil.zip`: extraia e abra `Vortex.exe`.

O Java vai embutido; não é preciso instalar mais nada. O instalador não tem assinatura digital, então o SmartScreen pode avisar.

**Requisitos:** placa de vídeo com OpenGL 3.3, 4 GB de memória. Em computador fraco use Opções > Vídeo > **Baixo**.

Na primeira vez o jogo já traz o **Mundo de Exemplo**: uma aldeia, um terreiro com todas as estações, as luzes, um baú de equipamento e a moldura de um Redemoinho (use a Chama do baú no centro para abrir o portal).

## Testar no navegador
`gradlew :web:html` cria `build/html/vortex.html`: um arquivo só, que abre com dois cliques, sem internet, no computador ou no celular (WebGL 2). É o jogo para uma pessoa, com criaturas, criação de itens, comércio, missões e o Submundo; fica de fora a rede. A mesma semente dá o mesmo mundo do programa. Os mundos ficam gravados no navegador: em Seus mundos, "Guardar cópia" entrega um arquivo que "Abrir cópia" traz de volta, ali, em outro aparelho ou no programa de computador.

## O que há no mundo
- 11 biomas inspirados no Brasil e 4 no Submundo do Braseiro.
- 17 animais, 11 monstros, 3 chefes e 6 tipos de morador.
- 208 receitas com grade 3x3 e livro de descobertas, durabilidade, reforço de equipamento, comidas e remédios.
- Nove frutas em 3D que amadurecem no galho, caem com física e voltam a nascer; mudas, ovos e lã.
- Fome, sede, temperatura, fôlego, níveis, 6 habilidades, missões, 53 conquistas, editor de personagem com galeria, encomendas dos moradores, comércio e eventos noturnos.
- Seis itens que evitam a morte, entre eles o **Totem do Bebê de Batata**.
- Lanterna, lamparina e tocha iluminam da sua mão, também na mão esquerda e nas mãos dos outros jogadores.
- Modos Sobrevivência, Criativo, Aventura e Espectador; cooperação e disputa em rede local.

## Pastas
Windows: `%APPDATA%\Vortex` · Linux: `~/.local/share/vortex` · macOS: `~/Library/Application Support/Vortex`

| Item | Uso |
|---|---|
| `mundos/` | um mundo por pasta |
| `copias/` | cópias feitas em Seus mundos, "Guardar cópia"; para abrir, "Abrir cópia" ou arraste o arquivo para a janela |
| `lixeira/` | mundos apagados pelo jogo |
| `fotos/` | capturas (F2) |
| `opcoes.properties` | vídeo, áudio e controles |
| `erro.txt` | relatório, se o jogo parar |

## Documentos
[Controles](docs/CONTROLES.md) · [Rede local e servidor](docs/LAN.md) · [Compilar](docs/COMPILAR.md) · [Configuração](docs/CONFIGURACAO.md) · [Limitações](docs/LIMITACOES.md) · [Plano Xbox](docs/XBOX.md) · [Arquitetura](ARCHITECTURE.md) · [Testes](TEST_REPORT.md) · [Recursos e licenças](ASSETS_AND_LICENSES.md) · [Mudanças](CHANGELOG.md)
