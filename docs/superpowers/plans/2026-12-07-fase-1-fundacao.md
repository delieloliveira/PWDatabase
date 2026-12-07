# Fase 1 — Fundação: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repositório com API e SPA que mostram a home do PW Database (cartões, busca, sidebar, seletor de Versão, rodapé) com os mesmos números do site PHP, toda em pt-BR vinda do catálogo Lingui e no tema Cubo do Destino.

**Architecture:** pnpm workspace com `@pwdb/api` (Fastify 5, lê os bancos `pwdb_*` com `mysql2`, um pool por Data set) e `@pwdb/web` (Vite + React 19 + TanStack Router/Query + Lingui). A API devolve dados e códigos, nunca texto de interface. O frontend escolhe o Data set pela Versão da URL e pelo idioma ativo.

**Tech Stack:** Node 22, TypeScript 5, Fastify 5, `fastify-type-provider-zod`, zod 3, `@fastify/swagger(-ui)`, `mysql2`, Vitest; Vite 8, React 19, `@tanstack/react-router`, `@tanstack/react-query`, `openapi-fetch` + `openapi-typescript`, `@lingui/core` + `@lingui/react` + `@lingui/vite-plugin` + `@lingui/cli`, `eslint-plugin-lingui`, Testing Library + MSW, `cheerio` (paridade). Versões: as mesmas de `C:\RFProjetos\pw-api\packages\{api,web}\package.json`.

**Spec:** `docs/MIGRACAO_NODE.md` (seções 3.1, 5, 7, 8, 9, 10 fase 1, 11, 12), `GLOSSARY.md`, `docs/adr/0001` a `0005`.

## Global Constraints

- Node.js 22 + TypeScript 5 com `strict`; ESM (`"type": "module"`) nos dois pacotes.
- Pacotes: `packages/api` = `@pwdb/api`, `packages/web` = `@pwdb/web`. Sem pacote compartilhado; CSS e utilitários são **copiados** do pw-api (ADR 0001).
- Banco: só leitura, usuário `pwdb_ro`; SQL à mão com placeholders, um `?` por valor em `IN (...)`; nunca interpolar entrada do usuário (ADR 0003).
- `mysql2`: `supportBigNumbers: true`, `bigNumberStrings: false`, `charset: 'utf8mb4'`.
- A API devolve **dados e códigos**, nenhum texto de interface; erros como `{ code, entity?, id? }`.
- Todas as rotas da API são `GET`, públicas, prefixo `/api` só no proxy (Vite/nginx); a API em si serve sem prefixo, como o pw-api.
- Texto da interface: só via Lingui, escrito em pt-BR no código; IDs explícitos (`group.<key>`) só para o vocabulário do domínio que chega da API como código; o resto (menu, botões, rótulos) usa a mensagem pt-BR como ID. `sourceLocale: 'pt-BR'` (ADR 0005).
- Tema único Cubo do Destino aplicado no `:root`, sem seletor de tema e sem fontes externas (`system-ui, 'Segoe UI', sans-serif`).
- Segmentos de rota fixos em português (`itens`, `monstros`, `npcs`, `recursos`, `receitas`, `quests`, `mapas`, `busca`); idioma como prefixo opcional `{-$lang}`, sem prefixo = pt-BR.
- `<title>`: `<título> · PW Database`. Marca: "PW Database".
- Termos do `GLOSSARY.md`: Versão (o que o visitante escolhe), Data set (interno), Recurso, Monstro, Grupo.
- Commits terminam com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **`meta` vaza caminhos locais**: o dump tem `elements_file`, `tasks_file` e `npcgen_dir` com caminhos do Windows do autor. `/:ds/meta` devolve só a lista branca de chaves. → teste na Task 3.
2. **Data set sem quests** (sem `tasks_version`, `task` vazia): sem cartão de Quests e rodapé sem a parte do tasks.data, sem erro. → testes nas Tasks 3 e 7.
3. **Banco fora do ar**: a API responde 500 `{ code: 'DATABASE_ERROR' }` sem a mensagem do driver; a tela mostra um estado de erro traduzido. → testes nas Tasks 3 e 7.
4. **Versão ou idioma inválido na URL** (`/pw999`, `/xx/pw155`): Versão desconhecida mostra "não encontrado" com link para a Versão padrão; idioma não disponível redireciona para o mesmo caminho sem prefixo. → testes na Task 6.
5. **Ambiguidade do prefixo opcional**: `/pw155/itens` não pode casar com a home como `lang=pw155, version=itens`. → teste na Task 6.

