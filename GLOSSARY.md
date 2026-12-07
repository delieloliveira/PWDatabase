# PW Database

Site público e somente leitura que mostra o conteúdo de um cliente de Perfect World (itens, monstros, NPCs, recursos, receitas, quests e mapas), para os jogadores de um servidor privado consultarem.

## Language

### Conteúdo publicado

**Versão**:
Release do jogo cujo conteúdo o site mostra (ex.: `pw155`). É o que o visitante escolhe no seletor.
_Avoid_: Data set (na interface), build, patch

**Data set**:
Conteúdo de uma Versão num idioma, gerado de um cliente do jogo pelo importador. Termo interno: nunca aparece na interface.
_Avoid_: Banco, base, dump (quando se fala do conteúdo)

**Importador**:
Ferramenta externa (PW Database Builder) que lê os arquivos de um cliente e gera um Data set. Fica fora deste projeto.
_Avoid_: Builder, conversor, parser

### Entidades do jogo

**Lista**:
Uma das tabelas de definições do `elements.data` (ex.: `WEAPON_ESSENCE`), identificada pelo nome.
_Avoid_: Categoria, tabela

**Registro**:
Uma entrada de qualquer Lista, identificada por Lista + ID.
_Avoid_: Record, linha, elemento

**Item**:
Registro de uma Lista de itens, que um personagem pode carregar.
_Avoid_: Objeto, produto

**Grupo**:
Agrupamento de Listas de itens usado na navegação (Armas, Armaduras…).
_Avoid_: Categoria, seção

**Monstro**:
Registro da Lista `MONSTER_ESSENCE`.
_Avoid_: Mob, inimigo, criatura

**NPC**:
Registro da Lista `NPC_ESSENCE`; oferece Serviços.
_Avoid_: Personagem

**Serviço**:
Função que um NPC oferece (loja, criação, ensino de habilidades, início e entrega de Quests).
_Avoid_: Função, opção

**Recurso**:
Registro da Lista `MINE_ESSENCE`: algo coletável no mapa que rende Itens.
_Avoid_: Mina, mine, minério, coletável

**Receita**:
Registro da Lista `RECIPE_ESSENCE`: transforma Itens (materiais) em outro Item num NPC.
_Avoid_: Fórmula, craft

**Quest**:
Missão do `tasks.data`, que pode ter Subquests em árvore.
_Avoid_: Missão, tarefa, task

**Mapa**:
Área do jogo com Spawns (ex.: `world`).
_Avoid_: Zona, região, instância

**Spawn**:
Ponto de um Mapa onde aparece um Monstro, um NPC ou um Recurso.
_Avoid_: Localização, ponto de nascimento

**Addon**:
Atributo extra de um equipamento (ex.: "HP +350"), ganho ao dropar, ao criar ou como único.
_Avoid_: Bônus, atributo, propriedade

**Conjunto**:
Grupo de equipamentos que dá Addons quando várias peças são usadas juntas.
_Avoid_: Set, suite
