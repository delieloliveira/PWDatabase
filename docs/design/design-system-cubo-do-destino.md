# Design system — "Cubo do Destino" (PW Database)

Design system do site **PW Database**, um banco de dados do jogo Perfect World (itens, monstros, NPCs, receitas, quests e mapas). É um tema **escuro e quente**: fundo marrom quase preto, texto creme e acento laranja. Ele é construído sobre o kit de componentes "Organic" (CSS puro, sem framework), cujos tokens o tema redefine.

Este arquivo é autossuficiente: tem os tokens, a tipografia, os componentes e as regras de uso. Os valores vêm do código em produção (`packages/web/src/styles/{organic,app,cubo,pwdb}.css`).

---

## 1. Princípios

1. **Escuro quente, não preto frio.** Toda superfície é marrom (`#16130f`, `#211c15`). Nada de cinza neutro nem de preto puro, exceto no "chip do jogo" (§5.9).
2. **Um acento só.** O laranja `#e0702b` marca o estado ativo (item de menu, aba, ordenação) e a ação principal. O verde-oliva (`accent-2`) é secundário e quase não aparece.
3. **Dados primeiro.** As páginas são densas: rótulos pequenos em caixa alta e apagados, valores grandes e claros, números tabulares.
4. **Cantos generosos.** Cartões arredondados, e controles pequenos (botões, tags, campos, abas) em formato de pílula.
5. **As cores do jogo convivem com o tema.** Nomes de itens usam as cores do próprio jogo (azul, dourado, roxo…) sobre um fundo escuro próprio, que imita o tooltip do jogo.
6. **Acessível (WCAG AA).** Todo par texto/fundo tem pelo menos 4,5:1, e o foco é sempre visível. O site é testado com axe-core.

---

## 2. Cores

### 2.1 Papéis

| Token | Valor | Uso |
|---|---|---|
| `--color-bg` | `#16130f` | Fundo da página; fundo do item de menu no hover; rodapé da barra lateral |
| `--color-surface` | `#211c15` | Cartões, barra lateral, campos de texto |
| `--color-text` | `#efe6d2` | Texto principal (creme) |
| `--color-accent` | `#e0702b` | Acento: item de menu ativo, aba ativa, marca, foco |
| `--color-accent-2` | `#7f9a68` | Acento secundário (verde-oliva), em barras de progresso |
| `--color-divider` | `#3a3125` | Linhas divisórias, bordas de campos e cartões |

### 2.2 Rampas tonais

**Atenção:** as rampas são **invertidas** em relação a um tema claro. O degrau **100 é o mais escuro** (para superfícies) e o **900 é o mais claro** (para texto).

| Degrau | Neutro | Acento (laranja) | Acento 2 (oliva) |
|---|---|---|---|
| 100 | `#211c15` | `#3a2012` | `#1f271a` |
| 200 | `#2e2619` | `#55300f` | `#2a3523` |
| 300 | `#3a3125` | `#7a3f14` | `#3a4a31` |
| 400 | `#54493a` | `#b0551c` | `#536a45` |
| 500 | `#766a56` | `#e0702b` | `#7f9a68` |
| 600 | `#8d806a` | `#ea8a4f` | `#96b07f` |
| 700 | `#a89c82` | `#f0a370` | `#aec597` |
| 800 | `#cbbfa5` | `#f5bd97` | `#c8d9b5` |
| 900 | `#efe6d2` | `#fbdcc4` | `#e3edd8` |

### 2.3 Cores derivadas em uso

| Elemento | Cor | Contraste |
|---|---|---|
| Texto apagado (`.muted`, rótulos, metadados) | `--color-neutral-700` `#a89c82` | ≥ 4,5:1 no fundo e na superfície |
| Links | `--color-accent-700` `#f0a370`; hover `--color-accent-800` | ≥ 4,5:1 |
| Cabeçalho de tabela (`th`) | `color-mix(text 60%, transparent)` | 5,7:1 |
| Botão principal | texto `#ffffff` sobre `--color-accent-400` `#b0551c` (hover 300, clique 200) | 5,05:1 |
| Tag de acento | texto `accent-800` sobre `accent-100` | ≥ 4,5:1 |
| Tag neutra | texto `neutral-800` sobre `neutral-100` | ≥ 4,5:1 |
| Aviso (`.notice-card`) | texto `accent-800` sobre `accent-100` | ≥ 4,5:1 |
| Seleção de texto | `color-mix(accent 30%, transparent)` | — |

> O laranja 500 com texto branco dá só 3,2:1. Por isso o **botão principal usa o 400**. Para texto **sobre** laranja 500, use `--color-bg` (escuro), como no item de menu ativo e na aba ativa.