---

## Estrutura de arquivos

```
PWDatabase/
  package.json  pnpm-workspace.yaml  tsconfig.base.json  .gitignore  .nvmrc
  docker-compose.dev.yml            db (MariaDB 10.11) + usuário pwdb_ro, importa o dump
  docker/00-user.sql
  packages/api/
    package.json tsconfig.json vitest.config.ts .env.example
    src/config/env.ts               env validado por zod
    src/datasets/names.ts           parseDatabaseName
    src/datasets/registry.ts        buildRegistry, discoverDatasets
    src/datasets/pools.ts           createPools
    src/datasets/reader.ts          interface DatasetReader + mysqlDatasetReader
    src/routes/datasets.routes.ts   /datasets, /:ds/meta, /:ds/home
    src/app.ts                      buildApp
    src/index.ts                    sobe o servidor
    src/cli/export-openapi.ts
    tests/*.test.ts
    tests/parity/                   extrator do PHP, JSON de referência, teste de paridade
  packages/web/
    package.json tsconfig.json vite.config.ts lingui.config.ts eslint.config.js index.html
    src/main.tsx src/router.tsx
    src/api/client.ts src/api/schema.d.ts (gerado)
    src/i18n/locales.ts src/i18n/domain.ts
    src/locales/pt-BR.po (gerado por lingui extract)
    src/datasets/resolveDataset.ts
    src/layout/Shell.tsx src/layout/BrandMark.tsx src/layout/Footer.tsx
    src/screens/HomeScreen.tsx src/screens/PlaceholderScreen.tsx src/screens/NotFoundScreen.tsx
    src/ui/ItemIcon.tsx src/ui/format.ts
    src/styles/organic.css app.css cubo.css (copiados)
    tests/*.test.tsx tests/setup.ts
```

---

