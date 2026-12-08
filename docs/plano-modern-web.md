# Plano de modernização do front-end (Modern Web Guidance)

Data: 2026-12-08. Escopo: `packages/web` (React/Vite).

## Como foi feito

1. `legacy-scan` em `src/`, `src/styles/` e `index.html`: **0 achados** (52 regras de 38 guias). A varredura cobre só ~20% do catálogo, então não basta.
2. Busca dos guias para cada padrão que o site usa, e comparação com o código:
   - guias lidos: `breadcrumbs`, `navbar`, `responsive-table`, `scrollspy`, `dark-mode`, `optimize-image-priority`, `search-hidden-content`, `card`, `same-document-transitions`.

## O que já está de acordo (não mexer)

- **Ícones**: `<img loading="lazy" width height>` (sem salto de layout; nada acima da dobra depende deles para o LCP).
- **Conteúdo recolhido** (dados brutos, Addons/Refino/Conjunto, diálogos, configurações): usa `<details>`, então a busca da página (Ctrl+F) e os links com `#` continuam achando o texto.
- **Cartões** (materiais, quests, NPCs): listas `<ul>/<li>` com links nativos; nenhum cartão inteiro clicável que precise de "stretched link".
- **Foco visível**: `:focus-visible` global com contorno na cor de destaque.
- **Tema**: `color-scheme: dark` no `:root`.

## Mudanças, por prioridade

### P1: acessibilidade e correção (baixo custo)

| # | Mudança | Onde | Guia |
|---|---|---|---|
| 1 | **Caminho semântico**: trocar os `<span>` por `<ol><li>`, gerar o separador no CSS (`li + li::before { content: "›" / ""; }`) em vez de `›` no HTML, e deixar o último degrau como link com `aria-current="page"`. Sublinhar os links (não depender só da cor) e destacar o atual pelo peso da fonte. | `ui/DetailLayout.tsx` (`Breadcrumb`), `.crumbs` no `pwdb.css` | breadcrumbs |
| 2 | **Evitar o flash branco ao carregar**: `<meta name="color-scheme" content="dark">` no `index.html` (o site é só escuro); `scrollbar-color` com os tokens do tema e `accent-color: var(--color-accent)` para os checkboxes dos filtros. | `index.html`, `cubo.css` | dark-mode |
| 3 | **Tabelas roláveis pelo teclado**: o `.table-card` rola na horizontal mas não recebe foco. Dar `tabindex="0"`, `role="region"` e um nome (`aria-labelledby` no título do cartão). Nas tabelas longas (listas, Localizações), `thead` com `position: sticky`. | `.table-card` (listas, `Locations`, `FieldsTable`, `Table` do item) | responsive-table |
| 4 | **Atalhos de seção**: os alvos (`#stats`, `#drops`…) precisam de `tabindex="-1"`, para o foco do teclado ir junto ao clicar. | `item-card`/`Panel` com `id` | scrollspy |
| 5 | **Modo de alto contraste** (`forced-colors: active`): a peça atual do conjunto usa `box-shadow` (some nesse modo). Trocar por `outline`, e devolver uma borda às tags e aos cartões, que hoje dependem só do fundo. | `pwdb.css` (`.materials li.is-current`, `.tag`, `.quest-cards li`) | breadcrumbs / navbar (forced colors) |

### P2: melhorias de experiência

| # | Mudança | Onde | Guia |
|---|---|---|---|
| 6 | **Atalho da seção visível destacado** (scrollspy): `scroll-target-group: auto` no `.section-nav` e `:target-current` no link, com fallback por `IntersectionObserver`. `aria-current="true"` no atalho ativo, atualizado no `scrollend`. Os atalhos teriam que virar `<a href="#…">` simples (o `Link` do router com `hash` não é reconhecido como marcador). | `SectionNav` | scrollspy |
| 7 | **Navbar em telas estreitas**: hoje as abas rolam para o lado. O guia recomenda um botão "Menu" com `popover="auto"` quando as abas não cabem (medido por `ResizeObserver`, sem breakpoint fixo). Avaliar se vale: são só 7 abas curtas. | `layout/Shell.tsx` | navbar |
| 8 | **Respeitar "reduzir movimento"**: envolver as transições existentes (`app.css`: `transform`, `width`, `opacity`) em `@media (prefers-reduced-motion: no-preference)`. | `app.css` | motion |

### P3: opcional

| # | Mudança | Onde | Guia |
|---|---|---|---|
| 9 | **Transições entre páginas** (View Transitions, Baseline 2025): por exemplo, o ícone do item na lista "voa" até o herói da página do item. Exige o suporte do TanStack Router (`viewTransition`), mover o foco para o `h1` ao terminar e desligar com `prefers-reduced-motion`. | router, `ItemIcon`/herói | same-document-transitions |

## Fora dos guias, mas apareceu na revisão

- **CSS morto**: `app.css` tem ~1.590 linhas, muitas da barra lateral antiga (`.sidebar`, `.nav-group`, `.shell` em grid), que hoje não é usada. Limpar reduz o CSS carregado e evita regras conflitantes com o `pwdb.css`.

## Ordem sugerida

1. P1 numa etapa só (itens 1–5), com testes (axe já roda em `tests/a11y.test.tsx`) e merge na main.
2. Item 8 (rápido) junto com a limpeza do `app.css`.
3. Itens 6 e 7, cada um numa etapa.
4. Item 9 só se houver interesse.
