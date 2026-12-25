# Prompt de continuidade: correção e finalização de Aetherion (sobre o projeto real)

Use este prompt com o repositório completo (branch `claude/pensive-bardeen-q795cw`). Não recomece o jogo. Corrija o que está incompleto e preserve o que já funciona.

## 0. Regras obrigatórias

1. Leia `CLAUDE.md` (raiz) antes de tocar em qualquer arquivo. Ele vale mais que este prompt quando houver conflito.
2. Leia `docs/REGISTRO_PEDIDOS.md`, `docs/ROADMAP_VISUAL.md` e `docs/REGISTRO.md`. Não repita trabalho já registrado como concluído.
3. Faça backup antes de mudanças grandes (ex.: `scripts/antes_<fase>.html.bak`, removido depois do commit).
4. Não recrie sistemas que já funcionam. Se encontrar algo implementado, preserve. Se encontrar algo parcial, complete só a parte que falta.
5. Não invente funcionalidades. Antes de afirmar que algo existe, confirme no código e em teste.
6. Não assuma servidor, multiplayer, tabela de preços ou arquivos externos. Verifique no repositório. Se não existir, registre como "não existe" e não implemente sem decisão explícita do usuário.
7. Não faça commit com testes falhando.
8. Não publique em nenhum site. Não envie dados pessoais a serviços externos.

## 1. Premissas verificadas no repositório

- Jogo: arquivo único `web2d/aetherion_soulknight.html` (~2.670 linhas). Canvas 2D, 480×270, tile 16 px.
- Mundo aberto: 440×270 tiles (~15× a área original 110×72). A área original não muda de posição.
- Biomas: 11 biomas em `BIOMAS`, distribuição em `generateBiomes` (porcentagens normalizadas de 105% para 100%). O mapa de biomas está em `w.biome`.
- Problema conhecido: `drawTiles` desenha só o piso padrão no mundo aberto. Os biomas não aparecem visualmente.
- Monstros: já corrigidos no commit `b9776c3` (nascem pelo bioma da zona: 1 = Floresta, 2 = Montanha, 3 = Pântano). Apenas verifique que continua funcionando; não refaça.
- Vilas: 3 vilas com 15 aldeões (`placeVillages`). Vilas ficam nas posições originais (regra do projeto). Não há casas desenhadas no mundo aberto.
- Veios de minério: 15 no mundo aberto (`openVeins`). Não há entrada de caverna no mundo aberto.
- Multiplayer: não existe no código atual. Não implemente sem decisão do usuário.
- Alimentos, ingredientes, cozinha e taverneiro já estão implementados (etapas 22 a 25). Não recrie.
- Testes: `scripts/registro/etapa2_teste.js` a `etapa26_monstros_bioma_teste.js` (Playwright, Chromium com `--no-sandbox`). Regressão completa: todos devem retornar 0.
- Assets existentes: `web2d/assets/` (pisos `floor_hub`, `floor_gelo`, `floor_masmorra`, `floor_0`, `floor_2`, `floor_4`; monstros; NPCs `npc_*`; chefes) e `web2d/assets_pack/`. Não existe piso por bioma no repositório.

## 2. Regras de arte (obrigatórias)

- Não gere PNG final nem arte por IA para conteúdo novo.
- Não substitua nem redesenhe artes fornecidas. A única exceção é o corte/redução já autorizada.
- Não crie sprites procedurais novos para personagens, monstros, casas ou pisos de bioma.
- Use somente arte já existente no repositório ou fornecida pelo usuário.
- Quando não houver arte aprovada, mantenha o estado atual ou mostre `ARTE PENDENTE` onde o projeto já usa esse padrão. Registre a pendência em `docs/ASSETS.md`.
- Mantenha monstros com 70 px e chefes com 80 px na escala base (`MON_H`, `BOSS_H`; 49 e 56 px com o zoom `ZOOM=.7`) e a escala de pixel atual.
- Não remova funcionalidades para fazer teste passar.

## 3. Fases de trabalho

Execute uma fase por vez. Ao fim de cada uma: regressão completa, commit próprio, atualização de `docs/ROADMAP_VISUAL.md`.

### Fase 0 — Auditoria e preservação
- Rode a regressão atual e registre o resultado.
- Confirme que os monstros por bioma (`etapa26`) continuam verdes.
- Liste o que está implementado, parcial ou ausente, com evidência (linha de código ou teste). Não considere uma variável ou comentário como implementação.

