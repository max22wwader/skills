# Expansão de Aetherion: As Cinzas da Trama — pacote de publicação

## Descrição (pronta para colar)
Expansão do mundo aberto e novos sistemas de sobrevivência:
- **Instâncias encadeadas:** mina → mina profunda, com retorno ao nível anterior.
- **Mão exclusiva:** ferramenta na mão guarda a arma; a arma volta ao inventário.
- **Mundo 15x:** o mapa passou de 110×72 para 440×270 tiles. A área original e a Vila de Aetherion ficam nas mesmas posições.
- **Mineração e frutas:** picareta (tecla Y) mina os nós do leste; frutas são colhidas com E.
- **Fazenda:** enxada (U) ara, sementes plantam, regador (O) rega, foice (H) colhe; o trigo tem 5 estágios.
- **Construção:** cercas (B) com madeira; curral fechado por cercas.
- **Animais:** galinha, vaca e ovelha dentro do curral; alimentação, produção de ovo/leite/lã, reprodução e crescimento.
- **Save:** IndexedDB, com migração automática do save antigo.

Observação: a história, os NPCs e os nomes das novas regiões ainda são placeholders (`PLACEHOLDER`), e os sprites novos ainda não foram feitos (ver `docs/ASSETS.md`).

## Checklist dos 17 testes
Rodar: `bash scripts/registro/etapa8_checklist.sh` (17/17 OK na última execução).

## Arquivos
- Jogo: `web2d/aetherion_soulknight.html`
- Testes: `scripts/registro/etapa2_teste.js` … `etapa8_teste.js`, `etapa4_alcance.js`, `etapa8_checklist.sh`
- Documentação: `docs/ROADMAP_VISUAL.md`, `docs/ASSETS.md`, `docs/REGISTRO.md`

## Pendências antes de publicar
- Arte: lista completa em `docs/ASSETS.md` (ferramentas, minérios, cultivos, animais, cercas, construções, tilesets).
- Roteiro oficial (NPCs, diálogos e nomes dos Atos).
- Testes de interface para compra na forja e para a tecla B.
