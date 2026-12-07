# Fase 2 — Regras do domínio: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As regras da seção 4 do `MIGRACAO_NODE.md` como funções puras em TypeScript, com a saída igual à do PHP, provada por arquivos de referência gerados pelo próprio PHP.

**Architecture:** Cada regra mora num pacote só. Na API (`packages/api/src/domain/`) ficam as regras que calculam valores ou dependem de dados (classificação de campos, addons, conjunto, stats, classes, coordenadas, drops, ordenação e seções de quests). No web (`packages/web/src/game/`) fica só a apresentação: porcentagem, faixa de nível, respawn, texto do jogo com o clareamento de cor. As referências ("golden") são geradas executando as funções do PHP no contêiner `docker-web-1` e ficam versionadas em `tests/golden/`.

**Tech Stack:** TypeScript, Vitest; PHP 8.3 do contêiner do site antigo só para gerar as referências.

**Spec:** `docs/MIGRACAO_NODE.md` §4 e §10 (fase 2), `GLOSSARY.md`.

## Global Constraints

- O PHP é a referência: onde a spec e o PHP divergem (ex.: ⌊⌋ vs truncamento nas coordenadas), vale o PHP.
- `is_int` do PHP depende do texto do JSON (`1.0` é float). O TS lê `el_record.data` com `JSON.parse` + reviver usando `context.source`, nunca `Number.isInteger`.
- Nenhum texto de interface na API: as regras devolvem códigos e números.
- Referências geradas por `packages/api/tests/golden/generate.sh` (requer `docker-web-1` no ar) e commitadas; os testes só leem os JSON.

## Review Focus

1. Campo float com valor inteiro no JSON (`2.0` vs `2`): ligar a item só quando o PHP liga. → teste na Task 1.
2. Coordenadas negativas abaixo de -4000/-5500 (truncamento para zero, não chão). → golden na Task 5.
3. Porcentagens nos limites de arredondamento (0,005; 0,00995; 1,0). → golden na Task 6.
4. Equipamento em que `addons` == `rands` (rótulo único "ao dropar ou criar"). → golden na Task 2.
5. Arma sem `WEAPON_SUB_TYPE` correspondente (sem taxa de ataque, sem erro). → teste na Task 3.

---

### Task 1: Leitura de registros e classificação de campos

**Files:** Create `packages/api/src/domain/record.ts`, `packages/api/src/domain/fields.ts`, `packages/api/tests/golden/generate.sh`, `packages/api/tests/golden/php/fields.php`, `packages/api/tests/golden/fields.json`; Test `packages/api/tests/domain/fields.test.ts`

**Interfaces (Produces):**
- `type FieldValue = { int: true; value: number } | { int: false; value: number | string | null }` (int: o que o PHP vê como `is_int`)
- `parseRecordData(json: string): FieldValue[]`
- `combineRecord(fields: string[], data: FieldValue[]): Map<string, FieldValue>` (como `array_combine`)
- `fieldIsAddon(f: string): boolean`, `fieldMayBeItem(f: string): boolean`, `fieldIsClassMask(f: string): boolean`

- [ ] Gerar `fields.json` com `{ "<campo>": "aic" }` (a=addon, i=item, c=classMask, letra ou `-`) para os ~14.272 nomes distintos de `el_list.fields`.
- [ ] Testes: os três classificadores batem com o golden em 100% dos nomes; `parseRecordData('[1, 1.0, 0.5, "x", null]')` → ints `[true, false, false, false, false]`.
- [ ] Implementar portando as regex e a heurística de tokens de `fields.php` linha a linha.
- [ ] Commit `feat(api): leitura de registros e classificação de campos`.

### Task 2: Addons, refino e conjunto

**Files:** Create `packages/api/src/domain/addons.ts`, `packages/api/src/domain/suite.ts`, `packages/api/tests/golden/php/addons.php`, `addons.json`; Test `packages/api/tests/domain/addons.test.ts`

**Interfaces (Produces):**
- `type AddonGroupKind = 'drop' | 'craft' | 'dropOrCraft' | 'unique' | 'addons'`
- `addonLayout(v: Map<string, FieldValue>, withRefine: boolean): AddonLayout | null` com `AddonLayout = { counts: { n: number; prob: number }[]; groups: { kind: AddonGroupKind; uniqueProb: number | null; entries: { id: number; prob: number | null }[] }[]; singles: { field: string; slot: 'weapon' | 'armor' | 'decoration' | 'refine' | null; id: number; descText: string | null }[]; ids: number[] }`
- `suiteLayout(v: Map<string, FieldValue>): { pieces: number[]; bonus: { pieces: number; addonIds: number[] }[] } | null`

