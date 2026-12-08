# Migração do Private PW Database: PHP → Node.js + design system do pw-api

Data: 07/12/2026 · Escopo: a pasta `site\` (PHP, cerca de 2.800 linhas) deste pacote. O importador (PW Database Builder, que gera `sql\pwdb_<set>.sql`) **fica fora do escopo** e continua igual.

> **Como ler este documento.** As seções 1 a 4 descrevem **o que existe hoje** e foram levantadas lendo o código (`site\index.php`, `site\inc\*.php`, `site\pages\*.php`, `site\assets\*`) e o dump `sql\pwdb_pw155.sql`. As seções 5 em diante são o **plano**. Todas as decisões foram tomadas em 07/12/2026 e as que pesam estão registradas em `docs/adr/` (0001 a 0005). Os termos do domínio estão em `GLOSSARY.md`.

---

## Sumário

1. [Visão geral do sistema atual](#1-visão-geral-do-sistema-atual)
2. [Modelo de dados (MariaDB)](#2-modelo-de-dados-mariadb)
3. [Inventário das páginas](#3-inventário-das-páginas)
4. [Regras de domínio a portar](#4-regras-de-domínio-a-portar)
5. [Stack proposta](#5-stack-proposta)
6. [Decisões](#6-decisões)
7. [API proposta](#7-api-proposta)
8. [Frontend e design system](#8-frontend-e-design-system)
9. [Idiomas (i18n)](#9-idiomas-i18n)
10. [Plano em fases](#10-plano-em-fases)
11. [Testes de paridade](#11-testes-de-paridade)
12. [Deploy](#12-deploy)
13. [Riscos e armadilhas](#13-riscos-e-armadilhas)

---

## 1. Visão geral do sistema atual

| Aspecto | Hoje |
|---|---|
| Linguagem | PHP 8 (`declare(strict_types=1)`, usa `str_contains`, `str_starts_with` e `str_ends_with`) |
| Servidor | Apache 2.4; `inc\` e `pages\` bloqueados por configuração |
| Banco | MariaDB **10.5+** (usa `REGEXP_REPLACE`; usa `natural_sort_key` quando a versão é 10.7+) |
| Roteamento | Front controller único: `index.php?p=<página>`, com lista branca de 17 páginas; página desconhecida responde 404 e mostra a home |
| Renderização | Tudo no servidor (HTML montado com `echo`); o site funciona **sem JavaScript** |
| JavaScript | Só `assets\sort.js` (46 linhas): ordena no navegador as tabelas que mostram todas as linhas |
| CSS | `assets\style.css` (230 linhas), tema escuro próprio |
| Idioma da interface | Inglês. Os **dados** deste dump estão em português (nomes de itens, NPCs e quests) |
| Autenticação | Nenhuma: site público e somente leitura |
| Configuração | `pwdb-config.php`: credenciais e mapa `datasets` (`chave → {db, title}`) mais `default` |
| Erro de banco | `PDOException` vira HTTP 500 com "Database error." e é registrada no log |

### 1.1 Data sets (versões)

- Cada versão do jogo é **um banco separado**, `pwdb_<chave>` (por exemplo `pwdb_pw155`).
- O parâmetro `?ds=<chave>` escolhe o banco **em toda requisição**. Chave inválida ou ausente cai no `default`.
- O `install.sh` descobre todos os bancos `pwdb_*` e lê o título de cada um em `meta.title`.
- Todo link gerado (`url()`) carrega o `ds` atual.

### 1.2 Estrutura de arquivos

```
site/
  index.php            front controller (lista branca de páginas + tratamento de PDOException)
  inc/app.php          conexão, helpers de consulta, links, formatação, layout, ordenação, paginação
  inc/fields.php       tabela genérica de campos, addons, stats, conjuntos, refino, classes
  inc/spawns.php       mapas, coordenadas, minimapa SVG, painel de localizações
  pages/*.php          17 páginas
  assets/style.css     tema
  assets/sort.js       ordenação no cliente
  assets/noicon.svg    ícone padrão
  icons/<ds>/<n>.png   um PNG por ícone (6.350 no pw155)
  mapimg/<ds>/<img>    imagens dos mapas (não vieram neste pacote: 0 de 70)
```

---

## 2. Modelo de dados (MariaDB)

Esquema extraído do dump. Todas as tabelas são InnoDB, `utf8mb4`.

### 2.1 Tabelas genéricas (elements.data)

| Tabela | Colunas | Papel |
|---|---|---|
| `meta` | `k`, `v` | Metadados da importação: `name`, `title`, `elements_version`, `elements_cfg`, `tasks_version`, `imported_at`… (o rodapé mostra esses valores) |
| `grp` | `key`, `label`, `ord` | Grupos de itens do menu (Weapons, Armor… 14 grupos) |
| `el_list` | `idx`, `name`, `label`, `row_count`, `is_item`, `grp`, `fields` (JSON), `types` (JSON) | As 214 listas do `elements.data`. `fields` e `types` são arrays JSON paralelos |
| `el_record` | `list`, `pos`, `id`, `name`, `data` (JSON) | **Todo** registro de toda lista. `data` é um **array JSON posicional**: para ler, combine com `el_list.fields` (`array_combine`) |
| `type_name` | `list`, `kind` (`major`/`sub`), `id`, `name` | Nomes dos tipos e subtipos de cada lista |
| `xref` | `target`, `rel`, `src_list`, `src_id`, `field`, `amount`, `prob` | Grafo de referências cruzadas (ver 2.3) |

### 2.2 Tabelas de resumo (desnormalizadas pelo importador)

| Tabela | Colunas principais | Usada em |
|---|---|---|
| `item` | `id`, `list`, `pos`, `name`, `icon`, `color`, `grp`, `major`, `sub`, `grade`, `req_level`, `price`, `shop_price`, `pile`, `descr` | Listas, busca, links de item |
| `mob` | `id`, `name`, `level`, `show_level`, `type`, `life`, `exp`, `sp`, `money_avg`, `aggressive`, `type_name` | Lista de monstros |
| `npc` | `id`, `name`, `type`, `type_name` | Lista de NPCs |
| `mine` | `id`, `name`, `type`, `level`, `level_required`, `tool`, `time_min`, `time_max`, `exp`, `sp`, `type_name` | Lista de recursos |
| `recipe` | `id`, `name`, `major`, `sub`, `level`, `skill`, `skill_level`, `price`, `num`, `major_name`, `sub_name` | Lista de receitas |
| `skill` | `id`, `name` | Nomes de habilidades (vêm do `skillstr.txt`) |
| `addon` | `id`, `type`, `text`, `refine` (JSON) | Texto do addon como o cliente mostra ("HP +350"); `refine` traz o bônus por nível de refino. **Pode não existir em data sets antigos** |

### 2.3 Quests (tasks.data) e mapas (npcgen.data)

| Tabela | Colunas | Observação |
|---|---|---|
| `task` | `id`, `name` (com códigos de cor), `name_plain`, `parent`, `root`, `depth`, `ord`, `type`, `lvl_min`, `lvl_max`, `delv_npc`, `award_npc`, `time_limit`, `sub_count`, `gold`, `exp`, `sp`, `rep`, `next_task`, `descr`, `ok_text`, `no_text`, `tribute`, `talk` (JSON), `props` (JSON) | Índice de cobertura `list_cover` (ver 12) |
| `task_ref` | `task`, `kind`, `ref`, `amount`, `prob`, `extra`, `pool`, `rnd`, `variant` | Ligações das quests |
| `map` | `path`, `name`, `rows_`, `cols_`, `npcgen_version`, `spawns`, `image`, `img_w`, `img_h`, `tile_rows`, `tile_cols` | 70 mapas |
| `spawn` | `map`, `kind`, `area`, `slot`, `tid`, `num`, `refresh`, `x`, `y`, `z`, `ext_x`, `ext_z`, `type`, `npc_type`, `ctrl`, `init_gen`, `auto_revive`, `max_num` | 60.768 pontos de spawn |
| `spawn_ctrl` | `map`, `id`, `ctrl_id`, `name`, `active_at_start`, `active_time`, `stop_time` | Controladores de evento |

**Valores de `xref.rel`** (do `build.log`): `drop`, `mine`, `mine_tool`, `recipe_out`, `recipe_in`, `recipe_upgrade`, `sell`, `make_recipe`, `task_out`, `task_in`, `monster_mine`, `npc_monster`, `npc_service`, `decompose`, `suite`, `item_task`.

**Valores de `task_ref.kind`** (do `build.log` e do código): `award`, `award_fail`, `pq_award`, `pq_award_fail`, `award_npc`, `delv_npc`, `want_item`, `prem_item`, `given`, `kill`, `kill_item`, `pk_item`, `contrib`, `summon`, `event_monster`, `event_mine`, `prem_task`, `mutex_task`, `next`, `title`, `prem_title`.

**Valores de `task_ref.variant`**: `base`, `ratio`, `items`, `event`, `carrier`. Os rótulos correspondentes estão em `pages\quest.php`.

### 2.4 Listas consultadas pelo nome

O código **nunca** fixa índices de lista: procura pelo nome com `list_idx()`. Nomes usados: `MONSTER_ESSENCE`, `NPC_ESSENCE`, `MINE_ESSENCE`, `RECIPE_ESSENCE`, `NPC_MAKE_SERVICE`, `NPC_SELL_SERVICE`, `EQUIPMENT_ADDON`, `WEAPON_SUB_TYPE`, `SUITE_ESSENCE`, `CHARRACTER_CLASS_CONFIG` (é assim mesmo, com a grafia do cfg) e qualquer lista terminada em `_SERVICE`.

---

## 3. Inventário das páginas

Parâmetros presentes em todas as páginas: `ds`. As listas paginadas usam `pg` (página), `sort` e `dir` (`asc`/`desc`), com **50 linhas por página**.

| `p=` | Parâmetros | Conteúdo | Limites e redirecionamentos |
|---|---|---|---|
| `home` | — | Busca grande; cartões por grupo de item (com contagem); cartões de Monstros, NPCs, Recursos, Receitas, Mapas e Quests (este só se houver quests) | — |
| `items` | `g`, `l`, `maj`, `sub`, `pg`, `sort`, `dir` | Árvore lateral grupo → lista → tipo → subtipo, com contagens; tabela Nome/Tipo/Nível exigido/Grade/ID; ordem padrão `COALESCE(req_level, grade, 0), grade, name, id` | Grupo inválido redireciona para a home |
| `item` | `id` | Cabeçalho tipo tooltip (ícone, nome colorido, caminho, nível, classes, grade, preço, pilha, conjunto, "inicia quest", descrição); abas Stats/Addons/Refino/Conjunto; painéis Recompensa de quest, Usado em quests, Dropado por, Coletado de, Criado com (receitas, materiais e NPCs), Usado em receitas, Vendido por, Decomposição (nos dois sentidos), Ferramenta de coleta; "All fields" | 404 se não existir; 300 linhas por painel; 3.000 `task_ref` no máximo; 40 quests iniciadas; 12 NPCs por receita; 20 NPCs por loja; 200 itens de decomposição |
| `search` | `q`, `pg`, `sort`, `dir` | Itens (paginados e ordenáveis), Quests (até 100, só na página 1) e Outros registros (até 100, `is_item = 0`) | `q` numérico: redireciona para o **item** com esse ID; se não houver, para a **quest**; se também não houver, lista os registros com esse ID |
| `rec` | `l`, `id` | Página genérica de qualquer registro: texto do addon, painel de addons/conjunto, relações de saída (`drop`, `mine`, `recipe_*`, `sell`, `decompose`), quests, localizações, All fields | Lista inválida vai para a home; registro de lista de itens vai para `item`; MONSTER, NPC, RECIPE e MINE vão para as páginas próprias; 404 se não existir |
| `mobs` | `q`, `lv`, `t`, `all`, `pg`, `sort`, `dir` | Filtros: nome, faixa de nível (13 faixas), tipo, "incluir não posicionados"; colunas Monstro (● = agressivo), Nível, HP, Exp, Tipo, Onde, ID | Padrão: só monstros com spawn |
| `mob` | `id` | Stats (nível, HP, exp, espírito, moedas, ataque, defesas por elemento, precisão, esquiva, alcance, velocidades, comportamento); links (ovo de pet, recurso deixado, invocações, NPC que usa); Drops (chances somadas por item, `drop_times`, `probability_drop_num0..7`); Skills (normal, ao morrer, abaixo de X% de HP); Quests; Localizações; All fields | 404 |
| `npcs` | `q`, `m`, `all`, `pg`, `sort`, `dir` | Filtros: nome, mapa, incluir sem nome ou não posicionados | — |
| `npc` | `id` | Saudação (`hello_msg`), "baseado no monstro", serviços; para cada serviço com páginas: itens vendidos, ou o que as receitas fazem (serviço MAKE/PRODUCE); habilidades ensinadas; quests que inicia e conclui; localizações; All fields | 404 |
| `mines` | `q` (nome do recurso **ou** do item que ele dá), `t`, `all`, `pg`, `sort`, `dir` | Ícone do principal item obtido; Nível, Ferramenta, Rende (3 primeiros), Onde | — |
| `mine` | `id` | Stats (nível, nível exigido, tempo de coleta, itens por coleta, exp, coletores simultâneos, permanente, ação); ferramenta; Rende; monstros invocados ao coletar; "deixado por" monstros; quests; localizações | 404 |
| `recipes` | `q`, `maj`, `sub`, `all`, `pg`, `sort`, `dir` | Colunas Faz, Receita, Tipo, Nível, Habilidade, Taxa, ID; `sub` só aparece depois de escolher `maj` (trocar `maj` limpa `sub`) | Padrão: só receitas que algum NPC oferece |
| `recipe` | `id` | Stats (nível, habilidade, quantidade por criação, taxa, chance de falha, tempo, exp, taxa de upgrade); Faz; Materiais (com upgrade); Criado em (NPCs e onde ficam) | 404; 60 NPCs |
| `quests` | `q`, `lv`, `all`, `pg`, `sort`, `dir` | 12 faixas de nível; incluir subquests; colunas Quest (passos), Nível, Início (NPC), Exp, Moedas, ID | — |
| `quest` | `id` | Cadeia de ancestrais; nome com cor; nível e tempo limite; Visão geral (início, item que inicia, entrega, segue, requer, exclui, próxima, desbloqueia); Objetivos; Recompensas (variante → nível → pool; aleatório com chance); Subquests; Textos; Diálogos de NPC; All settings (`props`) | 404; cadeia com até 20 níveis; desbloqueia até 100 (30 mostradas) |
| `maps` | — | Tabela de mapas (`world` primeiro), com quantidade de monstros, NPCs, recursos e spawns | — |
| `map` | `m`, `t` (`mon`/`npc`/`res`) | Abas com contagem; minimapa SVG da aba escolhida; tabela Nome/Nível/Posição/Pontos/Quantidade | Mapa inválido vai para `maps`; **no máximo 2.500 pontos** no SVG (amostragem uniforme) |

### 3.1 Layout comum (`page_head` / `page_foot`)

- Barra lateral: marca, 7 seções (Items, Monsters, NPCs, Resources, Recipes, Quests, Maps), com a seção ativa marcada por `aria-current`, e seletor de data set (troca ao mudar a opção).
- Topo: busca fixa ("Search items, monsters, NPCs, quests or ID").
- Rodapé: título do data set, versão do elements.data e cfg, versão do tasks.data e data da importação.
- `<title>`: `<título> · Private PW Database`.

### 3.2 Comportamentos de interface que precisam sobreviver

| Comportamento | Como é hoje |
|---|---|
| Ordenação no servidor | Cabeçalhos são links `?sort=&dir=`; primeiro clique ascendente, segundo descendente; `aria-sort`; volta para a página 1 |
| Ordenação no cliente | `sort.js`: tabelas sem paginação; detecta coluna numérica ("1,234", "12.5%", "×2", "#123"); vazios sempre no fim; ordenação estável; ignora tabelas com `rowspan`/`colspan` |
| Paginador | « ‹ › » e "page X of Y · N total" |
| Abas do item | Rádios + CSS (funcionam sem JS) |
| Seções recolhíveis | `<details>` ("All fields", "NPC dialogs", "All settings") |
| Lazy loading | `loading="lazy"` nos ícones |
| Links de quest | Usam o nome **sem** códigos de cor (algumas cores escuras sumiriam no tema) |

---

## 4. Regras de domínio a portar

Cada regra abaixo deve virar uma **função pura em TypeScript com teste unitário**. A coluna "Origem" indica onde está hoje.

| Regra | Origem | Detalhes |
|---|---|---|
| `fieldIsAddon(f)` | `fields.php` | `/addon\|^rands_\d+_id_rand$\|^uniques_\d+_id_unique$/i` e **não** `/probability\|rate\|ratio\|time\|^num_\|_num\|fee\|exp/i` |
| `fieldMayBeItem(f)` | `fields.php` | Heurística por tokens do nome do campo (ver o código: palavra referida antes do último `id`, sufixos excluídos como `count`, `num`, `prob`, `price`, `mask`, `level`…, palavras de outras entidades como `npc`, `map`, `monster`…). **Portar com uma tabela de casos de teste** tirada dos campos reais do `el_list.fields` |
| `fieldIsClassMask(f)` | `fields.php` | `/^character_combo_id\d*$/i` |
| `classNames()` | `fields.php` | Lido de `CHARRACTER_CLASS_CONFIG.character_class_id`; IDs conhecidos 0–16 recebem o nome do jogo (Blademaster… Bloodspirit). Sem a lista, usa as 8 primeiras classes |
| `classChips(mask)` | `fields.php` | Bit `id` ligado = classe pode usar; todas = "All classes"; nenhuma = "none" |
| Tabela de campos | `render_fields` | Esconde 0, 0.0, '', null e `bytes` só com zeros; float com até 6 casas, sem zeros à direita; liga a item, addon ou classes |
| `addonsHtml` | `fields.php` | Grupos `addons_N_*` (ao dropar), `rands_N_*` (ao criar) e `uniques_N_*` (único, com `probability_unique`); se `addons` == `rands`, o rótulo vira "When dropped or crafted"; `probability_addon_num_N` = chance de N addons; gemas usam `weapon_desc`/`armor_desc`/`decoration_desc` por slot |
| `refineHtml` | `fields.php` | `addon.refine` (JSON), linhas "+1…+N". Ignora o erro se a coluna não existir |
| `suiteHtml` | `fields.php` | Peças em `equipments_N_id`; bônus em `addons_K_id` vale para **K+1** peças; a peça atual fica destacada |
| `statsHtml` | `fields.php` | Tipo (`short_range_mode`: 0 à distância, 1 e 2 corpo a corpo); **taxa de ataque = 1 / WEAPON_SUB_TYPE.attack_speed**; alcance fraco; dano físico e mágico (`low`–`high_min~high_max`; ornamentos somam `+low–high`); defesas por elemento (Metal, Wood, Water, Fire, Earth); HP, MP, Evasão; durabilidade; requisitos; soquetes (`make_`/`drop_probability_socketN`) |
| `pct(p)` | `app.php` | `p*100`; 2 casas se ≥ 1%, senão 4; sem zeros à direita |
| `levels(t)` | `app.php` | `a–b`, `a`, `a+` ou vazio |
| `respawnText(s)` | `spawns.php` | `< 120` → "s", `< 7200` → "min", senão "h" com 1 casa |
| Coordenadas | `spawns.php` | **X = ⌊(x + 4000) / 10⌋, Y = ⌊(z + 5500) / 10⌋**, altura = `round(y / 10)` entre parênteses (igual a `EC_UIHelper::GetShowPos` do cliente) |
| Limites do mapa | `spawns.php` | `cols_ × 512` e `rows_ × 512` em torno da origem; sem tamanho, usa os pontos com margem de 20 |
| Minimapa | `spawns.php` | SVG com norte para cima; raio = `max(w, h) / (pontos > 300 ? 260 : 120)`; elipses `ext/20`; grade de 50 ou 100 sem imagem; imagem `mapimg/<ds>/<img>` se houver |
| `whereText` | `spawns.php` | Um ponto: mapa + coordenada; vários: "N spots"; até 2 mapas, depois "+N maps" |
| Drops | `item.php` / `mob.php` | O mesmo item em vários slots: **chances somadas** |
| Serviços do NPC | `npc.php` | Campo `*service*` (sem `combined`) → lista `NPC_<CORE>_SERVICE`; senão, qualquer lista `*_SERVICE` que contenha o ID; páginas `pages_N_page_title` com `pages_N_goods_M_id` ou `pages_N_id_goods_M` |
| Quests de NPC/monstro | `quest_sections` | NPC: `delv_npc`/`award_npc` **e** os serviços `id_task_out_service`/`id_task_in_service`; monstro: `kill`, `contrib`, `event_monster`, `summon`; ordenado por `lvl_min`, `id`; 300 linhas |
| Texto do jogo (`pwtext`) | `app.php` | `^RRGGBB` troca a cor; `\r`, `\n` literais quebram a linha; **cores escuras (luminância < 0,35) clareadas 45% em direção ao branco** (`readable_color`) |
| Nome de ordenação | `sort_name` | Ignora espaços e quebras nas pontas, inclusive o espaço largo U+3000; nomes vazios vão para o fim |

O texto do jogo é mostrado **exatamente como o `pwtext()` do PHP**, inclusive nos defeitos dos dados: barras soltas (`\^`, `\\`, `\"`) e tags `<Font>` antigas aparecem como texto. A cor depois de `\^RRGGBB` é aplicada e a barra continua visível. *Decisão de 2026-12-08: o parser do pw-api, que tratava esses escapes, foi descartado em favor da paridade. Afeta 6 itens do pw155 (23646, 38126, 39231, 39872, 39873 e 46314).*

---

## 5. Stack proposta

Mesmas bibliotecas e versões do monorepo `C:\RFProjetos\pw-api` (pnpm workspace), para a equipe trabalhar com uma stack só.

| Camada | Escolha | Igual ao pw-api? |
|---|---|---|
| Runtime | Node.js 22 + TypeScript 5 | Sim |
| API | Fastify 5 + `fastify-type-provider-zod` + zod 3 + `@fastify/swagger`/`swagger-ui` | Sim (`packages/api`) |
| Banco | `mysql2` com pool por data set | Sim (`mysql2`). **Decidido:** SQL à mão com placeholders numa camada de repositório, portado do PHP consulta por consulta (paridade e truques de índice); saída validada por zod. Sem ORM nem query builder |
| Frontend | Vite + React 19 + TanStack Router + TanStack Query | Sim (`packages/web`) |
| Cliente da API | `openapi-fetch` + `openapi-typescript` (script `gen:api`) | Sim |
| Testes | Vitest; Testing Library + MSW no web | Sim |
| Estilo | `organic.css` + `app.css` + `cubo.css` do pw-api | Sim (ver 8) |

### 5.1 Onde o código fica

**Decidido ([ADR 0001](adr/0001-repositorio-proprio-separado-do-pw-api.md)):** repositório próprio em `C:\RFProjetos\PWDatabase`, **fora** do monorepo pw-api, com um pnpm workspace:

```
packages/
  api/   @pwdb/api   Fastify, público, somente leitura
  web/   @pwdb/web   SPA Vite
```

O design system e os utilitários do jogo são **copiados** do pw-api, sem pacote compartilhado (ver 8.1).

---

## 6. Decisões

### 6.1 SPA ou renderização no servidor

**Decidido: A, SPA ([ADR 0002](adr/0002-spa-vite-mesmo-sendo-site-publico.md)).** Se a prévia de link virar requisito, a API responde com meta tags OpenGraph para robôs, sem migrar para SSR.

A ADR 0001 do pw-api escolheu SPA **porque o painel fica atrás de login**, e diz explicitamente para reavaliar "se o painel algum dia for exposto a um público maior". Este site é o oposto: é público, os links são compartilhados e hoje funciona sem JavaScript.

| Opção | Prós | Contras |
|---|---|---|
| **A. SPA Vite + TanStack Router** (como o pw-api) | Mesma stack e build do painel; deploy só com arquivos estáticos e uma API | Sem conteúdo no HTML inicial (SEO e prévia de link ao colar no Discord); depende de JS |
| **B. SSR com o mesmo React/TanStack Router** (por exemplo TanStack Start) | Links com prévia, indexação, funciona com JS lento | Um processo Node a mais para renderizar; stack diferente do painel |

Motivo de **A**: o site é de um servidor privado e a prioridade é manter uma stack só. O estado da tela (filtros, `pg`, `sort`, `dir`, aba) deve ficar **todo na URL**, como search params validados com zod no TanStack Router. Assim os links continuam compartilháveis. Reavaliar B se SEO virar requisito.

### 6.2 Idioma

**Decidido:** o site será **multi-idioma**, com **pt-BR como idioma nativo** (padrão e referência de toda tradução), preparado para receber inglês e outros idiomas depois. A arquitetura está na [seção 9](#9-idiomas-i18n). Pendente: escolher a biblioteca de i18n (9.6).

### 6.3 Tema e cores do jogo

O tema **Organic** é **claro**, mas as cores dos nomes de item (branco `#ffffff`, dourado `#ffdc50`) e os códigos `^RRGGBB` foram feitos para fundo escuro. O pw-api resolve isso pondo o nome em `.item-name-tip` e o texto em `.game-text`, ambos com fundo `#1d1a22`.

**Decidido:**
- **Cubo do Destino** (`pw-api/exemplo/design_system`) é o **único tema**: sem Organic e sem seletor de tema. A base são os tokens `--color-*` do `cubo.css` com as classes de componente do `app.css` do pw-api. Os nomes dos tokens são os mesmos do Organic, então dá para acrescentar um tema depois.
- Links de item nas tabelas sempre dentro de um "chip" escuro (`.item-name-tip`).
- Texto do jogo com `GameText` (fundo escuro) e o clareamento de cor do `readable_color` como opção, para nomes de quest exibidos fora do chip.
- Incluir a cor **9 (`#ff0000`)**, que existe no CSS atual e falta em `ITEM_NAME_COLORS` (`game/itemColors.ts`).

### 6.4 Fonte do catálogo (sobreposição com a ADR 0003)

> A seção 9 depende desta decisão: o conteúdo do jogo em cada idioma vem de um data set do importador (9.3).

O pw-api já lê o catálogo direto do `elements.data` (`ItemCatalogService`, ADR 0003) e usa **atlas** de ícones. Este site usa o **MySQL do importador** e **um PNG por ícone**.

**Decidido ([ADR 0003](adr/0003-bancos-pwdb-do-importador-como-contrato.md)):** manter os bancos `pwdb_*` do importador como contrato de dados (o importador continua igual, e os data sets de várias versões continuam funcionando). Unificar com o catálogo do pw-api é um projeto separado.

---

## 7. API proposta

Todas as rotas são `GET`, públicas e somente leitura, com prefixo `/api`, e todas recebem o data set na rota. Respostas em JSON tipadas com zod, publicadas no OpenAPI (`/docs`).

```
GET /datasets                                    [{key, version, lang, title, default}]  (ver 9.3)
GET /:ds/meta                                    rodapé (versões, data da importação)
GET /:ds/home                                    contagens dos cartões
GET /:ds/search?q&page&sort&dir                  {redirect?: {kind, id}} | {items, quests, records}
GET /:ds/groups                                  grupos
GET /:ds/items/tree?g                            árvore lista → tipo → subtipo com contagens
GET /:ds/items?g&l&maj&sub&page&sort&dir         página de itens
GET /:ds/items/:id                               detalhe completo (seções da tabela 3)
GET /:ds/records/:list/:id                       registro genérico (+ redirect para item, monstro, NPC, receita ou recurso)
GET /:ds/monsters?q&lv&t&all&page&sort&dir       GET /:ds/monsters/:id
GET /:ds/npcs?q&m&all&page&sort&dir              GET /:ds/npcs/:id
GET /:ds/resources?q&t&all&page&sort&dir         GET /:ds/resources/:id
GET /:ds/recipes?q&maj&sub&all&page&sort&dir     GET /:ds/recipes/:id
GET /:ds/quests?q&lv&all&page&sort&dir           GET /:ds/quests/:id
GET /:ds/maps                                    GET /:ds/maps/:path?tab=mon|npc|res
GET /:ds/filters/{monster-types,resource-types,recipe-types}
GET /icons/:ds/:n.png   e   /mapimg/:ds/:img     estáticos (nginx ou @fastify/static)
```

Regras da API:

- **Listas paginadas** devolvem `{rows, total, page, perPage}`. `perPage` é fixo em 50.
- **O detalhe devolve dados, não HTML, e nenhum texto de interface.** Por exemplo, `stats` vem como uma lista de `{key: 'attackRate', value: 1.25, unit: 'perSecond'}`, e a regra que calcula a taxa de ataque fica no servidor. O frontend traduz a chave e formata o número no idioma ativo (9.2). O único texto que a API devolve é **conteúdo do jogo** (nomes, descrições), que já vem no idioma do data set.
- **Erros** usam códigos (`{code: 'NOT_FOUND', entity: 'item', id}`), também traduzidos no frontend.
- **Redirecionamentos viram dados**, como `{redirect: {kind: 'item', id}}`. O frontend navega com `navigate()`.
- **404** quando o registro não existe. **400** quando os parâmetros são inválidos (zod).
- **Cache:** `Cache-Control: public, max-age=300`, porque os dados só mudam a cada importação. Use `meta.imported_at` como `ETag`.

### 7.1 Acesso ao banco

```ts
// Um pool por data set, descoberto como o install.sh faz: SHOW DATABASES LIKE 'pwdb\_%'
const pools = new Map<string, Pool>();   // 'pw155' -> createPool({ database: 'pwdb_pw155', ... })
```

- **O usuário é só de leitura** (`GRANT SELECT ON pwdb\_%.*`), como o `pwdb_ro` de hoje.
- **Caches por data set:** `lists()`, `maps()`, `classNames()` e a detecção de `natural_sort_key` são carregados uma vez e guardados com a chave `ds`. Hoje são `static` por requisição.
- **`IN (...)` com parâmetros:** em vez de interpolar inteiros (`in_ints`), gere um `?` por valor (`ids.map(() => '?').join(',')`). Isso funciona tanto com `query()` quanto com `execute()`: o mysql2 só expande um array num único `?` no `query()`, não nos prepared statements do `execute()`. Com lista vazia, mantenha o comportamento atual (`IN (0)`) ou retorne antes de consultar.
- **BIGINT:** `price`, `shop_price`, `exp`, `gold` e `life` são BIGINT. Configure o mysql2 com `supportBigNumbers: true` e `bigNumberStrings: false`. Os valores reais cabem em `Number`; documente esse limite num teste.
- **JSON:** `el_list.fields`/`types`, `el_record.data`, `task.talk`/`props` e `addon.refine` são texto JSON. Faça o parse no repositório, com cache das `fields` por lista.

### 7.2 Ordenação segura

Porte o padrão `sort_state`/`sort_sql` como está: cada lista declara um **mapa fechado** `chave → {label, sql, blank?, numeric?}`. O parâmetro `sort` **só escolhe a chave**, e o valor recebido **nunca** entra no SQL. A ordem é: primeiro os vazios (`blank`) para o fim, depois a expressão (com `natural_sort_key()` em colunas de texto, se o banco tiver) e por fim o desempate.

---

## 8. Frontend e design system

### 8.1 O que reaproveitar do `pw-api/packages/web`

| Peça | Arquivo | Uso aqui |
|---|---|---|
| Tokens e componentes base | `styles/organic.css` | `.btn`, `.input`, `.field`, `.card`, `.tag`, `.table`, `.seg`, `.dialog` |
| Componentes do painel | `styles/app.css` | `.shell`, `.sidebar`, `.nav-section`/`.nav-group`/`.nav-item`, `.content`, `.page-header`, `.panel-card`/`.panel-title`, `.table-card`, `.pager`, `.filter-bar`, `.search-form`, `.tab-panel`, `.sheet-grid`/`.sheet-field`, `.item-icon`, `.item-name-tip`, `.game-text`, `.muted`, `.num`, `.mono` |
| Tema escuro | `styles/cubo.css` | Tema único (6.3), aplicado direto no `:root` |
| Texto do jogo | `game/gameText.ts`, `ui/GameText.tsx` | Descrições, diálogos, nomes de quest |
| Cores dos itens | `game/itemColors.ts` | Acrescentar a cor 9 |
| Formatação | `ui/format.ts` | `formatInteger`, mas recebendo o idioma ativo em vez do `'pt-BR'` fixo (9.2) |
| Nomes de classe em pt-BR | `game/classes.ts` | Classes 0 a 11; faltam as 12 a 16 (9.2) |
| Marca | `screens/BrandMark.tsx` | Trocar o texto para "PW Database" |

**Não dá para usar direto:** o `ui/ItemIcon.tsx`, porque depende de `useRouteContext({from: '/authed'})` (rota com login) e do atlas `/items/icons/atlas.json`. É preciso criar um `ItemIcon` novo que mostre `/icons/<ds>/<n>.png` com `loading="lazy"`, mantendo as classes `.item-icon`/`.item-icon-empty` (ícone `-1` → vazio).

**Decidido (ADR 0001):** **copiar** as peças acima para `packages/web`, sem pacote compartilhado. O `organic.css` entra só pelas classes de componente, porque os valores de cor vêm do `cubo.css`.

### 8.2 De → para (classes)

| Hoje (`style.css`) | Design system |
|---|---|
| `.shell`, `.side`, `.brand`, `.sidenav a.on` | `.shell`, `.sidebar`, `BrandMark`, `.nav-item.is-active` |
| `.dsel` (seletor de data set) | `.sidebar-footer` + `.field` + `select.input`, junto do seletor de idioma |
| `.top .search`, `.bigsearch` | `.search-form` + `.input` + `.btn.btn-primary` |
| `h1` + `.path` | `.page-header` + `.muted` |
| `.panel` + `h2 .n` | `.card.panel-card` + `.panel-title` + `.tag.tag-neutral` (contagem) |
| `table.grid` | `.table-card > table.table`; colunas numéricas com `.num` |
| `table.fields` | `.table` dentro de `<details>` |
| `.pager` | `.pager` + `.btn.btn-secondary` |
| `.filters` | `.filter-bar` + `.field` |
| `.itemhead .tip dl` | `.card` + `.sheet-grid`/`.sheet-field` |
| `.itabs` (rádios) | `.seg` + `.seg-opt` (abas acessíveis) e `.tab-panel` |
| `.groups .card` | `.card` + `.card-title` + `.card-meta` |
| `.item.cN` | `.item-name-tip` + `style={{ color: itemNameColor(n) }}` |
| `.chance`, `.amt`, `.cls.on` | `.tag.tag-accent`, `.tag.tag-neutral`, `.tag.tag-accent-2` |
| `.mats .mat` | Lista flex de chips de item (classe nova `.item-chip-list` no `app.css`) |
| `.missing` | `.muted` |
| `.minimap`, `.mm-*` | Componente `<MiniMap>` com classes novas, cores pelos tokens (`--color-accent` para os pontos) |

Componentes novos (React): `ItemLink`, `RecordLink`, `QuestLink`, `ItemIcon`, `ClassChips`, `MiniMap`, `Locations`, `SortableTable` (servidor: cabeçalhos são `<Link search>`; cliente: a lógica do `sort.js`), `Pager`, `FieldsTable`, `ItemTabs`.

### 8.3 Rotas do frontend

Todas as rotas ficam sob um prefixo de idioma **opcional** (9.4): sem prefixo é pt-BR; `/en/…` é inglês.

```
[/:lang]/:ds                         home
[/:lang]/:ds/busca?q&page&sort&dir
[/:lang]/:ds/itens?g&l&maj&sub&page&sort&dir      [/:lang]/:ds/itens/:id
[/:lang]/:ds/registros/:list/:id
[/:lang]/:ds/monstros?...           [/:lang]/:ds/monstros/:id
[/:lang]/:ds/npcs?...               [/:lang]/:ds/npcs/:id
[/:lang]/:ds/recursos?...           [/:lang]/:ds/recursos/:id
[/:lang]/:ds/receitas?...           [/:lang]/:ds/receitas/:id
[/:lang]/:ds/quests?...             [/:lang]/:ds/quests/:id
[/:lang]/:ds/mapas                  [/:lang]/:ds/mapas/:path?aba
```

Os segmentos de rota (`itens`, `monstros`…) ficam **fixos em português** em todos os idiomas: só o prefixo muda. Traduzir os segmentos daria um conjunto de rotas por idioma e quebraria a troca de idioma na mesma página.

**Compatibilidade (decidido):** uma rota traduz os links antigos para as rotas novas em pt-BR, aceitando tanto `/index.php?ds=&p=&id=` quanto `/pwdb/index.php?ds=&p=&id=` (e `/pwdb/` redireciona para a raiz), para links já compartilhados continuarem funcionando.

---

## 9. Idiomas (i18n)

**Objetivo:** pt-BR é o idioma **nativo**. Todo texto nasce em pt-BR e é a referência das traduções. Acrescentar inglês ou outro idioma deve exigir **só arquivos novos** (um catálogo de mensagens e, se houver, um data set do jogo nesse idioma), **sem mudar código**.

### 9.1 As três camadas de texto

O site mostra três tipos de texto, e cada um é traduzido de um jeito:

| Camada | Exemplos | De onde vem | Como traduz |
|---|---|---|---|
| **1. Interface** | "Buscar", "Página 2 de 10", "Dropado por", cabeçalhos de tabela, mensagens de erro | Código do frontend | Catálogo de mensagens por idioma (9.2) |
| **2. Vocabulário do domínio** | Grupos ("Armas"), rótulos de lista ("Arma"), nomes de classe, rótulos de stats ("Taxa de ataque"), elementos (Metal, Madeira…), variantes de recompensa, tipos de diálogo, relações ("Materiais") | Hoje está **fixo em inglês** no PHP ou vem em inglês do importador (`grp.label`, `el_list.label`) | Chaves no catálogo; a API devolve códigos, não rótulos (9.2) |
| **3. Conteúdo do jogo** | Nomes de itens, NPCs e quests, descrições, diálogos, textos de addon, nomes de habilidades e mapas | Arquivos do **cliente** do jogo, lidos pelo importador | Um **data set por idioma** (9.3) |

### 9.2 Interface e vocabulário do domínio (camadas 1 e 2)

- **Biblioteca: Lingui** ([ADR 0005](adr/0005-lingui-para-i18n.md)). Catálogos `.po` em `packages/web/src/locales/<idioma>.po`, gerados por `lingui extract`.
- **Texto da interface** (camada 1): escrito **em pt-BR direto no código** com as macros (`<Trans>Dropado por</Trans>`, `t\`…\``). O pt-BR do código é a **fonte da verdade**.
- **Vocabulário do domínio** (camada 2), que chega da API como código: **IDs explícitos** com namespace (`stats.attackRate`, `group.weapons`, `list.WEAPON_ESSENCE`, `class.5`, `element.metal`, `reward.variant.ratio`, `error.NOT_FOUND`), declarados num mapa de descritores `msg` para o extrator encontrá-los.
- **Formato ICU** para plural e variáveis, porque pt-BR e inglês pluralizam diferente e outros idiomas têm mais formas:
  ```json
  "locations.summary": "{points, plural, one {# ponto de spawn} other {# pontos de spawn}} em {maps, plural, one {# mapa} other {# mapas}}"
  ```
  Isso substitui as concatenações do PHP (`'spawn point' . (count > 1 ? 's' : '')`).
- **Fallback:** chave ausente no idioma ativo → texto em pt-BR. O fallback nunca mostra a chave crua ao usuário. Em desenvolvimento, registra um aviso no console.
- **Vocabulário do domínio:**
  - `grp.label` e `el_list.label` vêm do importador **em inglês**. O frontend procura `group.<key>` e `list.<name>` no catálogo e só usa o rótulo do banco se a chave não existir. Assim não é preciso mudar o importador.
  - **Nomes de classe:** passam para o catálogo (`class.0` … `class.16`). Os nomes pt-BR das classes 0 a 11 já existem no pw-api (`game/classes.ts`: Guerreiro, Mago, Psíquico…); os das classes **12 a 16** (Technician, Edgerunner, Wildwalker, Bard, Bloodspirit no PHP) precisam ser definidos. Quando a lista `CHARRACTER_CLASS_CONFIG` traz uma classe sem chave no catálogo, use o nome do banco (como o PHP já faz).
  - **Rótulos de stats, elementos, variantes e diálogos**, hoje fixos em `fields.php`, `mob.php` e `quest.php`: a API devolve **códigos** (`stats[].key`, `variant`, `talk[].kind`), e o frontend traduz.
- **Números e datas:** sempre com `Intl` no idioma ativo (`new Intl.NumberFormat(locale)`; porcentagens com `style: 'percent'`). O `format.ts` do pw-api recebe o idioma como parâmetro em vez do `'pt-BR'` fixo. As regras de casas decimais do `pct()` (seção 4) continuam valendo, só o separador muda.
- **Ordenação no cliente:** `Intl.Collator(locale, { numeric: true })`, como o `sort.js` já faz com o idioma do navegador.
- **`<html lang>`** atualizado a cada troca de idioma, e `<title>` traduzido.

### 9.3 Conteúdo do jogo (camada 3): um data set por idioma

Os textos do jogo vêm do cliente, e cada cliente tem um idioma. Por isso, **cada combinação versão + idioma é um data set** (um banco `pwdb_*`), gerado pelo importador a partir do cliente naquele idioma.

| Data set | Banco | `meta.version` | `meta.lang` |
|---|---|---|---|
| PW 1.5.5 em português (o atual) | `pwdb_pw155` | `pw155` | `pt-BR` |
| PW 1.5.5 em inglês (futuro) | `pwdb_pw155_en` | `pw155` | `en` |

- **Convenção de nome:** `pwdb_<versão>` é o idioma nativo (pt-BR); `pwdb_<versão>_<idioma>` são os outros (`_en`, `_es`…). O banco atual **não muda de nome**.
- **Idioma do data set:** lido de `meta.lang` (código BCP 47). Se não houver (é o caso do `pwdb_pw155` de hoje), o site deduz pelo sufixo do nome, e sem sufixo assume pt-BR. Gravar `meta.lang` e `meta.version` no importador é uma melhoria pequena e opcional; um arquivo de configuração da API também pode declarar esses valores.
- **`GET /datasets`** agrupa por versão: `{key: 'pw155_en', version: 'pw155', lang: 'en', title: 'PW 1.5.5'}`. O seletor de data set mostra **versões**; o idioma do conteúdo acompanha o idioma da interface.
- **Escolha do conteúdo:** para a versão escolhida, use o data set no idioma da interface; se não existir, use o **nativo (pt-BR)** e mostre um aviso traduzido ("Conteúdo do jogo disponível só em português"). Assim, quem escolhe inglês já tem a interface em inglês antes de existir um cliente em inglês.
- **Troca de idioma na mesma página:** dois data sets da **mesma versão** gerados de clientes traduzidos têm os **mesmos IDs**, então `/itens/1234` continua válido. Se o ID não existir no outro idioma (clientes de origens diferentes), mostre a página de "não encontrado" com um link para o mesmo ID em pt-BR.
- **Busca:** procura nos nomes do data set ativo, ou seja, no idioma do conteúdo. Com a collation `utf8mb4_unicode_ci`, a comparação deve ignorar acentos ("pocao" achando "Poção"); confirmar com um teste no MariaDB.

**Alternativa descartada: tabelas de tradução num banco só** (`item_i18n(id, lang, name, descr)`). Muitos textos do jogo estão **dentro do JSON posicional** de `el_record.data`, `task.talk` e `task.props`, e o importador teria de mesclar dois clientes num banco só. O modelo de um data set por idioma não muda o importador nem o esquema.

### 9.4 URL e detecção do idioma

- **O idioma faz parte da URL** como prefixo opcional: sem prefixo = pt-BR (`/pw155/itens/1234`), com prefixo = outro idioma (`/en/pw155/itens/1234`). Um link compartilhado abre no idioma de quem compartilhou.
- **Ordem de escolha** quando a URL não tem prefixo: (1) preferência salva no navegador (`localStorage`, chave `pwdb:idioma`); (2) na **primeira** visita, se o `Accept-Language` do navegador indicar um idioma disponível, **sugerir** a troca num aviso, sem redirecionar; (3) pt-BR.
- **Seletor de idioma** na `.sidebar-footer`, ao lado do seletor de Versão. Trocar de idioma mantém a rota e os search params.
- **Idiomas disponíveis** = catálogos presentes no build. Um idioma só aparece no seletor quando o catálogo atinge a cobertura mínima (9.7).
- Se a decisão 6.1 passar a SSR: gerar `<link rel="alternate" hreflang>` para cada idioma.

### 9.5 API

- A API **não depende do idioma da interface**: não lê `Accept-Language` e não devolve texto de interface. Isso mantém o cache HTTP simples (sem `Vary: Accept-Language`).
- O idioma do **conteúdo** já é definido pelo `:ds` da rota (`/pw155_en/items/1234`).
- Rótulos vindos do banco que fazem parte do vocabulário (`grp.label`, `el_list.label`, `type_name.name`) são devolvidos com a **chave estável** ao lado (`{key: 'weapons', label: 'Weapons'}`), para o frontend traduzir pela chave.

### 9.6 Biblioteca

**Decidido: Lingui** ([ADR 0005](adr/0005-lingui-para-i18n.md)). Mensagens ICU, plugin para Vite com catálogo por idioma carregado sob demanda (`import(\`./locales/${locale}.po\`)` + `i18n.load` + `i18n.activate`; até o pt-BR precisa ser carregado, porque o build de produção remove as mensagens padrão) e `eslint-plugin-lingui` para a regra contra texto fixo.

### 9.7 Como acrescentar um idioma

1. Acrescentar o idioma em `lingui.config`, rodar `lingui extract` e traduzir o `<idioma>.po`.
2. Rodar o teste de cobertura (abaixo); o idioma só entra no seletor com **100% das chaves** de interface (camada 1). Vocabulário do domínio incompleto cai no fallback.
3. (Opcional) Gerar com o importador o data set do jogo nesse idioma (`pwdb_<versão>_<idioma>`) a partir de um cliente traduzido.
4. Rodar a verificação de layout com textos longos (9.8).

### 9.8 Testes de i18n

| Teste | O que garante |
|---|---|
| **Cobertura de chaves** (no CI) | `lingui extract` sem mudanças pendentes e nenhuma mensagem sem tradução nos catálogos publicados (`lingui compile --strict`) |
| **Mensagens ICU válidas** | Todo catálogo compila; plural com `one`/`other` em pt-BR e en |
| **Sem texto fixo** | `eslint-plugin-lingui` (`no-unlocalized-strings`), exceto em testes |
| **Fallback** | Chave ausente em `en` mostra o texto pt-BR, nunca a chave |
| **Escolha do conteúdo** | Interface `en` sem data set `en` usa o pt-BR e mostra o aviso |
| **Troca de idioma** | Mantém rota, ID e search params |
| **Pseudo-idioma** (só em desenvolvimento) | Um catálogo gerado com textos ~40% mais longos e acentos (`[Ðŕöþþéð ƀý ···]`) revela texto fixo e layout que quebra |

---

## 10. Plano em fases

| Fase | Entregas | Pronto quando |
|---|---|---|
| **0. Decisões** | ADRs 0001–0003 (feitas); biblioteca de i18n (9.6). Classes 12 a 16: não existem no `pw155` (12 classes), usam o nome do banco como fallback | As decisões da seção 6 respondidas |
| **1. Fundação** | Repositório e workspace com `packages/api` e `packages/web`; pools por data set, com versão e idioma (9.3); `/datasets`, `/meta`, `/home`; layout com sidebar, busca e seletores de Versão e idioma; **infraestrutura de i18n só com `pt-BR.json`**, prefixo `/:lang` opcional, teste de cobertura e regra de lint contra texto fixo; `ItemIcon`; CSS do Cubo do Destino copiado | Home igual à do PHP no mesmo data set, com todos os textos vindos do catálogo |
| **2. Domínio puro** | Funções da seção 4 em `src/domain/` com testes (casos tirados do dump real) | `fieldMayBeItem` e `statsHtml` com a mesma saída do PHP em amostras de todos os grupos |
| **3. Itens e busca** | `items`, `items/tree`, `items/:id` (todos os painéis), `search` com redirecionamentos, `records/:list/:id` | Testes de paridade dos itens (seção 11) passando |
| **4. Monstros, NPCs, recursos, receitas** | Listas com filtros e ordenação; páginas de detalhe; `Locations` e `MiniMap` | Paridade nas IDs de referência |
| **5. Quests e mapas** | `quests`, `quests/:id` (pools, variantes, diálogos, props), `maps`, `maps/:path` | Paridade; mapa `world` com 2.500 pontos sem travar |
| **6. Acabamento** | Redirecionamento das URLs antigas, cache HTTP, acessibilidade (`aria-sort`, foco, contraste nos dois temas), página 404, estados de carregamento e erro | Checklist de acessibilidade e Lighthouse |
| **7. Deploy e desligamento** | Compose novo numa porta separada no mesmo servidor, lendo os mesmos `pwdb_*` com usuário somente leitura, enquanto o PHP segue no Apache. **Nenhum visitante vê o site novo antes da paridade completa (fases 1 a 6).** Depois: o nginx assume a porta 80, `/pwdb/` redireciona para a raiz e o PHP é desligado | Uma semana sem diferenças relatadas |
| **8. Inglês** (quando houver demanda) | `en.json` com 100% das chaves; aviso "conteúdo só em português"; opcionalmente o data set `pwdb_pw155_en` gerado de um cliente em inglês | Testes de i18n (9.8) passando; idioma aparece no seletor |

Desde a fase 1, **toda tela nasce com os textos no catálogo pt-BR**. Assim, acrescentar o inglês na fase 8 (ou qualquer outro idioma depois) é só tradução, sem refatorar telas.

---

## 11. Testes de paridade

O site PHP rodando no Docker (`http://localhost:8080`, pasta `docker\`) é a **referência**. Para um conjunto fixo de IDs do data set `pw155`, compare os dados da API nova com o que a página PHP mostra:

| Caso | O que conferir |
|---|---|
| Uma arma com conjunto e refino | Stats (taxa de ataque, dano), addons ao dropar e criar, refino +1…+N, conjunto e bônus, classes |
| Uma gema | Addons por slot com `weapon_desc`/`armor_desc` |
| Um monstro com skills por HP | Stats, drops com chances somadas, `drop_times`, skills, quests, localizações |
| Um NPC com loja e serviço de criação | Páginas de itens, receitas → itens, quests que inicia e conclui |
| Uma quest com pools aleatórios e variantes | Agrupamento variante → nível → pool, chances, cadeia, subquests |
| Um recurso com invocação | Rende, invocações, "deixado por" |
| O mapa `world` | Contagens por aba, amostragem de 2.500 pontos, coordenadas |
| Busca numérica e textual | Redirecionamentos para item e quest; ordem padrão (nome exato primeiro, depois o menor nome) |
| Ordenação | Cada coluna de cada lista nos dois sentidos, vazios no fim |

A paridade compara **dados** (IDs, valores, chances, ordem), não rótulos: o PHP mostra a interface em inglês, e o site novo, em pt-BR.

Sugestão: um script Vitest que chama a API nova e compara com um JSON de referência gerado **uma vez** a partir do PHP (por exemplo, extraindo os valores do HTML com `cheerio`). O PHP fica disponível até a fase 7.

---

## 12. Deploy

- **Build:** `pnpm --filter @pwdb/web build` (estáticos) e `pnpm --filter @pwdb/api build`.
- **nginx:** serve o SPA, os ícones (`/icons/`) e as imagens de mapa (`/mapimg/`) direto do disco, e encaminha `/api` para a API Fastify (o mesmo modelo do `vite.config.ts` do pw-api).
- **Docker Compose é a forma única de instalar** ([ADR 0004](adr/0004-docker-compose-como-instalacao-unica.md)), em desenvolvimento e em produção (inclusive CentOS): `db` (MariaDB 10.11, igual ao de hoje) + `api` (Node 22) + `nginx`. Os `install.sh`/`install-centos.sh` deixam de existir depois do desligamento do PHP.
- **Banco:** MariaDB **10.7 ou mais novo** (`natural_sort_key`), mínimo 10.5. Os dumps `sql/pwdb_<set>.sql` do importador são importados pelo contêiner `db`.
- **Caminho base:** o site fica na **raiz** do host ou da porta. O caminho é configurável no build (`BASE_PATH`, padrão `/`) para o caso de voltar a `/pwdb/`.
- **Atenção:** no Debian/Apache, `/icons/` era um alias do próprio Apache (o problema resolvido no `docker\Dockerfile`). No nginx não existe esse alias, mas mantenha os ícones em `/icons/<ds>/` para a compatibilidade das URLs.

---

## 13. Riscos e armadilhas

| Risco | Mitigação |
|---|---|
| **Desempenho da lista de quests:** o PHP usa `t.parent >= 0` (sempre verdadeiro) para o MariaDB escolher o índice `list_cover` em vez de ler as linhas grandes (5 s → 0,2 s com buffer pool de 128 MB) | Manter o mesmo filtro e testar com `EXPLAIN` |
| **Dialeto MariaDB:** `REGEXP_REPLACE` (com U+3000) e `natural_sort_key` (10.7+) | Detectar a versão no início; sem `natural_sort_key`, usar ordem de texto simples (como o PHP faz) |
| **Data sets antigos** sem a tabela `addon` ou sem a coluna `refine` | Detectar no início, por data set; o painel some sem erro (o PHP captura a exceção) |
| **SQL injection na ordenação** | Mapa fechado de colunas (7.2), nunca interpolar `sort` |
| `IN (...)` hoje é montado com inteiros interpolados | Um placeholder por valor (7.1) |
| **Heurísticas** (`fieldMayBeItem`, serviços de NPC) diferentes entre versões do cfg | Testes com campos reais de **cada** data set suportado |
| BIGINT maiores que `Number.MAX_SAFE_INTEGER` | Teste que confere o maior valor de cada coluna BIGINT no dump |
| Payload grande no detalhe de item (até 3.000 refs de quest, 300 drops) | Manter os limites do PHP e paginar no cliente; seções preguiçosas (`<details>`) carregadas sob demanda |
| SPA sem prévia de link | Reavaliar SSR (6.1) |
| **Texto fixo escapando do catálogo** (principalmente ao portar rótulos do PHP) | Regra de lint e pseudo-idioma (9.8) desde a fase 1 |
| **Concatenação de frases** ("Showing 300 of N", "N spots") que não traduz bem | Mensagens ICU com variáveis e plural (9.2), nunca montar frase com `+` |
| **Textos mais longos** em outros idiomas quebrando tabelas e a sidebar | Pseudo-idioma; colunas com `overflow-wrap` e larguras flexíveis |
| **IDs diferentes entre clientes** de idiomas diferentes | Ao trocar de idioma, "não encontrado" com link para o pt-BR (9.3) |
| **Rótulos em inglês do importador** (`grp.label`, `el_list.label`) | Tradução por chave estável no catálogo, com fallback para o rótulo do banco (9.2) |
| Imagens de mapa ausentes neste pacote (0 de 70) | O minimapa funciona sem imagem (grade); **o dono do projeto gera o pacote de novo com as imagens antes da fase 5** |
