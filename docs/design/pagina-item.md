# Página de detalhe do item — briefing para variações de layout

Este documento descreve a página de detalhe de um item do site **PW Database**, um banco de dados do jogo Perfect World. Serve de base para criar **variações de layout** dessa página.

- **Visual:** siga o design system em `design-system-cubo-do-destino.md` (tema escuro e quente, acento laranja).
- **URL:** `/{versão}/itens/{id}`, por exemplo `/pw155/itens/16082`.
- **Exemplo usado neste documento:** "★Embarcação Benevolente", uma lança de nível 85.

---

## 1. Para que serve a página

Quem chega aqui é um jogador que quer saber, sobre **um item**:
1. **O que ele é:** tipo, nível, quem pode usar, atributos, requisitos e soquetes.
2. **Como conseguir:** receita, monstro que dropa, quest que dá, NPC que vende, recurso de onde se coleta.
3. **Para que serve:** receitas e quests em que ele é usado, e no que ele se decompõe.

As perguntas mais frequentes são **"quais os stats?"** e **"como eu consigo?"**. O dado bruto (todos os campos) interessa a poucos.

---

## 2. Estrutura atual (de cima para baixo)

A página fica dentro do shell do site: barra lateral à esquerda com "Itens" ativo, e campo de busca global no topo do conteúdo.

### 2.1 Cabeçalho: duas colunas lado a lado
Em telas com menos de 1000px viram uma coluna só.

**Coluna esquerda: cartão "tooltip" do item (280–420px de largura)**
- **Título:**
  - Ícone do item (32×32px, pixel art).
  - Nome do item no chip escuro do jogo, na cor de raridade. Exemplo: "★Embarcação Benevolente" em branco.
  - Logo abaixo, o caminho do tipo em texto apagado: "Arma › Acha › Lança".
- **Ficha** (grade de pares rótulo/valor; só aparecem os campos que existem):
  - **Nível exigido:** 85.
  - **Usado por:** chips com as classes do jogo. As que podem usar ficam em laranja (Guerreiro, Mago, Psíquico, Venomante, Bárbaro, Assassino, Arqueiro, Sacerdote) e as que não podem, apagadas (Arcano, Místico, Retalhador, Tormentador). Pode também ser "Todas as classes" ou "nenhuma".
  - **Grade:** 12.
  - **Preço:** 70.800 / 141.600 (venda / compra na loja).
  - **Pilha:** só se for maior que 1.
  - **Conjunto:** nome do set, se o item fizer parte de um.
  - **Inicia quest:** link da quest, #id e a chance.
  - **ID:** 16082.
- **Descrição do jogo** (opcional): texto com cores e quebras de linha do jogo, num bloco escuro `#1d1a22`.

**Coluna direita: cartão com abas**
- As abas aparecem conforme o item: **Stats**, **Addons**, **Refino** e **Conjunto**.
- **Stats:**
  - Tabela chave/valor. Exemplo: Tipo "Corpo a corpo", Taxa de ataque "1,00 ataques/s", Alcance "5", Ataque físico "606–1.010", Durabilidade "250".
  - Subseção **Requisitos**: Força 210, Destreza 93.
  - Subseção **Soquetes**, com a chance em tag laranja: Ao criar "2 soquetes · 100%", Ao dropar "2 soquetes · 100%".
- **Addons:** quantidade de addons (com chances) e a lista de propriedades possíveis com as chances.
- **Refino:** bônus por nível de refino.
- **Conjunto:** peças do set (chips de item, com a peça atual destacada) e os bônus por número de peças.

### 2.2 Painéis abaixo (largura total, um embaixo do outro, só os que têm dados)
Cada painel é um cartão com título e uma tag de contagem.

| Painel | Conteúdo | Formato atual |
|---|---|---|
| **Criado com** (`2 receitas`) | Para cada receita: nome (link) e chance; materiais como chips de item com quantidade ("Alma: Mar Benevolente", "Selo Ancestral Primordial ×3", …); taxa em moedas; "em" + NPCs que fazem a receita, com localização ("Forja do Gelo - Armas a29 429 527 (25) +1 mapas") | Blocos separados por linha |
| **Recompensa de quest** | Quest, nível, quantidade, chance | Tabela |
| **Usado em quests** | Quest, nível, quantidade, como (entregar, matar monstro e coletar…) | Tabela |
| **Dropado por** | Monstro, nível, chance, onde | Tabela, até 300 linhas + "Mostrando 300 de N" |
| **Coletado de** | Recurso, nível, chance, onde | Tabela |
| **Usado em receitas** | Receita, o que faz (chips), quantidade necessária | Tabela |
| **Vendido por** | Loja + NPCs com localização | Lista |
| **Decomposição** | "Decompõe em" (chips) e "Obtido ao decompor" (chips + contagem) | Duas listas de chips |
| **Ferramenta de coleta de** | Recursos | Lista |
| **Todos os campos** | Valores brutos do arquivo do jogo, com nota explicativa | Tabela longa, recolhível |