### Fase 1 — Renderização dos biomas
- Faça `drawTiles` usar `w.biome` no mundo aberto (hoje ignora).
- Mapeie cada um dos 11 biomas para o piso que já existe no repositório, quando houver correspondência clara. Onde não houver, mantenha o piso atual e registre a pendência de arte por bioma.
- Não recolorir pisos automaticamente para criar um bioma novo. Isso é arte procedural e não é permitido.
- Verifique transições e que a distribuição real está próxima das porcentagens (teste).
- Teste: `etapa27_bioma_render_teste.js` (bioma do tile visível bate com o piso desenhado; distribuição dentro de tolerância).

### Fase 2 — Vilas, casas e interiores
- As casas das vilas não têm arte no repositório. Não crie. Prepare a lógica de posição, colisão e porta, e registre a pendência de arte de casa.
- Confirme que cada porta leva ao interior correto (`w.doors`) e que os interiores existentes continuam funcionando.
- Teste: portas, colisão e saída.

### Fase 3 — Cavernas e minas
- Não existe entrada de caverna no mundo aberto. Verifique se já existe mina/caverna como interior antes de criar algo.
- Se criar a entrada, use arte existente ou marque `ARTE PENDENTE`. Não crie sprite novo.
- Integre os veios existentes (`openVeins`) ao fluxo de mineração e às regras de cada bioma já definidas.
- Teste: entrada leva ao interior; mineração funciona; veio esgotado não coleta.

### Fase 4 — NPCs e comércio
- Revise cada NPC: sprite existente, nome, profissão, diálogo e comércio.
- Não deixe NPC sem arte visível. Se faltar arte, marque como pendência e mantenha o NPC funcional com `ARTE PENDENTE`, conforme a regra do projeto.
- Preserve: alquimista por vila, taverneiro com quarto, rumores e comércio já implementados.
- Verifique o preço da poção de vida (`usePotion`/loja) antes de qualquer afirmação. Não assuma 30 moedas.
- Teste: diálogos, compra, venda, hospedagem e limites diários.

### Fase 5 — Sistemas restantes (verificar antes de implementar)
- Guildas, magia, animais, agricultura, construção, forja e áudio: verifique o que existe.
- Implemente apenas o que estiver previsto e realmente ausente. Não reconstrua o que já funciona.
- Áudio: revise o chiado e a oscilação da Safe Zone. Não adicione músicas novas sem fonte licenciada ou sintetizada pelo próprio jogo (o projeto usa WebAudio).
- Teste de cada sistema tocado.

### Fase 6 — Validação final
- Regressão completa (etapas 2 a 27 ou a última criada).
- Teste visual em navegador real para biomas, vilas e NPCs.
- Confirme que saves antigos continuam carregando (migração de `SAVE.itens` e `SAVE.produtos`).
- Não declare sucesso sem executar.

## 4. Decisões técnicas

- Você pode tomar decisões técnicas sozinho e deve registrá-las em `docs/ROADMAP_VISUAL.md`.
- Decisões de arte, de conteúdo novo ou de mecânica não prevista no projeto não devem ser inventadas. Registre como pendência com o que falta.
- Não pergunte ao usuário durante a execução. Ao final, entregue o relatório de pendências.

## 5. Entrega

- Um commit por fase, mensagem em português, sem nome de modelo de IA.
- Documentação atualizada: `docs/ROADMAP_VISUAL.md`, `docs/ASSETS.md`, `docs/REGISTRO_PEDIDOS.md`.
- Relatório final com quatro grupos:
  1. Implementado e testado.
  2. Implementado sem teste visual.
  3. Parcialmente implementado (o que falta).
  4. Pendente por falta de arte, conteúdo ou decisão do usuário.
- Não diga que o projeto está completo se houver pendências.

## 6. Critérios de aceitação

1. Os 11 biomas são desenhados a partir de `w.biome` no mundo aberto (com piso existente ou pendência registrada).
2. Monstros continuam nascendo só no bioma da zona (`etapa26` verde).
3. Vilas e portas levam aos interiores corretos.
4. Nenhum NPC visível sem arte sem estar marcado como `ARTE PENDENTE`.
5. Comércio, alimentação, cozinha e taverneiro continuam funcionando.
6. Nenhuma arte nova gerada por IA ou procedural foi adicionada.
7. Saves antigos carregam sem perda.
8. Regressão completa verde.
9. Commits por fase e documentação atualizada.