### 2.4 Cores do jogo (nomes de itens)

São fixas e vêm do arquivo `item_color.txt` do jogo. Só valem **sobre o fundo do chip do jogo, `#1d1a22`**.

| Índice | Cor | Significado no jogo |
|---|---|---|
| 0, 5 | `#ffffff` | Comum |
| 1 | `#8080ff` | Mágico (azul) |
| 2 | `#ffdc50` | Dourado |
| 3 | `#aa32ff` | Roxo (épico) |
| 4 | `#ff6000` | Laranja (lendário) |
| 6 | `#b0b0b0` | Cinza |
| 7 | `#00ffae` | Verde-água |
| 8 | `#6cfb4b` | Verde |
| 9 | `#ff0000` | Vermelho |

O texto do jogo (descrições) também usa códigos de cor próprios, renderizados sobre o mesmo `#1d1a22`.

---

## 3. Tipografia

| Token | Valor |
|---|---|
| `--font-heading` | `system-ui, 'Segoe UI', sans-serif`, peso 700 |
| `--font-body` | `system-ui, 'Segoe UI', sans-serif`, peso 400 |

Não há fonte web carregada: é a fonte do sistema (Segoe UI no Windows).

| Estilo | Tamanho | Detalhes |
|---|---|---|
| Corpo | 15px | line-height 1.55 |
| h1 (padrão) | 42px | line-height 1.12, letter-spacing −0.015em |
| h2 | 32px | |
| h3 | 25px | |
| h4 | 20px | |
| Título do item (`.item-title h1`) | 20px | dentro do chip escuro do jogo |
| Título de painel (`.panel-title`) | ~20px | seguido de tag com a contagem |
| Subtítulo de seção dentro de painel | 15px, peso 700 | ex.: "Requisitos", nome da receita |
| Rótulo de ficha (`dt`) | 11px, peso 700 | caixa alta, letter-spacing 0.08em, `neutral-700` |
| Valor de ficha (`dd`) | 15px | `font-variant-numeric: tabular-nums` |
| Cabeçalho de tabela | 11px | caixa alta, letter-spacing 0.08em, texto a 60% |
| Célula de tabela | 14px | |
| Tag | 11px | letter-spacing 0.02em |
| Item de menu | 14px, peso 600 | |
| Metadados, rodapé, localizações | 12–13px | |

Números ficam sempre em `tabular-nums` e são formatados em pt-BR (`1.010`, `70.800`, `1,00`). Coordenadas usam fonte monoespaçada (`.mono`).

---

## 4. Espaço, raio e elevação

**Espaçamento:**

| Token | Valor |
|---|---|
| `--space-1` | 4.4px |
| `--space-2` | 8.8px |
| `--space-3` | 13.2px |
| `--space-4` | 17.6px |
| `--space-6` | 26.4px |
| `--space-8` | 35.2px |

Na prática: gaps de 6–8px entre chips, 12–20px entre blocos e 20px entre colunas.

**Raios:**

| Token | Valor | Uso |
|---|---|---|
| `--radius-sm` | 5px | Chip do jogo, ícones (6px) |
| `--radius-md` | 6px | Base |
| `--radius-lg` | 8px | Base para cartões |

O tamanho final varia por componente:
- **Cartões e diálogos:** `radius-lg × 1.15`, cerca de 9px. Visualmente ficam bem arredondados, de 16 a 20px nos painéis grandes da tela.
- **Botões, tags, campos e abas:** sempre pílula (`999px`).
- **Barra lateral:** só os cantos direitos são arredondados, com 36px (`border-radius: 0 36px 36px 0`).
- **Caixa do rodapé da barra lateral:** 24px.

**Elevação:** no tema escuro, a elevação é um **contorno fino na cor do divisor** mais uma sombra ambiente.

| Token | Valor |
|---|---|
| `--shadow-sm` | `0 0 0 1px #3a3125` |
| `--shadow-md` | `0 0 0 1px #3a3125, 0 6px 16px rgb(0 0 0 / 35%)` |
| `--shadow-lg` | `0 0 0 1px #3a3125, 0 16px 40px rgb(0 0 0 / 45%)` |

---

## 5. Componentes

### 5.1 Estrutura da página (shell)

**Layout em duas colunas:**
- **Barra lateral fixa:** 244px de largura, sticky, 100vh de altura, fundo `surface`, padding 28px 16px e cantos direitos de 36px.
- **Conteúdo:** padding 36px 44px 80px e largura máxima de 1240px.

