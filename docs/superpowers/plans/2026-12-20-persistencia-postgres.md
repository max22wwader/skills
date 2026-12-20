# Persistência em Postgres Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o banco em arquivo JSON do servidor por Postgres (via `DATABASE_URL` no Render), mantendo o arquivo JSON só como fallback local de dev/testes, e garantir que jogadores, tokens e a trava 1/1 das relíquias sobrevivam a deploys.

**Architecture:** Duas implementações de uma mesma interface de persistência (`server/store.js` para arquivo, `server/pgStore.js` para Postgres). O servidor mantém um cache em memória carregado no boot; cada escrita é persistida antes da resposta. A trava 1/1 é um `INSERT ... ON CONFLICT DO NOTHING` na tabela `relic_owners` (chave primária = `relic_id`), atômico no banco.

**Tech Stack:** Node 22 (CommonJS), `node:http`, pacote `pg` (driver), Postgres 16, `node:test`.

**Spec:** Pedido do usuário em 2026-12-20: "Faça primeiro a persistência no Render usando Postgres"; justificativa: estado de jogadores e trava 1/1 não podem se perder a cada deploy. Origem real das relíquias (drop/missão) fica para a próxima etapa.

## Global Constraints

- `DATABASE_URL` ausente → arquivo JSON (`DATA_FILE`, padrão `server-data/db.json`). Presente → Postgres.
- Driver: `pg` (única dependência de runtime nova). Versão fixada no `package-lock.json`.
- Nenhuma credencial no repositório: `DATABASE_URL` só em variável de ambiente.
- Trava 1/1 de RELIC_001 a RELIC_005 garantida pelo banco (chave primária), não só pela memória.
- Testes de Postgres rodam quando `TEST_DATABASE_URL` existe e são pulados sem ela.
- `npm test` e `npm run validate-data` continuam passando sem Postgres.

## Review Focus

1. Reinício do servidor: jogador criado antes do reinício continua logado com o mesmo token e com o mesmo inventário/posição. Teste: criar, equipar, reiniciar o store, `GET /players/:id` com o token antigo.
2. Duas reivindicações simultâneas da mesma relíquia por jogadores diferentes: exatamente uma vence. Teste: `Promise.all` com dois `claim`.
3. Dois cadastros simultâneos com o mesmo nome (sem diferença de caixa): exatamente um vence, o outro recebe 409 `nome_em_uso`. Teste com `Promise.all`.
4. Banco inacessível ou corrompido no boot: o processo para com erro claro, sem subir servidor vazio. Teste: `init()` com URL inválida rejeita.
5. Falha de escrita no meio de uma ação: a resposta é 500 e o cliente não recebe sucesso falso. Teste: store que falha em `savePlayer` gera 500.

---

### Task 1: Interface de persistência assíncrona no store de arquivo

**Files:**
- Modify: `server/store.js`
- Modify: `server/index.js`
- Modify: `tests/server.test.js` (harness: `await store.init()`)

**Interfaces:**
- Consumes: nada.
- Produces: `createStore(file)` retorna `{ init(): Promise<void>, load(): db, insertPlayer(id, record): Promise<void>, savePlayer(id): Promise<void>, claimRelic(relicId, playerId): Promise<boolean>, releaseRelic(relicId, playerId): Promise<void>, wipe(): Promise<void>, close(): Promise<void> }`. `db` = `{ schema_version, players: {[id]: record}, relic_owners: {[relicId]: playerId} }`, `record` = dados do jogador + `tokenHash`.
- Erro de nome duplicado em `insertPlayer`: `Error` com `code = 'NAME_TAKEN'`.

- [ ] **Step 1: Escrever teste de nome duplicado no store (falha esperada)**

```js
test('store de arquivo recusa nome duplicado sem diferença de caixa', async () => {
  const store = createStore(tmpFile());
  await store.init();
  await store.insertPlayer('a1', { name: 'Kael', tokenHash: 'x', progression: {} });
  await assert.rejects(store.insertPlayer('a2', { name: 'kael', tokenHash: 'y' }), { code: 'NAME_TAKEN' });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/server.test.js`
Expected: FAIL (`store.init is not a function`).

- [ ] **Step 3: Implementar a interface no store de arquivo**

Em `server/store.js`: `init()` faz o `load()` atual; `insertPlayer` checa o nome em memória e lança `NAME_TAKEN`; `savePlayer` e `releaseRelic` chamam o `save()` atômico; `claimRelic` retorna `false` se `relic_owners[relicId]` já existe, senão grava e retorna `true`; `wipe` zera o cache e o arquivo; `close` é no-op. `load()` continua síncrono sobre o cache.