### Task 1: Repositório, workspace e banco de desenvolvimento

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.nvmrc`, `docker-compose.dev.yml`, `docker/00-user.sql`

**Interfaces:**
- Produces: scripts raiz `build`, `test`, `dev` (`pnpm --parallel --filter "@pwdb/*" run dev`), `lint`; banco em `127.0.0.1:3307`, usuário `pwdb_ro`/`pwdb_ro_local`, banco `pwdb_pw155`.

- [ ] **Step 1:** `git init`; `tsconfig.base.json` igual ao do pw-api; `pnpm-workspace.yaml` com `packages/*`; `.nvmrc` = `22`; `.gitignore` com `node_modules`, `dist`, `.env`, `coverage`.
- [ ] **Step 2:** `docker-compose.dev.yml` com o serviço `db` copiado de `C:\Users\Deliel\Downloads\Database\docker\docker-compose.yml` (MariaDB 10.11, mesmos `command` e healthcheck), porta `3307:3306`, e o dump montado de `${PWDB_SQL_DIR:-../../Users/Deliel/Downloads/Database/sql}/pwdb_pw155.sql` em `/docker-entrypoint-initdb.d/10-pwdb_pw155.sql`. `docker/00-user.sql` copiado do pacote PHP.
- [ ] **Step 3:** Verificar: `docker compose -f docker-compose.dev.yml up -d db` e, depois de saudável, `docker compose -f docker-compose.dev.yml exec db mariadb -upwdb_ro -ppwdb_ro_local -e "SELECT COUNT(*) FROM pwdb_pw155.grp"` → `14`.
- [ ] **Step 4:** Commit `chore: repositório e banco de desenvolvimento`.

---

### Task 2: Descoberta dos Data sets (API, domínio puro)

**Files:**
- Create: `packages/api/package.json`, `tsconfig.json`, `vitest.config.ts`, `src/datasets/names.ts`, `src/datasets/registry.ts`
- Test: `packages/api/tests/datasets.test.ts`

**Interfaces:**
- Produces:
  - `type DatasetInfo = { key: string; database: string; version: string; lang: string; title: string; default: boolean }`
  - `parseDatabaseName(db: string): { key: string; version: string; lang: string } | null`
  - `buildRegistry(entries: { database: string; meta: Record<string, string> }[], defaultVersion?: string): DatasetInfo[]`

- [ ] **Step 1: Testes que falham**

```ts
test('banco nativo é pt-BR', () =>
  expect(parseDatabaseName('pwdb_pw155')).toEqual({ key: 'pw155', version: 'pw155', lang: 'pt-BR' }));
test('sufixo de 2 letras é o idioma', () =>
  expect(parseDatabaseName('pwdb_pw155_en')).toEqual({ key: 'pw155_en', version: 'pw155', lang: 'en' }));
test('nomes fora do padrão são ignorados', () => {
  expect(parseDatabaseName('pwdb_')).toBeNull();
  expect(parseDatabaseName('mysql')).toBeNull();
});
test('meta.title, meta.version e meta.lang têm precedência', () => {
  const [d] = buildRegistry([{ database: 'pwdb_x', meta: { title: 'PW 1.5.5', version: 'pw155', lang: 'en' } }]);
  expect(d).toMatchObject({ key: 'x', version: 'pw155', lang: 'en', title: 'PW 1.5.5' });
});
test('sem meta.title o título é a chave', () =>
  expect(buildRegistry([{ database: 'pwdb_pw155', meta: {} }])[0].title).toBe('pw155'));
test('padrão: o nativo da versão pedida; senão o primeiro por chave; sempre exatamente um', () => {
  const e = ['pwdb_a', 'pwdb_b', 'pwdb_b_en'].map((database) => ({ database, meta: {} }));
  expect(buildRegistry(e, 'b').filter((d) => d.default).map((d) => d.key)).toEqual(['b']);
  expect(buildRegistry(e).filter((d) => d.default).map((d) => d.key)).toEqual(['a']);
  expect(buildRegistry(e, 'zzz').filter((d) => d.default).map((d) => d.key)).toEqual(['a']);
});
```

- [ ] **Step 2:** `pnpm --filter @pwdb/api test` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar em `names.ts` e `registry.ts`. Prefixo `pwdb_`; idioma = sufixo `_([a-z]{2})$`; resultado ordenado por `key`.
- [ ] **Step 4:** `pnpm --filter @pwdb/api test` → PASS.
- [ ] **Step 5:** Commit `feat(api): descoberta dos Data sets`.

---

### Task 3: App Fastify com `/datasets`, `/:ds/meta` e `/:ds/home`

**Files:**
- Create: `src/config/env.ts`, `src/datasets/reader.ts`, `src/datasets/pools.ts`, `src/routes/datasets.routes.ts`, `src/app.ts`, `src/index.ts`, `src/cli/export-openapi.ts`, `.env.example`
- Test: `packages/api/tests/routes.test.ts`

**Interfaces:**
- Consumes: `DatasetInfo`, `buildRegistry` (Task 2).
- Produces:
  - `interface DatasetReader { meta(): Promise<Record<string, string>>; homeCounts(): Promise<HomeCounts> }`
  - `type HomeCounts = { groups: { key: string; label: string; count: number }[]; monsters: number; npcs: number; resources: number; recipes: number; maps: number; quests: number }`
  - `mysqlDatasetReader(pool: Pool): DatasetReader`
  - `buildApp(opts: { datasets: DatasetInfo[]; reader: (key: string) => DatasetReader }): Promise<FastifyInstance>`
  - `discoverDatasets(env): Promise<{ datasets: DatasetInfo[]; reader: (key) => DatasetReader }>` em `registry.ts`/`pools.ts`: `SHOW DATABASES LIKE 'pwdb\\_%'`, lê `meta` de cada um, cria um pool por Data set.
  - Respostas:
    - `GET /datasets` → `{ key, version, lang, title, default }[]`
    - `GET /:ds/meta` → `{ title: string; elementsVersion: string | null; elementsCfg: string | null; tasksVersion: string | null; importedAt: string | null }` (`importedAt` em ISO 8601: `'2026-12-07 21:27:06Z'` → `'2026-12-07T21:27:06Z'`)
    - `GET /:ds/home` → `HomeCounts`
    - 404 `{ code: 'NOT_FOUND', entity: 'dataset', id }`; 500 `{ code: 'DATABASE_ERROR' }`
  - Env (`env.ts`, zod): `PORT` (3000), `PWDB_DB_HOST`, `PWDB_DB_PORT` (3306), `PWDB_DB_USER`, `PWDB_DB_PASS`, `PWDB_DEFAULT_VERSION` (opcional).

- [ ] **Step 1: Testes que falham** (com `app.inject` e um `reader` falso)

```ts
test('GET /datasets lista sem o nome do banco', async () => {
  const res = await app.inject('/datasets');
  expect(res.json()).toEqual([{ key: 'pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true }]);
});
test('meta só expõe a lista branca, sem caminhos locais', async () => {
  // reader.meta() devolve também elements_file, tasks_file, npcgen_dir
  const body = (await app.inject('/pw155/meta')).json();
  expect(body).toEqual({ title: 'PW 1.5.5', elementsVersion: '145', elementsCfg: 'PW_1.5.3_v145.cfg',
    tasksVersion: '124', importedAt: '2026-12-07T21:27:06Z' });
  expect(JSON.stringify(body)).not.toMatch(/Users|\\\\/);
});
test('meta sem tasks_version devolve null', async () => { /* reader sem a chave */ expect(body.tasksVersion).toBeNull(); });
test('home devolve as contagens do reader', async () => { expect((await app.inject('/pw155/home')).json()).toEqual(fakeCounts); });
test('Data set desconhecido → 404 com código', async () => {
  const res = await app.inject('/pw999/home');
  expect(res.statusCode).toBe(404);
  expect(res.json()).toEqual({ code: 'NOT_FOUND', entity: 'dataset', id: 'pw999' });
});
test('erro do banco → 500 sem a mensagem do driver', async () => {
  // reader.homeCounts() rejeita com new Error('ER_ACCESS_DENIED_ERROR: senha x')
  const res = await app.inject('/pw155/home');
  expect(res.statusCode).toBe(500);
  expect(res.json()).toEqual({ code: 'DATABASE_ERROR' });
});
test('OpenAPI publicado em /docs/json', async () => expect((await app.inject('/docs/json')).statusCode).toBe(200));
```

- [ ] **Step 2:** `pnpm --filter @pwdb/api test` → FAIL.
- [ ] **Step 3:** Implementar. `mysqlDatasetReader.homeCounts` porta **exatamente** as consultas de `site/pages/home.php`:
  - grupos: `SELECT g.\`key\`, g.label, COUNT(i.id) n FROM grp g LEFT JOIN item i ON i.grp = g.\`key\` GROUP BY g.\`key\`, g.label, g.ord ORDER BY g.ord` (devolve também os de contagem 0; quem esconde é o frontend)
  - `mob`: `COUNT(*)`; `npc`: `COUNT(*) WHERE name <> ''`; `mine`, `recipe`, `map`: `COUNT(*)`; quests: `COUNT(*) FROM task WHERE parent = 0`
  - Se a tabela `task` não existir (`ER_NO_SUCH_TABLE`), `quests = 0`.
  - O erro do banco é registrado no log com `request.log.error` e respondido como `DATABASE_ERROR`.
  - `index.ts` lê o env, chama `discoverDatasets` e `buildApp`, escuta em `0.0.0.0:PORT`. `export-openapi.ts` grava o JSON do `app.swagger()` no caminho do argumento.
