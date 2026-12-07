# Fase 4 — Monstros, NPCs, recursos e receitas: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As listas (com filtros e ordenação) e as páginas de detalhe de Monstros, NPCs, Recursos e Receitas, com o painel de localizações e o minimapa, com os mesmos dados do PHP.

**Architecture:** Mesmo desenho da fase 3: um módulo por entidade em `packages/api/src/repo/` (porte de `site/pages/{mobs,mob,npcs,npc,mines,mine,recipes,recipe}.php` e de `render_locations`/`minimap` de `spawns.php`), rotas com schema zod, paridade contra referências extraídas do HTML do PHP, telas no web com os componentes da fase 3.

**Tech Stack:** o das fases 1–3.

**Spec:** `docs/MIGRACAO_NODE.md` §3 (mobs, mob, npcs, npc, mines, mine, recipes, recipe), §4 (serviços do NPC, coordenadas, minimapa, whereText, respawn, quests de NPC/monstro), §7, §11.

## Global Constraints

- Tudo da fase 3 vale (limites, placeholders, `pool.query`, códigos de erro, Lingui, porta 3001 / Vite 5174).
- Filtros na URL: monstros `q, lv, t, all`; NPCs `q, m, all`; recursos `q, t, all`; receitas `q, maj, sub, all` (trocar `maj` limpa `sub`). Padrão: só o que tem spawn (monstros, NPCs com nome, recursos com nome) e só receitas que algum NPC oferece.
- Faixas de nível dos monstros: `1-9 … 100-109, 110-150, 151-999` (13).
- Localizações: até 60 pontos por mapa na tabela, com "+N"; coordenadas, contagem, respawn (`respawn()` do web), nota (gatilho de evento #N, "desligado no início", "não nasce no início", área L×A).
- Minimapa: SVG com norte para cima; raio = max(w, h) / (pontos > 300 ? 260 : 120); elipses `max(r, |ext|/20)`; grade de 100 (largura > 300) ou 50 sem imagem; imagem `mapimg/<ds>/<img>` quando houver. A API devolve os pontos já em coordenadas de exibição e os limites; o web só desenha.
- Serviços do NPC (§4): campo `*service*` sem `combined`, valor > 0 → lista `NPC_<CORE>_SERVICE`, senão a primeira lista `*_SERVICE` que tem o id; páginas `pages_N_page_title` com `pages_N_goods_M_id` ou `pages_N_id_goods_M`; serviço MAKE/PRODUCE com páginas = receitas → itens; `id_skills_N` = habilidades ensinadas.
- Quests de NPC (inicia/conclui, direto e pelos serviços de quest) e de monstro (kill, contrib, event_monster, summon), ordenadas por nível e id, 300 linhas.

## Review Focus

1. Monstro sem spawn (só com `all=1`): página sem painel de localização, com a nota "não está em nenhum mapa".
2. Serviço do NPC cuja lista `NPC_<CORE>_SERVICE` não existe: cai na primeira lista `*_SERVICE` que tem o id.
3. Receita com várias saídas (chances) e com upgrade: rótulos e chances certos.
4. Filtro de tipo com valor que não existe: lista vazia, não erro.
5. Mapa com mais de 300 pontos: raio menor; nada de travar o navegador.

## Referências de paridade

Escolher por SQL no início da Task 1 (gravar no ledger): um monstro com skills por HP e drops, um monstro agressivo sem spawn, um NPC com loja e serviço de criação e quests, um recurso com invocação e "deixado por", uma receita com várias saídas, uma com upgrade. Listas: `mobs` padrão, `mobs?lv=30-39&sort=hp&dir=desc`, `npcs?m=<mapa>`, `mines?q=<item>`, `recipes?maj=<tipo>&sort=lv`.

---

### Task 1: Localizações e minimapa (API) + referências

`src/repo/locations.ts`: `locations(repo, tid): { total; maps: { path; name; points: { x; y; h; num; refresh; ctrl; ctrlName; activeAtStart; initGen; extX; extZ; tid }[]; shown; bounds: [x0,y0,x1,y1]; image: string | null; radius }[] } | { total: 0; anyMap: boolean }`, porte de `render_locations` + `minimap` (ordem `map = 'world' DESC, map, area`). Golden do PHP para `map_bounds`/raio já existe (fase 2); paridade da tabela de localizações (posição, contagem, respawn) em 2 monstros.

### Task 2: Monstros

`src/repo/monsters.ts`: `monsterPage(repo, q)` e `monsterDetail(repo, id)` (stats por nome de campo, drops com chances somadas, `drop_times` e `probability_drop_numN`, skills normal/morte/abaixo de X% de HP com nomes de `skill`, ovo, recurso deixado, invocação, NPCs que usam, quests, localizações, campos); `GET /:ds/monsters`, `/:ds/monsters/:id`, `/:ds/filters/monster-types`. Paridade nas duas listas e nos monstros de referência.

### Task 3: NPCs

`src/repo/npcs.ts`: `npcPage`, `npcDetail` (saudação, "baseado no monstro", serviços com páginas e itens/receitas e habilidades, quests que inicia e conclui, localizações, campos); `GET /:ds/npcs`, `/:ds/npcs/:id`, `/:ds/filters/maps`. Paridade.

### Task 4: Recursos e receitas

`src/repo/resources.ts`, `src/repo/recipes.ts`: listas e detalhes (rende, ferramenta, quantidade por coleta, invocações, "deixado por", quests; receita: faz com chances, materiais e upgrade, NPCs com onde ficam, até 60); `GET /:ds/resources(/:id)`, `/:ds/recipes(/:id)`, `/:ds/filters/resource-types`, `/:ds/filters/recipe-types?maj`. Paridade.

### Task 5: Web — componentes de localização e listas

`ui/Locations.tsx` (painel por mapa: minimapa + tabela), `ui/MiniMap.tsx` (SVG); telas `MonstersScreen`, `NpcsScreen`, `ResourcesScreen`, `RecipesScreen` com `.filter-bar`, filtros na URL e `SortHeader`/`Pager`. Testes com MSW (filtros mudam a URL e voltam para a página 1; `maj` limpa `sub`).

### Task 6: Web — páginas de detalhe

`MonsterScreen`, `NpcScreen`, `ResourceScreen`, `RecipeScreen`; rotas `monstros/$id`, `npcs/$id`, `recursos/$id`, `receitas/$id` saem do placeholder. Testes com fixtures reais; verificação no navegador contra o PHP.

## Pronto quando

Paridade de listas e detalhes de referência; `pnpm test` (com `PWDB_TEST_DB=1`), `lint`, `i18n:check` limpos; revisão final e merge na `main`.
