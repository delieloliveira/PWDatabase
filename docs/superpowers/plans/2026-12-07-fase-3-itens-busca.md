# Fase 3 — Itens e busca: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lista de itens com árvore, detalhe completo do item, busca com redirecionamento por ID e a página genérica de registro, com os mesmos dados do PHP.

**Architecture:** A API ganha um repositório por Data set (`packages/api/src/repo/`) que porta as consultas de `site/pages/{items,item,search,rec}.php` e devolve **dados** (refs de item/registro/quest, números, códigos), montados com as funções da fase 2. O web ganha as telas e componentes de apresentação. A paridade compara a API com JSON de referência extraídos do HTML do PHP (cheerio) para IDs fixos.

**Tech Stack:** o da fase 1; funções de `packages/api/src/domain` e `packages/web/src/game`.

**Spec:** `docs/MIGRACAO_NODE.md` §3 (items, item, search, rec), §7, §8, §9.2, §11; fase 2 (`docs/superpowers/plans/2026-12-07-fase-2-dominio.md`).

## Global Constraints

- Os limites do PHP valem: 50 linhas por página; painéis do item com 300 linhas; 3.000 `task_ref`; 40 quests iniciadas; 12 NPCs por receita; 20 NPCs por loja; 200 itens de decomposição; busca com 100 quests e 100 outros registros (só na página 1). A API devolve `total` junto, para o web dizer "mostrando N de M".
- `IN (...)` com um `?` por valor; lista vazia não consulta.
- Ordenação só pelo mapa fechado (`orderBy`); `natural_sort_key` e a tabela `addon`/coluna `refine` detectados uma vez por Data set (cache).
- Erros: 404 `{code:'NOT_FOUND', entity, id}`; rotas desconhecidas da API também (`setNotFoundHandler`).
- Redirecionamentos viram dados: `{ redirect: { kind, id } }` (busca numérica, registro que tem página própria).
- Texto de interface só no web (Lingui). Vocabulário: `list.<NAME>` (rótulos de lista), `stats.*`, `element.*` via `stats.resist*`, `class.N`, `addonGroup.*`, `quest.use.*`; fallback para o rótulo do banco.
- A API de desenvolvimento roda em `PORT=3001` e o proxy do Vite lê `VITE_API_TARGET` (padrão `http://127.0.0.1:3001`), porque a porta 3000 está ocupada por uma instância antiga.

## Tipos compartilhados (API → web, via OpenAPI)

- `ItemRef = { id, name, icon, color }`
- `RecordRef = { list, listName, id, name, kind: 'item' | 'monster' | 'npc' | 'recipe' | 'resource' | 'record' }`
- `QuestRef = { id, name /* sem códigos de cor */, lvlMin, lvlMax }`
- `AddonRef = { id, text: string | null }`
- `Where = { maps: { path, name, points, at: { x, y, h } | null }[], more: number }` (`at` só quando `points === 1`)
- `Page<T> = { rows: T[], total, page, perPage }`

## Review Focus