- [ ] **Step 4:** `pnpm --filter @pwdb/api test` → PASS. Com o banco da Task 1 e `.env` apontando para `127.0.0.1:3307`: `pnpm --filter @pwdb/api dev` e `curl localhost:3000/pw155/home` devolve 14 grupos e contagens maiores que zero.
- [ ] **Step 5:** Commit `feat(api): datasets, meta e home`.

---

### Task 4: Paridade da home com o PHP

**Files:**
- Create: `packages/api/tests/parity/extract-php.ts`, `packages/api/tests/parity/reference/home.pw155.json`, `packages/api/tests/parity/home.parity.test.ts`
- Modify: `packages/api/package.json` (scripts `parity:extract`, `test:parity`)

**Interfaces:**
- Consumes: `mysqlDatasetReader` (Task 3).
- Produces: o padrão de paridade das fases seguintes: um extrator por página, um JSON de referência versionado no git e um teste que só roda com `PWDB_TEST_DB=1`.

- [ ] **Step 1:** `extract-php.ts` (`tsx tests/parity/extract-php.ts home`): busca `http://localhost:8080/?ds=pw155` (site PHP do Docker do pacote), extrai com `cheerio` cada `.groups .card` → `{ label, count }` (número sem separador de milhar) e grava `reference/home.pw155.json` como `{ groups: [{label, count}], monsters, npcs, resources, recipes, maps, quests }`. Rodar uma vez com o PHP no ar e commitar o JSON.
- [ ] **Step 2: Teste de paridade**