**Barra lateral, de cima para baixo:**
1. **Marca:** círculo laranja de 40px com a letra "P" em texto escuro, seguido de "PW Database" em 19px.
2. **Navegação:** links em pílula com padding 8px 14px, 14px e peso 600.
   - Hover: fundo `bg`.
   - Ativo: fundo `accent` e texto `bg`.
3. **Rodapé (encostado embaixo):** caixa com fundo `bg`, raio 24px e padding 16px. Tem o rótulo "Versão" e um `<select>` em pílula para trocar a versão do jogo.

**Conteúdo, no topo:** campo de busca global em pílula, com largura de até 480px e placeholder "Buscar itens, monstros, NPCs, quests ou ID".

**Rodapé do conteúdo:** linha superior no divisor, texto 12px apagado com a versão, as versões dos arquivos do jogo e a data da importação.

### 5.2 Cartão (`.card`)
- Estrutura: fundo `surface`, padding ~13px (`space-3`), gap interno ~9px, em coluna.
- Variante **painel** (`.panel-card`): título h2 + tag neutra com a contagem ("Criado com `2 receitas`"), e 16px de margem inferior entre painéis.
- Painéis são regiões nomeadas (`<section aria-labelledby>`).

### 5.3 Abas (segmentado, `.seg`)
- Grupo em pílula com borda de 1px no divisor.
- Cada opção tem padding 7px 12px e 13px de texto, separada da vizinha por uma borda de 1px.
- Opção ativa: fundo `accent` e texto `bg`. Hover das outras: texto a 7% sobre a superfície.
- Acessibilidade: `role="tablist"`/`tab` e navegação por setas.

### 5.4 Tags (`.tag`)
- Pílula com padding 3px 10px e texto de 11px.
- **Variantes:**

  | Variante | Cores | Uso |
  |---|---|---|
  | `tag-accent` | `accent-100` / `accent-800` | Chances ("100%"), destaques, classe que pode usar o item |
  | `tag-neutral` | `neutral-100` / `neutral-800` | Contagens ("2.611", "×10") |
  | `tag-outline` | borda e texto `accent` | — |

- **Desativada** (`.is-off`): opacidade 0.45. Usada, por exemplo, para classes que não podem usar o item.

### 5.5 Botões (`.btn`)

Todos são pílulas com padding ~9px 16px, texto de 14px e peso 700.

| Variante | Aparência |
|---|---|
| `btn-primary` | Fundo `accent-400`, texto branco |
| `btn-secondary` | Borda no divisor; hover com texto a 7% |
| `btn-ghost` | Texto `accent`; hover com acento a 10% |
| `btn-icon` | 36×36px |
| Desativado | Opacidade 0.45 |

### 5.6 Campos (`.input`)
- Pílula com altura mínima de 36px, padding 6px 14px e texto de 14px.
- Fundo `surface`, borda de 1px no divisor.
- Hover: a borda vai para texto a 45%. Foco: a borda vira `accent`.
- O caret é `accent`.
- `<select>` usa a mesma aparência.

### 5.7 Ficha de dados (`dl.sheet-grid`)
- Grid `repeat(auto-fill, minmax(180px, 1fr))` com gap de 14px 24px (140px de mínimo dentro do cartão do item).
- Cada campo tem o rótulo `dt` (11px, caixa alta, apagado) e o valor `dd` (15px, tabular).
- Fica dentro de um `div role="group" aria-label`.

### 5.8 Tabela (`.table`)
- Largura de 100%, texto de 14px.
- `th`: 11px, caixa alta, a 60%, com borda inferior no divisor.
- `td`: padding ~9px, com borda inferior do texto a 8%.
- Hover da linha: texto a 4%.
- Variante `.compact`: padding vertical de 4px.
- Tabela de pares chave/valor (stats): chave em `th` à esquerda (caixa alta e apagada), valor à direita, e unidade apagada depois do número ("1,00 ataques/s").
- Cabeçalho ordenável: link no cabeçalho. A coluna ordenada fica laranja (`aria-sort`).

### 5.9 Chip do jogo (`.item-name-tip`) e link de item
- **Fundo fixo `#1d1a22`** (roxo-escuro, imita o tooltip do jogo), texto branco, padding 3px 8px e raio de 5px.
- Contém o ícone do item (32×32px, `image-rendering: pixelated`, raio de 6px) e o nome **na cor do jogo** (§2.4).
- **Quantidade:** fica fora do chip, numa tag neutra ("×10").
- **Ícone ausente:** quadrado tracejado com "?".
- **Lista de chips** (`.item-chip-list`): flex com quebra de linha e gap de 8px.