1. Item cujo `el_record` não existe mais (só a linha de `item`): detalhe sem painéis de campos, sem erro.
2. Busca com `%`, `_` e `\` no texto: são literais (escape do LIKE).
3. Busca numérica que não é item nem quest: lista os registros com o ID, sem redirecionar.
4. Página além do fim (`page=999`): lista vazia com o `total` certo, não erro.
5. `sort` com chave desconhecida ou `dir` inválido: ordem padrão, nunca SQL com o valor.

## Referências de paridade (pw155)

Itens: 12 (criado, vendido e decomposto), 134 (drop, quest e coleta), 28506 (arma de conjunto), 1996 (gema), 2249 (inicia quest), 4313 (ferramenta de coleta), 15461 (material em 306 receitas). Busca: `12` (→ item), `1` (→ quest), `1004` (só registros), `Espada` (texto). Lista: `itens?g=weapons`, `itens?g=weapons&sort=lv&dir=desc&page=2`.

---

### Task 1: Base do repositório e capacidades do Data set

**Files:** Create `packages/api/src/repo/db.ts` (`inPlaceholders`, `capabilities`), `packages/api/src/repo/lists.ts`; Modify `src/app.ts` (setNotFoundHandler), `src/datasets/reader.ts` (o reader ganha `pool`); Test `tests/repo/base.test.ts`

**Interfaces (Produces):**
- `type ListInfo = { idx: number; name: string; label: string; rowCount: number; isItem: boolean; grp: string | null; fields: string[]; types: string[] }`
- `class DatasetRepo { constructor(pool: Pool); lists(): Promise<Map<number, ListInfo>>; listIdx(name: string): Promise<number | null>; record(list: number, id: number): Promise<{ id: number; name: string; values: Map<string, FieldValue> } | null>; records(list: number | null, ids: number[]): Promise<Map<number, { name: string; values: Map<string, FieldValue> }>>; caps(): Promise<{ natural: boolean; addonTable: boolean; refineColumn: boolean }>; itemsById(ids): Promise<Map<number, ItemRef & { list; grade; reqLevel }>>; recordRef(list, id, name): Promise<RecordRef>; tasksById(ids): Promise<Map<number, QuestRef & { parent; root }>>; addonTexts(ids): Promise<Map<number, string>>; spawnSummary(tids: number[]): Promise<Map<number, WhereRow[]>>; where(rows: WhereRow[] | undefined, max: number): Where }`
- `inPlaceholders(n: number): string` (`?,?,?`)

- [ ] Testes com pool falso (consultas gravadas) para `inPlaceholders`, cache de `lists()`, `caps()` lida uma vez, `RecordRef.kind` por nome da lista, e `where()` (1 ponto → `at`, vários → `points`, mais de `max` mapas → `more`). Implementar; commit.

### Task 2: Lista de itens e árvore

**Files:** Create `src/repo/items.ts`, `src/routes/items.routes.ts`; Test `tests/repo/items.test.ts`, `tests/parity/items.parity.test.ts`

**Interfaces:** `GET /:ds/items/tree?g` → `{ group: { key, label }, lists: { idx, name, label, count, majors: { id: number /* -1 = sem tipo */, name: string, count, subs: { id, name, count }[] }[] }[] }`; `GET /:ds/items?g&l&maj&sub&page&sort&dir` → `Page<ItemRef & { list; listName; listLabel; typeName: string | null; grade; reqLevel }>`; grupo inválido → 404 `entity: 'group'`. Ordem padrão `COALESCE(req_level, grade, 0), grade, name, id`; colunas `name|type|lv|grade|id`.

- [ ] Testes de rota com repo falso (validação zod de `page`, `sort`, `dir`; Review Focus 4 e 5) e paridade (ids e ordem da página 1 de `g=weapons` e de `sort=lv&dir=desc&page=2`, total e contagens da árvore) contra `parity/reference/items.*.json` extraído do PHP. Commit.

### Task 3: Detalhe do item

**Files:** Create `src/repo/item.ts`, `src/routes/item.routes.ts`; Test `tests/repo/item.test.ts`, `tests/parity/item.parity.test.ts`

**Interfaces:** `GET /:ds/items/:id` → `{ item: ItemRef & { list: { idx, name, label }, majorName, subName, reqLevel, grade, price, shopPrice, pile, descr }, classes: { all: boolean; ids: number[] } | null, sets: { set: RecordRef; pieces: (ItemRef | { id: number; missing: true })[]; bonus: { pieces; addons: AddonRef[] }[] }[], startsQuests: { total; rows: { id; quest: QuestRef | null; prob: number | null }[] }, stats: ItemStats | null, addons: (AddonLayout com textos) | null, refine: { addon: AddonRef; levels: string[] } | null, questRewards: { total; rows: { quest: QuestRef; kind: 'award' | 'award_fail' | 'pq_award'; amount; prob: number | null }[] }, questUses: { total; rows: { quest: QuestRef; kind; amount; monster: RecordRef | null; prob: number | null }[] }, droppedBy: { total; rows: { monster: RecordRef; level: number | null; prob; where: Where }[] }, harvestedFrom: { rows: { resource: RecordRef; level; prob; where: Where }[] }, craftedWith: { recipe: RecordRef; prob: number | null; materials: { id; item: ItemRef | null; amount }[]; fee: number | null; npcs: { total; rows: { npc: RecordRef; where: Where }[] } }[], usedIn: { total; rows: { recipe: RecordRef; makes: { id; item: ItemRef | null }[]; needed: number }[] }, soldBy: { shop: RecordRef; npcs: { npc: RecordRef; where: Where }[] }[], decomposesInto: { id; item: ItemRef | null; amount }[], obtainedByDecomposing: { total; rows: { id; item: ItemRef | null; amount }[] }, toolFor: RecordRef[], fields: FieldsTable }`
- `FieldsTable = { listName, total, rows: { field: string; kind: 'classMask' | 'addon' | 'item' | 'number' | 'text'; value: string | number; classes?: { all; ids }; addon?: AddonRef; item?: ItemRef }[] }` (esconde 0, 0.0, '' e null; float com até 6 casas sem zeros à direita, em `value` como texto, como o PHP)
- `GET /:ds/meta` ganha `classes: { id, dbName }[]`.

- [ ] Testes com repo falso para a montagem de cada painel (limites e totais) e paridade nos 7 itens de referência (cabeçalho; ids e chances de cada painel; materiais; NPCs; ids da tabela de campos). Commit.

### Task 4: Busca e registro genérico

**Files:** Create `src/repo/search.ts`, `src/repo/record.ts`, routes; Test `tests/repo/search.test.ts`, `tests/parity/search.parity.test.ts`

**Interfaces:** `GET /:ds/search?q&page&sort&dir` → `{ redirect: { kind: 'item' | 'quest'; id } } | { items: Page<ItemRef & { listLabel; listName; grade; reqLevel }>, quests: { rows: (QuestRef & { step: boolean })[]; more: boolean }, records: { rows: RecordRef[]; more: boolean } }`; `GET /:ds/records/:list/:id` → `{ redirect: { kind; id } } | { record: RecordRef & { listLabel }, addonText: { type: number; text: string | null } | null, addons: AddonLayout com textos | null, set: (como sets[0]) | null, relations: { rel: 'drop' | 'mine' | 'recipe_out' | 'recipe_in' | 'sell' | 'decompose'; rows: { id; item: ItemRef | null; amount; prob: number | null }[] }[], fields: FieldsTable }`

- [ ] Testes (Review Focus 2 e 3, redirecionamentos) e paridade das 4 buscas de referência. Commit.

### Task 5: Web — componentes e lista de itens

**Files:** Create `src/ui/ItemLink.tsx` (chip escuro `.item-name-tip` com ícone e cor), `RecordLink.tsx` (rota pelo `kind`), `QuestLink.tsx`, `ClassChips.tsx`, `Pager.tsx`, `SortHeader.tsx`, `WhereText.tsx`, `GameText.tsx`, `FieldsTable.tsx`; `src/screens/ItemsScreen.tsx`; `src/i18n/domain.ts` ganha `listLabel`, `statLabel`, `className`; rotas `itens` (search `g,l,maj,sub,page,sort,dir`), placeholders `monstros/$id`, `npcs/$id`, `recursos/$id`, `receitas/$id`, `quests/$id`; `vite.config.ts` com `VITE_API_TARGET`. Test `tests/items.test.tsx`, `tests/components.test.tsx`

- [ ] Testes: árvore com contagens e item ativo; cabeçalho ordenável (`aria-sort`, 1º clique asc, 2º desc, volta para a página 1); pager ("página 2 de 53 · 2.611 no total"); grupo inválido volta para a home. Commit.

### Task 6: Web — detalhe do item, busca e registro

**Files:** Create `src/screens/ItemScreen.tsx` (cabeçalho tipo tooltip; abas Stats/Addons/Refino/Conjunto como `.seg` acessível; painéis), `SearchScreen.tsx`, `RecordScreen.tsx`; rotas `itens/$id`, `busca`, `registros/$list/$id`. Test `tests/item.test.tsx`, `tests/search.test.tsx`

- [ ] Testes com MSW: painéis aparecem só com dados; "mostrando 300 de N"; abas com teclado; busca numérica navega para o item ou a quest; registro de monstro redireciona para `monstros/$id`. Verificação manual no navegador contra o PHP nos itens de referência. Commit.

## Pronto quando

Paridade dos itens, da lista e das buscas de referência passando; `pnpm test`, `lint`, `i18n:check` limpos; revisão final e merge na `main`.