```ts
describe.runIf(process.env.PWDB_TEST_DB === '1')('paridade: home pw155', () => {
  test('contagens iguais às do PHP', async () => {
    const api = await mysqlDatasetReader(pool).homeCounts();
    const ref = JSON.parse(readFileSync(refPath, 'utf8'));
    expect(api.groups.filter((g) => g.count > 0).map((g) => ({ label: g.label, count: g.count }))).toEqual(ref.groups);
    expect({ monsters: api.monsters, npcs: api.npcs, resources: api.resources, recipes: api.recipes,
      maps: api.maps, quests: api.quests }).toEqual({ ...ref, groups: undefined });
  });
});
```

- [ ] **Step 3:** `PWDB_TEST_DB=1 pnpm --filter @pwdb/api test:parity` com o banco da Task 1 → PASS. Sem a variável, `pnpm test` pula o teste.
- [ ] **Step 4:** Commit `test(api): paridade da home com o PHP`.

---

### Task 5: Web: Vite, Cubo do Destino, Lingui e lint de texto fixo

**Files:**
- Create: `packages/web/package.json`, `tsconfig.json`, `vite.config.ts`, `lingui.config.ts`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/i18n/locales.ts`, `src/i18n/domain.ts`, `src/ui/format.ts`, `src/api/client.ts`, `tests/setup.ts`
- Create (copiados de `C:\RFProjetos\pw-api\packages\web\src\styles\`): `src/styles/organic.css`, `app.css`, `cubo.css`
- Test: `packages/web/tests/i18n.test.tsx`

**Interfaces:**
- Produces:
  - `SUPPORTED_LOCALES: readonly ['pt-BR']`; `DEFAULT_LOCALE = 'pt-BR'`; `type Locale`
  - `localeFromParam(param: string | undefined): Locale | null` (undefined → `'pt-BR'`; valor que não é um idioma disponível com prefixo → `null`; `'pt-BR'` como prefixo → `null`, porque pt-BR não tem prefixo)
  - `activateLocale(locale: Locale): Promise<void>` (dynamic import de `../locales/${locale}.po`, `i18n.load`, `i18n.activate`, `document.documentElement.lang = locale`)
  - `groupLabel(i18n: I18n, key: string, fallback: string): string` em `domain.ts`, com um mapa de descritores `msg({ id: 'group.<key>', message })` para os 14 Grupos: weapons Armas, armor Armaduras, accessories Acessórios, fashion Trajes, flyers Voadores e Asas, potions Poções e Talismãs, materials Materiais, gems Fragmentos e Pedras, ammo Munição, books Livros de Habilidade e Tomos, pets Mascotes, genies Gênios, quest Itens de Quest, other Outros. Chave desconhecida → `fallback` (o rótulo do banco).
  - `formatInteger(value: number, locale: Locale): string`
  - `api` (openapi-fetch tipado por `src/api/schema.d.ts`), `baseUrl: '/api'`
  - Scripts: `dev`, `build`, `test`, `lint`, `i18n:extract` (`lingui extract --clean`), `i18n:check` (`lingui extract --clean && git diff --exit-code src/locales && lingui compile --strict`), `gen:api` (`pnpm --filter @pwdb/api openapi:export ../web/src/api/openapi.json && openapi-typescript src/api/openapi.json -o src/api/schema.d.ts`)

- [ ] **Step 1:** Copiar os três CSS. No `organic.css`, remover a linha `@import url('https://fonts.googleapis.com/...')`. No `cubo.css`, trocar `:root[data-theme='cubo']` por `:root` (as duas ocorrências). Importar na ordem organic → app → cubo em `main.tsx`.
- [ ] **Step 2:** `vite.config.ts`: `plugins: [react(), lingui({ macroTransform: true })]`, proxy `/api` → `http://127.0.0.1:3000` com `rewrite` removendo `/api` (como o pw-api), bloco `test` com jsdom e `tests/setup.ts`. `lingui.config.ts`: `sourceLocale: 'pt-BR'`, `locales: ['pt-BR', 'pseudo']`, `pseudoLocale: 'pseudo'`, `fallbackLocales: { default: 'pt-BR' }`, catálogo `src/locales/{locale}`, formato `po`. `eslint.config.js`: `pluginLingui.configs['flat/recommended']` mais `lingui/no-unlocalized-strings: 'error'` com as opções `ignore`/`ignoreNames` do exemplo da documentação do plugin (inclui `className`), desligado em `tests/**`.
- [ ] **Step 3: Testes que falham**