- [ ] **Step 4: Ajustar o harness e a rota de criação**

Em `tests/server.test.js`, `harness()` chama `await store.init()` antes de `createServer`. Em `server/index.js`, a rota `POST /players` usa `await store.insertPlayer(...)` e mapeia `NAME_TAKEN` para 409 `nome_em_uso`. Trocar `store.save()` por `await store.savePlayer(id)` em todas as ações.

- [ ] **Step 5: Rodar os testes do servidor**

Run: `node --test tests/server.test.js`
Expected: PASS (11 testes antigos + 1 novo).

- [ ] **Step 6: Commit**

```bash
git add server/store.js server/index.js tests/server.test.js
git commit -m "refactor(servidor): interface de persistência assíncrona"
```

---

### Task 2: Store Postgres (`server/pgStore.js`)

**Files:**
- Create: `server/pgStore.js`
- Create: `tests/pgStore.test.js`
- Modify: `package.json` (dependência `pg`, teste no script `test`)

**Interfaces:**
- Consumes: interface da Task 1.
- Produces: `createPgStore({ url, ssl })` com os mesmos métodos. `init()` cria tabelas e índices com `CREATE ... IF NOT EXISTS` e carrega o cache.

Schema:

```sql
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS players_name_lower ON players (lower(name));
CREATE TABLE IF NOT EXISTS relic_owners (
  relic_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id)
);
```

- [ ] **Step 1: Escrever os testes (falha esperada), com skip sem `TEST_DATABASE_URL`**

Casos: (a) `insertPlayer` + reinício (`close` e novo `createPgStore` com a mesma URL) mantém o registro; (b) `Promise.all([claimRelic('RELIC_001','p1'), claimRelic('RELIC_001','p2')])` tem exatamente um `true`; (c) `Promise.all` de dois `insertPlayer` com nomes "Kael"/"kael" dá exatamente um `NAME_TAKEN`; (d) `init()` com URL inválida rejeita.

```js
const URL = process.env.TEST_DATABASE_URL;
const skip = URL ? false : 'defina TEST_DATABASE_URL para testar o Postgres';
test('relíquia: duas reivindicações simultâneas, uma vence', { skip }, async () => {
  const s = createPgStore({ url: URL });
  await s.init(); await s.wipe();
  await s.insertPlayer('p1', { name: 'Alfa', tokenHash: 'x' });
  await s.insertPlayer('p2', { name: 'Beta', tokenHash: 'y' });
  const res = await Promise.all([s.claimRelic('RELIC_001', 'p1'), s.claimRelic('RELIC_001', 'p2')]);
  assert.strictEqual(res.filter(Boolean).length, 1);
  await s.close();
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `TEST_DATABASE_URL=postgres://... node --test tests/pgStore.test.js`
Expected: FAIL (`Cannot find module '../server/pgStore'`).

- [ ] **Step 3: Instalar `pg` e implementar `server/pgStore.js`**

Run: `npm install pg@^8 --save`. Implementar: `Pool` do `pg`; `claimRelic` = `INSERT INTO relic_owners (relic_id, player_id) VALUES ($1,$2) ON CONFLICT (relic_id) DO NOTHING RETURNING relic_id`, retorna `rows.length === 1` e atualiza o cache só se ganhou; `insertPlayer` converte erro `23505` em `NAME_TAKEN`; `savePlayer(id)` faz `INSERT ... ON CONFLICT (id) DO UPDATE` com `data` (registro sem `tokenHash`); `releaseRelic` apaga a linha; `wipe` faz `TRUNCATE relic_owners, players`. `ssl` só é ligado com `PGSSL=require`.

- [ ] **Step 4: Rodar os testes com Postgres local**

Run: `TEST_DATABASE_URL=postgres://... node --test tests/pgStore.test.js`
Expected: PASS (4 testes).

- [ ] **Step 5: Commit**

```bash
git add server/pgStore.js tests/pgStore.test.js package.json package-lock.json
git commit -m "feat(servidor): store Postgres com trava atômica de relíquias"
```

---

### Task 3: Reivindicação de relíquia em duas etapas e escrita por jogador

**Files:**
- Modify: `server/game.js` (substituir `claimRelic` por `checkRelicClaim` e `grantRelic`)
- Modify: `server/index.js` (rota `relics/claim`, tratamento de falha de escrita)
- Modify: `tests/server.test.js`