- [ ] Golden: o PHP roda `addons_html` (com e sem refino) e `suite_html` para uma amostra de registros (equipamentos das 3 listas, pedras, `SUITE_ESSENCE`); o script extrai do HTML a estrutura (títulos, ids dos links, porcentagens) e grava JSON.
- [ ] Testes: para cada registro da amostra, a estrutura do TS (convertida por um mapeador de teste para o mesmo formato) é igual à do PHP.
- [ ] Implementar; commit `feat(api): layout de addons e conjunto`.

### Task 3: Stats de equipamento

**Files:** Create `packages/api/src/domain/stats.ts`, `packages/api/tests/golden/php/stats.php`, `stats.json`; Test `packages/api/tests/domain/stats.test.ts`

**Interfaces (Produces):**
- `type StatKey = 'type' | 'attackRate' | 'weakRange' | 'attackRange' | 'physicalAttack' | 'magicAttack' | 'physicalDefense' | 'resistMetal' | 'resistWood' | 'resistWater' | 'resistFire' | 'resistEarth' | 'hp' | 'mp' | 'evasion' | 'durability'`
- `type Stat = { key: StatKey; low?: number; high?: number; highMax?: number; bonus?: boolean; value?: number; mode?: 'ranged' | 'melee' }`
- `itemStats(v: Map<string, FieldValue>, subType: { attackSpeed: number; attackShortRange: number } | null): { stats: Stat[]; requirements: { key: 'strength' | 'dexterity' | 'magic' | 'vitality' | 'reputation'; value: number }[]; sockets: { when: 'craft' | 'drop'; options: { sockets: number; prob: number }[] }[] }`

- [ ] Golden: `stats_html` para 5 itens de cada lista de item (mais armas sem subtipo), com as linhas `rótulo → texto` extraídas do HTML.
- [ ] Testes: um formatador **de teste** converte a saída do TS para o texto em inglês do PHP; igualdade exata linha a linha. Arma com `id_sub_type` inexistente → sem `attackRate`, sem erro.
- [ ] Implementar; commit `feat(api): stats de equipamento`.

### Task 4: Classes, drops, seções de quests e ordenação

**Files:** Create `packages/api/src/domain/classes.ts`, `drops.ts`, `quests.ts`, `sort.ts`; Test `packages/api/tests/domain/misc.test.ts`

**Interfaces (Produces):**
- `classIdsFromConfig(rows: { name: string; classId: number }[]): { id: number; dbName: string }[]` (ids 0–31; vazio → classes 0–7)
- `classesOfMask(mask: number, all: number[]): { all: boolean; ids: number[] }`
- `sumDrops<T extends { srcList: number; srcId: number; prob: number }>(rows: T[]): T[]` (soma por origem, ordem decrescente de chance, estável)
- `sortQuests<T extends { lvlMin: number; id: number }>(qs: T[]): T[]`
- `type SortColumn = { sql: string | string[]; blank?: string; numeric?: boolean }`; `orderBy(cols: Record<string, SortColumn>, sort: string | undefined, dir: 'asc' | 'desc', fallback: string, tie: string, natural: boolean): string` (chave desconhecida → `fallback`); `sortName(col: string): SortColumn` (com U+3000 literal)

- [ ] Testes com casos do PHP (`sort_sql`, `class_chips`, soma de drops); implementar; commit `feat(api): classes, drops, quests e ordenação`.

### Task 5: Coordenadas e mapa (API)

**Files:** Create `packages/api/src/domain/coords.ts`, `tests/golden/php/coords.php`, `coords.json`; Test `tests/domain/coords.test.ts`

**Interfaces (Produces):** `showX(x: number): number`, `showY(z: number): number`, `showHeight(y: number): number`, `mapBounds(map: { rows: number; cols: number } | null, points: { x: number; z: number }[]): [number, number, number, number]`

- [ ] Golden com x/z em -4010, -4000, -3999.5, 0, 12345.9 e alturas com .5; implementar com `Math.trunc`; commit `feat(api): coordenadas do jogo`.

### Task 6: Apresentação no web

**Files:** Create `packages/web/src/game/format.ts`, `packages/web/src/game/gameText.ts` (copiado do pw-api + `readableColor`), `packages/web/tests/golden/helpers.json` (gerado pelo mesmo `generate.sh`); Test `packages/web/tests/game-format.test.ts`

**Interfaces (Produces):** `formatChance(p: number, locale: Locale): string` (2 casas se ≥ 1%, senão 4, sem zeros à direita), `levelRange(min: number, max: number): string`, `respawn(sec: number): { value: number; unit: 's' | 'min' | 'h' } | null`, `readableColor(hex: string): string`, `parseGameText(text: string, opts?: { readable?: boolean })`

- [ ] Golden de `pct`, `levels`, `respawn_text` e `readable_color`; testes comparam (com `pt-BR` trocando só o separador decimal); implementar; commit `feat(web): formatação do jogo`.

## Pronto quando

Todos os golden batem (`pnpm test`), lint e `i18n:check` limpos, revisão final feita e merge na `main`.