```tsx
test('localeFromParam', () => {
  expect(localeFromParam(undefined)).toBe('pt-BR');
  expect(localeFromParam('en')).toBeNull();     // ainda não disponível
  expect(localeFromParam('pt-BR')).toBeNull();  // pt-BR não usa prefixo
});
test('activateLocale ajusta o <html lang>', async () => {
  await activateLocale('pt-BR');
  expect(document.documentElement.lang).toBe('pt-BR');
});
test('Grupo conhecido sai em pt-BR; desconhecido usa o rótulo do banco', async () => {
  await activateLocale('pt-BR');
  expect(groupLabel(i18n, 'weapons', 'Weapons')).toBe('Armas');
  expect(groupLabel(i18n, 'novo', 'New Group')).toBe('New Group');
});
test('formatInteger usa o separador do idioma', () => expect(formatInteger(12345, 'pt-BR')).toBe('12.345'));
```

- [ ] **Step 4:** `pnpm --filter @pwdb/web test` → FAIL. Implementar. `pnpm --filter @pwdb/web i18n:extract` gera `src/locales/pt-BR.po`.
- [ ] **Step 5:** `pnpm --filter @pwdb/web test` → PASS; `pnpm --filter @pwdb/web lint` → sem erros; `pnpm --filter @pwdb/web i18n:check` → sai com 0.
- [ ] **Step 6:** Commit `feat(web): base Vite, tema Cubo do Destino e Lingui`.

---

### Task 6: Rotas com Versão e idioma

**Files:**
- Create: `tests/renderAt.tsx`, `src/datasets/resolveDataset.ts`, `src/router.tsx`, `src/screens/PlaceholderScreen.tsx`, `src/screens/NotFoundScreen.tsx`
- Test: `packages/web/tests/resolveDataset.test.ts`, `packages/web/tests/routes.test.tsx`

**Interfaces:**
- Consumes: `localeFromParam`, `activateLocale` (Task 5); tipo `DatasetInfo` de `schema.d.ts`.
- Produces:
  - `resolveDataset(datasets: DatasetInfo[], version: string, locale: Locale): { dataset: DatasetInfo; contentFallback: boolean } | null` (Data set da Versão no idioma; senão o nativo pt-BR com `contentFallback: true`; Versão inexistente → `null`)
  - `defaultVersion(datasets: DatasetInfo[]): string` (a Versão do Data set com `default: true`)
  - Rotas (code-based, como o `routes.tsx` do pw-api): `/` → redirect para `/<defaultVersion>`; layout `/{-$lang}/$version` (carrega `/datasets`, valida idioma e Versão, põe `{ dataset, locale, contentFallback }` no contexto); filhos: índice (home), `itens`, `monstros`, `npcs`, `recursos`, `receitas`, `quests`, `mapas`, `busca` (search `q: string` validado por zod). Os filhos, exceto o índice, usam `PlaceholderScreen` ("Em construção") nesta fase.
  - `createAppRouter(history?: RouterHistory)` em `router.tsx` e o helper de teste `renderAt(path: string)` em `tests/renderAt.tsx` (memory history + `QueryClient` novo + `activateLocale('pt-BR')`), usado nas Tasks 6 e 7.