### 5.10 Localização (`WhereText`)
- **Formato:** nome do mapa (link), coordenadas em monoespaçada e altura entre parênteses, apagada. Exemplo: "Forja do Gelo - Armas · a29 429 527 (25)".
- **Quando o lugar tem vários pontos:** "Mundo (12 pontos)".
- **Quando há mais mapas:** "+1 mapas", apagado.
- **Tamanho:** 13px.

### 5.11 Aviso (`.notice-card`)
Fundo `accent-100`, texto `accent-800`, padding 16px 20px, texto de 14px e `role="alert"`. Exemplos de uso: "Filtro inválido", "Não foi possível carregar".

### 5.12 Paginação (`.pager`)
- Quatro botões secundários (« ‹ › »), seguidos do texto "página X de Y · N no total".
- Fica acima e abaixo das tabelas.
- Os dois pagers da mesma página têm rótulos acessíveis diferentes.

### 5.13 Estados
- **Carregando:** linha "Carregando…" apagada na tabela, com `aria-busy`.
- **Dado anterior visível enquanto o novo chega:** opacidade 0.55 (`.is-stale`).
- **Não encontrado:** só o h1 "Item #X não encontrado".
- **Foco:** `outline: 2px solid accent; outline-offset: 2px`, sempre visível com teclado.

### 5.14 Barra de rolagem
Fina, com o polegar `neutral-400` (hover `neutral-600`), em pílula, sobre trilho transparente.

---

## 6. Ícones e imagem

- **Ícones de itens:** PNG de 32×32px pixelado, vindo do jogo. Não redimensionar com suavização.
- **Ícones de menu:** SVG em traço (`stroke-width: 2.75`, cantos redondos), na cor do texto.
- **Minimapa:** SVG com fundo `neutral-100`, grade no divisor e pontos `accent` a 75%. Hoje não há imagem de fundo do mapa.

---

## 7. Voz e conteúdo

- **Idioma:** pt-BR. Rótulos curtos, como "Nível exigido", "Usado por", "Dropado por" e "Criado com".
- **Números:** formato brasileiro, com plural correto ("1 receita" / "2 receitas", "0 mapas").
- **Nomes do jogo:** mantidos como estão no cliente, com símbolos (★, ☆) e cores.

---

## 8. Tokens em CSS (para copiar)

```css
:root {
  color-scheme: dark;
  --color-bg: #16130f;
  --color-surface: #211c15;
  --color-text: #efe6d2;
  --color-accent: #e0702b;
  --color-accent-2: #7f9a68;
  --color-divider: #3a3125;

  --color-neutral-100: #211c15; --color-neutral-200: #2e2619; --color-neutral-300: #3a3125;
  --color-neutral-400: #54493a; --color-neutral-500: #766a56; --color-neutral-600: #8d806a;
  --color-neutral-700: #a89c82; --color-neutral-800: #cbbfa5; --color-neutral-900: #efe6d2;

  --color-accent-100: #3a2012; --color-accent-200: #55300f; --color-accent-300: #7a3f14;
  --color-accent-400: #b0551c; --color-accent-500: #e0702b; --color-accent-600: #ea8a4f;
  --color-accent-700: #f0a370; --color-accent-800: #f5bd97; --color-accent-900: #fbdcc4;

  --color-accent-2-100: #1f271a; --color-accent-2-200: #2a3523; --color-accent-2-300: #3a4a31;
  --color-accent-2-400: #536a45; --color-accent-2-500: #7f9a68; --color-accent-2-600: #96b07f;
  --color-accent-2-700: #aec597; --color-accent-2-800: #c8d9b5; --color-accent-2-900: #e3edd8;

  --color-game-tooltip: #1d1a22; /* fundo dos nomes de item nas cores do jogo */

  --font-heading: system-ui, 'Segoe UI', sans-serif;
  --font-heading-weight: 700;
  --font-body: system-ui, 'Segoe UI', sans-serif;

  --space-1: 4.4px; --space-2: 8.8px; --space-3: 13.2px; --space-4: 17.6px; --space-6: 26.4px; --space-8: 35.2px;

  --radius-sm: 5px; --radius-md: 6px; --radius-lg: 8px; /* cartões ≈ radius-lg × 1.15; controles = 999px */

  --shadow-sm: 0 0 0 1px #3a3125;
  --shadow-md: 0 0 0 1px #3a3125, 0 6px 16px rgb(0 0 0 / 35%);
  --shadow-lg: 0 0 0 1px #3a3125, 0 16px 40px rgb(0 0 0 / 45%);
}
```

`--color-game-tooltip` não é um token do código atual (lá o valor `#1d1a22` está fixo nas regras). Ele foi nomeado aqui para facilitar o reuso.
