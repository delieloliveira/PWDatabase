# Fase 6 — Acabamento: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar o site pronto para o público: links antigos do PHP funcionando, cache HTTP, estados de carregamento/erro/não encontrado consistentes, acessibilidade conferida e as pendências menores das fases 1–5 resolvidas.

**Spec:** `docs/MIGRACAO_NODE.md` §7 (cache), §8.3 (compatibilidade), §10 fase 6, §9.2 (ICU), §13.

## Global Constraints

- Tudo das fases anteriores vale. Cada correção nasce de um teste que falha.
- Cache: `Cache-Control: public, max-age=300` e `ETag` = `"<ds>:<meta.imported_at>"` nas rotas de conteúdo de um Data set; `If-None-Match` igual → 304 sem corpo. `/datasets` também com cache (ETag de todos os Data sets).
- Links antigos: `/index.php?…` e `/pwdb/index.php?…` (e `/?p=…`, `/pwdb/?p=…`) → rota nova em pt-BR; `ds` desconhecido ou ausente → Versão padrão; `p` desconhecido → home. Mapa de `p`: home, items(g,l,maj,sub,pg,sort,dir), item(id), search(q,pg,sort,dir), rec(l,id), mobs/mob, npcs/npc, mines/mine, recipes/recipe, quests/quest, maps/map(m,t).
- Ids inválidos na URL (não inteiros ou negativos): "não encontrado" na hora, sem chamar a API; a API não é repetida em 400.
- Texto de interface só no catálogo, com plural ICU onde houver número.

## Review Focus

1. Link antigo com `ds` de outra Versão e `pg`/`sort`/`dir`: chega na mesma lista, mesma página e ordem.
2. ETag muda quando o Data set é reimportado (outro `imported_at`) e não vaza entre Data sets.
3. `?q=` digitado à mão (`1e1`, `true`, `[1]`): busca pelo texto cru.
4. Texto de filtro com mais de 200 caracteres: 400 com código, e a tela mostra o aviso, não a lista inteira.
5. Foco visível e contraste AA dos tokens do tema.

---

### Task 1: API — cache HTTP, limites de texto, erros distintos, contagem das abas do mapa
`src/app.ts` (hook `onSend` com Cache-Control/ETag/304 por `:ds`), `items.routes.ts` (`read()` só converte erro do banco — objeto com `code`/`errno` do mysql2 — em DATABASE_ERROR; o resto vira INTERNAL_ERROR), schemas de texto com `max(200)` sem `catch` (400 `BAD_REQUEST`), `maps.ts` (contagem das abas com `COUNT`, comentário da ordem dos pontos), teste de `countOptional`.

### Task 2: Web — links antigos, 404 e ids inválidos
Rota `index.php` e `pwdb/*` com `beforeLoad` que traduz os parâmetros e redireciona; `notFoundComponent` com título; `useDetailId()` comum às telas de detalhe; sem retry em `BAD_REQUEST`; prefixo inválido que é uma Versão conhecida (`/pw155/foo`) → não encontrado; redirect de idioma mantém o `#hash`.

### Task 3: Web — busca na URL e estados de carregamento
`parseSearch`/`stringifySearch` do router com texto cru (sem JSON); `placeholderData: keepPreviousData` nas listas e no mapa; `aria-busy` e "Carregando…" nas listas; busca além da última página mostra o pager; aviso quando a API recusa o filtro; aba do item volta para a primeira ao trocar de item; aviso quando só a árvore de itens falha.

### Task 4: Web — textos, plurais e links
Plurais (home "0 mapa", "passos", "título(s)", localizações), unidades no catálogo, "+N a mais", rodapé numa mensagem ICU e data inválida, `QuestLink` sem quest → texto apagado, título do serviço do NPC com link, `?t=` desconhecido aparece no select, nota "tipo N sem texto" no addon, dica da próxima ordem no cabeçalho ordenável.

### Task 5: Acessibilidade
`axe-core` nos testes do web (home, lista, item, monstro, quest, mapa) sem violações; teste de contraste dos tokens do Cubo do Destino (texto e acento sobre fundo/superfície ≥ 4,5:1, texto apagado ≥ 4,5:1); foco visível (`:focus-visible`) em links, botões, abas e campos.

### Task 6: Higiene do repositório
`tsconfig.tsbuildinfo` fora do git; `docker-compose.dev.yml` exige `PWDB_SQL_DIR`; testes de data com fuso fixo (`TZ=America/Sao_Paulo`); golden do web copiado para `packages/web/tests/golden`.

## Pronto quando

Testes, lint e `i18n:check` limpos; axe sem violações nas telas principais; revisão final e merge na `main`.