- [ ] **Step 1: Testes que falham**

```ts
const ds = [
  { key: 'pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true },
  { key: 'pw155_en', version: 'pw155', lang: 'en', title: 'PW 1.5.5', default: false },
  { key: 'pw178', version: 'pw178', lang: 'pt-BR', title: 'PW 1.7.8', default: false },
];
test('idioma com Data set próprio', () =>
  expect(resolveDataset(ds, 'pw155', 'en' as Locale)).toEqual({ dataset: ds[1], contentFallback: false }));
test('sem Data set no idioma, usa o nativo e avisa', () =>
  expect(resolveDataset(ds, 'pw178', 'en' as Locale)).toEqual({ dataset: ds[2], contentFallback: true }));
test('Versão inexistente', () => expect(resolveDataset(ds, 'pw999', 'pt-BR')).toBeNull());
test('Versão padrão', () => expect(defaultVersion(ds)).toBe('pw155'));
```

```tsx
// routes.test.tsx: createMemoryHistory + MSW para /api/datasets, /api/pw155/meta e /api/pw155/home
test('/ redireciona para a Versão padrão', async () => { /* location.pathname === '/pw155' */ });
test('/pw155/itens mostra a tela de itens, não a home', async () => { /* acha "Em construção", não o h1 "PW 1.5.5" da home */ });
test('/pw999 mostra não encontrado com link para /pw155', async () => {});
test('/xx/pw155 redireciona para /pw155', async () => {});
```

- [ ] **Step 2:** `pnpm --filter @pwdb/web test` → FAIL.
- [ ] **Step 3:** Implementar. O idioma do prefixo é validado no `beforeLoad` do layout: `localeFromParam` → `null` gera `redirect` para o mesmo caminho sem o primeiro segmento; Versão sem Data set mostra `NotFoundScreen`.
- [ ] **Step 4:** `pnpm --filter @pwdb/web test` → PASS.
- [ ] **Step 5:** Commit `feat(web): rotas com Versão e idioma opcional`.

---

### Task 7: Layout, home e ItemIcon

**Files:**
- Create: `src/layout/Shell.tsx`, `src/layout/BrandMark.tsx`, `src/layout/Footer.tsx`, `src/screens/HomeScreen.tsx`, `src/ui/ItemIcon.tsx`
- Test: `packages/web/tests/home.test.tsx`, `packages/web/tests/item-icon.test.tsx`

**Interfaces:**
- Consumes: contexto da rota `{ dataset, locale, contentFallback }` (Task 6); `groupLabel`, `formatInteger` (Task 5); respostas `/meta` e `/home` (Task 3).
- Produces:
  - `ItemIcon({ dataset: string; icon: number; alt: string })` → `<img className="item-icon" src="/icons/<dataset>/<icon>.png" loading="lazy">`; `icon === -1` → `<span className="item-icon item-icon-empty">`. Usado a partir da fase 3.
  - `Shell`: `.shell` > `.sidebar` (BrandMark "PW Database"; `nav` com Itens, Monstros, NPCs, Recursos, Receitas, Quests, Mapas como `.nav-item`, `is-active` + `aria-current="page"` na seção atual; `.sidebar-footer` com o seletor "Versão" listando uma opção por Versão, com o `title`; trocar vai para a home da nova Versão, mantendo o prefixo de idioma) + `.content` (barra de busca `.search-form` com placeholder "Buscar itens, monstros, NPCs, quests ou ID", que leva a `busca?q=`; `<Outlet>`; `Footer`). Seletor de idioma só aparece com mais de um idioma disponível. Com `contentFallback`, um `.notice` "Conteúdo do jogo disponível só em português".
  - `Footer`: "PW 1.5.5 · elements.data v145 (PW_1.5.3_v145.cfg) · tasks.data v124 · importado em 07/12/2026 18:27" (data com `Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })` no fuso do navegador; a parte do tasks.data some quando `tasksVersion` é `null`).
  - `HomeScreen`: `h1` com o título do Data set; `document.title = '<título> · PW Database'`; busca grande com placeholder "Buscar {itens} itens, {quests} quests, NPCs e monstros" (números com `formatInteger`); um `.card` por Grupo com contagem > 0 (`.card-title` com `groupLabel`, `.card-meta` "N itens" com plural), depois Monstros, NPCs, Recursos, Receitas, Mapas e, só com `quests > 0`, Quests; cada cartão é um `<Link>` para a seção (`itens?g=<key>` para Grupos).