**Interfaces:**
- Consumes: `store.claimRelic`, `store.releaseRelic`, `store.savePlayer` (Task 1).
- Produces: `G.checkRelicClaim(data, p, relicId) -> {ok, reason?}` (puro, sem trava) e `G.grantRelic(data, p, relicId) -> {ok, relicId}` (adiciona ao inventário).

Fluxo da rota: `checkRelicClaim` → `store.claimRelic` (trava atômica; perdeu → 409 `relicao_ja_possuida`, ou `relicao_ja_reivindicada_por_voce` se o dono for o próprio jogador) → `grantRelic` (se falhar, `releaseRelic` e 409) → `savePlayer` → 200.

- [ ] **Step 1: Teste de falha de escrita (falha esperada)**

Store de teste cujo `savePlayer` rejeita → a resposta da ação é `500` com `reason: 'erro_interno'`, nunca `200`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/server.test.js`
Expected: FAIL (a rota responde 200).

- [ ] **Step 3: Implementar a divisão em `checkRelicClaim`/`grantRelic` e a rota**

Atualizar `server/index.js` para `await store.savePlayer(id)` antes de responder, e para a sequência de claim acima. Manter `act()` para as regras puras.

- [ ] **Step 4: Rodar os testes**

Run: `node --test tests/server.test.js`
Expected: PASS (incluindo o teste de relíquia 1/1 já existente).

- [ ] **Step 5: Commit**

```bash
git add server/game.js server/index.js tests/server.test.js
git commit -m "fix(servidor): relíquia 1/1 pela trava do store e escrita por jogador"
```

---

### Task 4: Escolha de store no boot e configuração do Render

**Files:**
- Modify: `server/index.js` (`main` escolhe store por `DATABASE_URL`; `createServer` recebe store já inicializado)
- Modify: `tests/server.test.js` (teste de escolha de store: sem `DATABASE_URL` → arquivo)
- Modify: `.github/workflows/ci.yml` (serviço `postgres:16`, `TEST_DATABASE_URL`)

**Interfaces:**
- Consumes: `createStore`, `createPgStore`.
- Produces: `chooseStore(env) -> store` (`DATABASE_URL` → Postgres; senão arquivo).

- [ ] **Step 1: Teste da escolha de store (falha esperada)**

```js
test('sem DATABASE_URL usa arquivo JSON', () => {
  assert.strictEqual(chooseStore({}).kind, 'file');
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/server.test.js`
Expected: FAIL (`chooseStore` não existe).

- [ ] **Step 3: Implementar `chooseStore`, `main` assíncrono (`await store.init()`) e o serviço Postgres no CI**

Serviço no `ci.yml`: `image: postgres:16`, `env: POSTGRES_PASSWORD` com valor de teste local (não é credencial real), `ports: 5432:5432`, e `TEST_DATABASE_URL: postgres://postgres:test@localhost:5432/postgres`.

- [ ] **Step 4: Rodar os testes**

Run: `node --test tests/server.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/index.js tests/server.test.js .github/workflows/ci.yml
git commit -m "feat(servidor): escolha de store por DATABASE_URL e CI com Postgres"
```

---

### Task 5: Documentação e validação final

**Files:**
- Modify: `docs/STATUS.md` (seção do servidor: Postgres, variáveis `DATABASE_URL` e `PGSSL`, aviso de disco efêmero removido para o caminho Postgres)
- Modify: `docs/CHANGELOG.md` (entrada nova acima da de 2026-12-20 do servidor)

- [ ] **Step 1: Atualizar STATUS e CHANGELOG**

- [ ] **Step 2: Validar**

Run: `npm run validate-data` → Expected: exit 0.
Run: `TEST_DATABASE_URL=postgres://... npm test` → Expected: 0 falhas.
Run: `npm test` (sem Postgres) → Expected: 0 falhas; testes de Postgres pulados.

- [ ] **Step 3: Commit**

```bash
git add docs/STATUS.md docs/CHANGELOG.md
git commit -m "docs(servidor): persistência em Postgres"
```

---

## Self-Review

- Cobertura: persistência (Tasks 1–2), 1/1 atômico (Task 2 e 3), boot com `DATABASE_URL` (Task 4), CI e docs (Tasks 4–5). Itens da Review Focus têm teste nas tarefas donas.
- Tipos: `claimRelic` retorna boolean em todas as tasks; `savePlayer(id)` é a única forma de escrita por jogador.
- Fora do escopo: origem real das relíquias (drop/missão), monstros em memória, limite de taxa.
