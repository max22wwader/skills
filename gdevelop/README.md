# Aethelgard no GDevelop

O motor de regras (combate, elementos, reações, equipamentos, posição, invocações, receitas) está em JavaScript puro.
O GDevelop roda JavaScript, então basta incluir o arquivo gerado — **não há port para Lua nem editor extra**.

## Gerar
```bash
npm run build-gdevelop   # cria gdevelop/aethelgard-core.js
```

## Usar (passos gerais; confira os nomes de menu na sua versão do GDevelop)
1. Adicione `aethelgard-core.js` ao projeto como recurso do tipo JavaScript e marque para carregar junto com o jogo.
2. Em um evento, use a ação **Código JavaScript** e chame `Aethelgard`, por exemplo:
```js
const A = window.Aethelgard;
const hero = { stats: { hp: 600, magic: 60, attack: 35, defense: 20 }, hp: 600, mana: 400, mastery: { ELEM_FIRE: 5 }, cooldowns: {}, auras: {} };
const mon = A.Combat.spawnMonster(A.data, 'MOB_001');
const r = A.Combat.castSpell(A.data, hero, A.data.maps.spells.get('SPELL_001'), mon, runtimeScene.getTimeManager().getTimeFromStart() / 1000, { allies: [], nearby: [] });
// r.damage, r.reaction, mon.hp ...
```
3. Guarde o resultado em variáveis do GDevelop com `runtimeScene.getVariables()` ou variáveis globais.

## Estado
- Incluído: banco completo e os módulos `Combat`, `Statuses`, `Equipment`, `Position`, `Summons`, `Crafting`, `Progression`, `Survival`, `Inventory`, `Economy`, `Reputation`, `Quests` e `Save`.
- Salvar/carregar: `Aethelgard.Save.serialize(state, {gameTime})` devolve texto JSON (guarde em variável/armazenamento do GDevelop); `Aethelgard.Save.load(texto, Aethelgard.data, {now})` devolve `{ ok, state, warnings }`. Estado inicial: `Aethelgard.Save.defaultState(Aethelgard.data)`.
- Os testes de regras continuam em Node (`npm test`); o arquivo do GDevelop é verificado por `tests/gdevelop.test.js`.
- A pasta `defold/` fica como reserva; nenhum port novo para Lua será feito.