- [ ] **Step 1: Testes que falham** (MSW com as respostas do pw155)

```tsx
test('home mostra o título e os cartões em pt-BR', async () => {
  renderAt('/pw155');
  expect(await screen.findByRole('heading', { level: 1, name: 'PW 1.5.5' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Armas.*2\.611 itens/ })).toHaveAttribute('href', '/pw155/itens?g=weapons');
  expect(screen.getByRole('link', { name: /Monstros/ })).toBeInTheDocument();
  expect(document.title).toBe('PW 1.5.5 · PW Database');
});
test('Grupo com 0 itens não aparece', async () => { /* home com { key: 'ammo', count: 0 } → sem link "Munição" */ });
test('sem quests não há cartão de Quests e o rodapé omite o tasks.data', async () => {
  /* home.quests = 0, meta.tasksVersion = null */
  expect(screen.queryByRole('link', { name: /^Quests/ })).toBeNull();
  expect(screen.getByRole('contentinfo')).not.toHaveTextContent('tasks.data');
});
test('rodapé com versões e data da importação', async () =>
  expect(await screen.findByRole('contentinfo')).toHaveTextContent('elements.data v145 (PW_1.5.3_v145.cfg) · tasks.data v124'));
test('seção atual marcada na sidebar', async () => {
  renderAt('/pw155/monstros');
  expect(await screen.findByRole('link', { name: 'Monstros', current: 'page' })).toBeInTheDocument();
});
test('erro da API mostra estado de erro traduzido', async () => {
  /* /api/pw155/home → 500 { code: 'DATABASE_ERROR' } */
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os dados');
});
test('busca do topo leva para busca?q=', async () => { /* digita "espada" + Enter → /pw155/busca?q=espada */ });
```

```tsx
test('ItemIcon', () => {
  render(<ItemIcon dataset="pw155" icon={42} alt="Espada" />);
  expect(screen.getByAltText('Espada')).toHaveAttribute('src', '/icons/pw155/42.png');
  expect(screen.getByAltText('Espada')).toHaveAttribute('loading', 'lazy');
});
test('ItemIcon -1 é vazio', () => { /* container tem .item-icon-empty e nenhum <img> */ });
```

- [ ] **Step 2:** `pnpm --filter @pwdb/web test` → FAIL.
- [ ] **Step 3:** Implementar. Os textos são todos via `<Trans>`/`t`/`plural` do Lingui. Depois, rodar `pnpm --filter @pwdb/web i18n:extract`.
- [ ] **Step 4:** `pnpm --filter @pwdb/web test` → PASS; `lint` → sem erros; `i18n:check` → 0.
- [ ] **Step 5: Verificação manual** com o banco da Task 1, `pnpm dev` e `http://localhost:5173/`: redireciona para `/pw155`; as contagens são as mesmas de `http://localhost:8080/?ds=pw155` (PHP); o tema é escuro, com acento laranja e sem requisição a `fonts.googleapis.com` na aba Rede.
- [ ] **Step 6:** Commit `feat(web): layout e home`.

---

## Pronto quando

A home em `http://localhost:5173/pw155` mostra as mesmas contagens do PHP (teste de paridade da Task 4 passando), todos os textos vêm do catálogo `pt-BR.po` (`lint` e `i18n:check` limpos) e `pnpm test` passa na raiz.

## Fora desta fase

Busca, listas e detalhes (fases 3 a 5); cache HTTP com ETag, redirecionamento de URLs antigas e Docker de produção com nginx (fases 6 e 7); `en.po` (fase 8).