---

## 3. Dados e variabilidade (o layout precisa aguentar)

- **Nome do item:** de 3 a ~40 caracteres, com símbolos (★, ☆) e cor de raridade. Pode faltar ("(sem nome)").
- **Ícone:** pode faltar e virar um quadrado tracejado com "?".
- **Classes:** 12 no total, cada uma usável ou não.
- **Abas:** de 0 a 4. Um material simples não tem aba nenhuma, e uma arma tem Stats, Addons e Refino.
- **Painéis:** a maioria dos itens tem de 1 a 3 painéis. Materiais comuns podem ter "Usado em receitas" com centenas de linhas (paginado/limitado), e "Dropado por" pode chegar a 300 linhas.
- **Chips de material:** de 1 a ~8 por receita, com nomes de até ~30 caracteres e quantidades de ×1 a ×999.
- **Localizações:** um mapa com coordenadas, um mapa com N pontos, ou vários mapas ("+3 mapas").
- **Números:** formato pt-BR (`1.010`, `1,00`, `70.800`). Chances em porcentagem, de "0,01%" a "100%".

---

## 4. Restrições que as variações devem manter

1. **Tema e componentes** do design system: tema escuro e quente, acento laranja, cartões arredondados e controles em pílula.
2. **Nomes de item sempre no chip escuro `#1d1a22`**, com a cor do jogo. As cores de raridade não funcionam sobre o marrom do tema.
3. **Contraste AA** (4,5:1) em todo texto e **foco visível**.
4. **Acessibilidade estrutural:**
   - Um único h1 (o nome do item).
   - Painéis como regiões com título.
   - Abas com `tablist`/`tab` e navegação por teclado.
   - A ficha como lista de definições.
   - Na lista de classes, a versão para leitor de tela lista só as classes que podem usar.
5. **Responsivo:** abaixo de ~1000px o cabeçalho vira uma coluna, e abaixo de ~760px tabelas largas precisam caber (rolagem horizontal ou formato de cartão).
6. **Shell fixo:** barra lateral de 244px e busca no topo não fazem parte das variações; a área de conteúdo tem no máximo 1240px.
7. **Todo texto de interface em pt-BR** (vai para um catálogo de tradução; evitar texto embutido em imagem).

---

## 5. Problemas conhecidos do layout atual (oportunidades)

- **Espaço morto no cartão da esquerda:** os chips de classe ocupam 6 linhas em duas colunas estreitas, empurrando Grade, Preço e ID para baixo e deixando um vazio grande ao lado de "Nível exigido".
- **Hierarquia inconsistente na aba Stats:** "Requisitos" é um subtítulo pequeno, e "Soquetes" aparece num título bem maior.
- **Alturas desbalanceadas:** os dois cartões do cabeçalho têm alturas diferentes, e sobra um vazio embaixo do cartão da esquerda.
- **"Como conseguir" fica longe:** a informação mais procurada depois dos stats ("Criado com", "Dropado por") só aparece depois de rolar a página, e cada fonte é um painel separado, sem visão geral.
- **Abas escondem conteúdo curto:** Addons e Refino costumam ter poucas linhas e poderiam caber visíveis.
- **A tabela "Todos os campos" é longa** e pesa no fim da página.

---

## 6. Ideias de direção para as variações (sugestões, não obrigatórias)

- **A. "Tooltip do jogo":** cabeçalho único em largura total no estilo do tooltip do jogo (ícone grande, nome colorido, stats empilhados), com um resumo "Como conseguir" logo abaixo.
- **B. "Ficha + índice":** coluna esquerda fixa (sticky) com a identidade e a ficha do item; à direita, um índice de seções (Stats · Como conseguir · Usos · Dados brutos) e o conteúdo rolando.
- **C. "Resumo em cartões":** linha de cartões-resumo no topo ("3 receitas", "12 monstros dropam", "vendido por 2 NPCs"), cada um levando à seção detalhada.
- **D. "Compacta/densa":** tudo visível sem abas, em grade de 2–3 colunas, para quem compara itens rapidamente.
- **E. Classes como ícones:** uma linha de 12 ícones/siglas (usáveis acesos, os outros apagados) no lugar dos chips com nome.

Para cada variação, mostre o mesmo item de exemplo (§2) e também um caso mínimo: um material sem abas, com um único painel "Usado em receitas".
