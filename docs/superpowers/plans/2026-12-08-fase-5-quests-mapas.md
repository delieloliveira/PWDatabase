# Fase 5 — Quests e mapas: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lista e página de Quests e lista e página de Mapas, com os mesmos dados do PHP; o mapa sem imagem mostra a grade, como o PHP.

**Architecture:** Mesmo desenho das fases 3 e 4: `packages/api/src/repo/{quests,maps}.ts` portam `site/pages/{quests,quest,maps,map}.php`; rotas com schema zod; paridade contra referências extraídas do HTML do PHP; telas no web com os componentes existentes (`MiniMap`, `Pager`, `SortHeader`, `GameText`, `QuestLink`, `ItemLink`, `RecordLink`, `WhereText`).

**Spec:** `docs/MIGRACAO_NODE.md` §3 (quests, quest, maps, map), §13 (índice `list_cover`).

## Global Constraints

- Tudo das fases 3 e 4 vale (limites, placeholders, `pool.query`, códigos de erro, Lingui).
- Lista de quests: `parent >= 0` com `all=1` e `parent = 0` sem ele (o índice `list_cover`); faixas `1-9 … 90-99, 100-105, 106-150` (12); `q` em `name_plain`; ordem padrão `t.lvl_min = 0, t.lvl_min, t.name_plain, t.id`.
- Quest: cadeia de ancestrais até 20 níveis; "segue" até 50; "desbloqueia" até 100 (a tela mostra 30 e "…"); itens que iniciam até 40; recompensas agrupadas variante → nível → grupo, com chance só em grupo aleatório; diálogos (`talk`) e configurações (`props`) recolhidos; textos com `GameText`. Tempo limite em `H:MM:SS`.
- Mapas: `world` primeiro, depois por nome; contagem de monstros, NPCs e recursos distintos por mapa. Página do mapa: abas `mon|npc|res` (padrão `mon`), linhas com nome primeiro, depois nível e nome; no máximo 2.500 pontos no minimapa, por amostragem uniforme `points[floor(i * n / 2500)]`. Mapa desconhecido → 404 (o web volta para a lista).
- Sem imagens de mapa no pacote atual: o minimapa desenha a grade; quando houver `map.image`, usa `/mapimg/<ds>/<imagem>` (já implementado).

## Review Focus

1. Quest sem nome (`name_plain` vazio): título "Quest #id".
2. Quest com recompensas aleatórias em vários grupos e variantes: rótulos e chances certos.
3. Mapa com mais de 2.500 pontos: amostragem igual à do PHP, sem travar.
4. Aba inválida (`t=xyz`): aba de monstros.
5. Quest com `talk`/`props` vazios ou inválidos: painéis somem, sem erro.

---

### Task 1: Quests (API) — lista, detalhe e rotas, com paridade
### Task 2: Mapas (API) — lista, detalhe com amostragem e rotas, com paridade
### Task 3: Web — telas de quests e mapas, rotas `quests`, `quests/$id`, `mapas`, `mapas/$path`; testes com fixtures reais; verificação no navegador

## Pronto quando

Paridade das listas e páginas de referência; `pnpm test` (com `PWDB_TEST_DB=1`), `lint`, `i18n:check` limpos; revisão final e merge na `main`.
