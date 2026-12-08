# Nomes em pt-BR dos grupos e das listas de itens

> **Aplicado em 2026-12-08** (`packages/web/src/i18n/domain.ts` e `src/locales/pt-BR.po`). Para mudar um nome agora, edite o `msgstr` no catálogo; a coluna "Hoje" abaixo é o estado de antes.

Os nomes aparecem na home (cartões dos grupos), na árvore da lista de itens e no caminho do item ("Arma › Acha › Lança"). Hoje existem nomes em pt-BR para 29 listas; as **47 marcadas com ⚠** aparecem com o rótulo em inglês do importador ("Autohp", "Townscroll"…).

As propostas seguem os nomes que o próprio cliente brasileiro dá aos itens de cada lista (coluna "Exemplos").

**Como revisar:**
- Edite a coluna "Proposta" onde quiser outro nome e risque (`~~nome~~`) o que estiver errado.
- O id interno (coluna "Chave") não muda.
- Nomes no singular para as listas (aparecem como tipo do item) e no plural para os grupos.

## Grupos (cartões da home)

| Chave | Hoje | Proposta | Itens |
|---|---|---|---|
| weapons | Armas | Armas | 2.611 |
| armor | Armaduras | Armaduras | 2.515 |
| accessories | Acessórios | Acessórios | 965 |
| fashion | Trajes | Trajes | 2.816 |
| flyers | Voadores e Asas | Voadores e Asas | 1.053 |
| potions | Poções e Talismãs | Poções e Amuletos | 255 |
| materials | Materiais | Materiais | 1.057 |
| gems | Fragmentos e Pedras | Pedras, Amuletos e Runas | 435 |
| ammo | Munição | Munição | 75 |
| books | Livros de Habilidade e Tomos | Livros de Habilidade e Tomos | 1.532 |
| pets | Mascotes | Mascotes | 821 |
| genies | Gênios | Gênios | 386 |
| quest | Itens de Quest | Itens de Quest | 9.095 |
| other | Outros | Outros | ~1.100 |

Por quê:
- **Poções e Amuletos:** os itens do grupo são amuletos de HP/MP, e não talismãs.
- **Pedras, Amuletos e Runas:** o grupo tem amuletos de ataque e defesa, pedras de refino, pedras (STONE) e runas; nenhum item se chama "fragmento".

## Listas que já têm nome — revisão

| Chave | Hoje | Proposta | Exemplos do cliente |
|---|---|---|---|
| STONE_ESSENCE | Fragmento | **Pedra** | Pedra Vermelha Ardente Nv.5, Pedra do Olho Vermelho |
| TASKDICE_ESSENCE | Dado de Quest | **Pacote de Quest** | (o rótulo do importador é "Quest Pack"; muitos sem nome) |
| ELEMENT_ESSENCE | Pedra de Refino | Pedra de Refino | Pedra de Uma Fonte, Pedra dos Três Talentos |
| GOBLIN_EQUIP_ESSENCE | Equipamento de Gênio | Equipamento de Gênio | Jade Lótus e Misericórdia |

As demais (Arma, Armadura, Acessório, Traje, Voador, Asas, Poção, Material, Bilhete de Refino, Projétil, Aljava, Livro de Habilidade, Tomo, Ovo de Mascote, Comida de Mascote, Gênio, Item de Quest, Fogos de Artifício, Conjunto, Addon, Loja de NPC, Monstro, NPC, Recurso, Receita) ficam como estão.

## Listas sem nome em pt-BR (⚠)

| Grupo | Chave | Rótulo hoje | Proposta | Exemplos do cliente |
|---|---|---|---|---|
| potions | AUTOHP_ESSENCE | Autohp | Amuleto de HP | Amuleto de Bronze, de Prata, de Ouro |
| potions | AUTOMP_ESSENCE | Automp | Amuleto de MP | Amuleto de Bronze, de Prata, de Ouro |
| materials | FACTION_MATERIAL_ESSENCE | Faction Material | Material de Clã | Pacote Aço da Cidade da Espada |
| gems | DAMAGERUNE_ESSENCE | Damagerune | Amuleto de Ataque | Amuleto de Ataque - Nível 1 |
| gems | ARMORRUNE_ESSENCE | Armorrune | Amuleto de Defesa | Amuleto Def. Física - Nível 1 |
| gems | SHARPENER_ESSENCE | Sharpener | Runa | Runa Velha Granada, Runa Velha Safira |
| books | SKILLMATTER_ESSENCE | Skillmatter | Item de Habilidade | Pó de Guarda-de-Ferro, Esfera do Poder Sutra |
| pets | PET_FACETICKET_ESSENCE | Pet Faceticket | Melhoria de Mascote | Tomo de Melhoramento de Mascote |
| genies | GOBLIN_EXPPILL_ESSENCE | Goblin Exppill | Pílula de Experiência de Gênio | Pílula de Experiência de Daimon |
| quest | TASKNORMALMATTER_ESSENCE | Quest Item | Item de Quest Comum | Verdadeira Energia de Metal |
| other | TOWNSCROLL_ESSENCE | Townscroll | Portal da Cidade | Portal da Cidade, Voltar para a cidade |
| other | REVIVESCROLL_ESSENCE | Revivescroll | Pergaminho de Ressurreição | Pergaminho da Ressurreição |
| other | TOSSMATTER_ESSENCE | Tossmatter | Arma de Arremesso | Dardo, Sabre Voador, Machado Voador |
| other | FACETICKET_ESSENCE | Faceticket | Disfarce | Rolo do Disfarce |
| other | FACEPILL_ESSENCE | Facepill | Pílula de Transformação | Pílula da Cabeça Grande |
| other | GM_GENERATOR_ESSENCE | Gm Generator | Invocação de GM | Borams, General Perverso |
| other | WAR_TANKCALLIN_ESSENCE | War Tankcallin | Veículo de Guerra | Contr. do Veículo de Lapidação |
| other | DESTROYING_ESSENCE | Destroying | Item em Destruição | Artigos Unidos Sendo Destruídos |
| other | SPEAKER_ESSENCE | Speaker | Alto-falante | Alto-falante Roxo, Chifre de Roseta |
| other | DOUBLE_EXP_ESSENCE | Double Exp | Experiência Dupla | Pergaminho de Treino |
| other | TRANSMITSCROLL_ESSENCE | Transmitscroll | Pedra de Teleporte | Pedra de Teleporte |
| other | DYE_TICKET_ESSENCE | Dye Ticket | Tintura | Tintura Branca Pura, Tintura Aleatória |
| other | SELL_CERTIFICATE_ESSENCE | Sell Certificate | Certificado de Loja | Lojinha Mumu |
| other | TARGET_ITEM_ESSENCE | Target Item | Amuleto de Alvo | Amuleto de Teste de Habilidade |
| other | LOOK_INFO_ESSENCE | Look Info | Observação | Olho da Observação |
| other | INC_SKILL_ABILITY_ESSENCE | Inc Skill Ability | Encantamento de Habilidade | Encantamento Pesado, Jade Encantada do Gelo |
| other | WEDDING_BOOKCARD_ESSENCE | Wedding Bookcard | Reserva de Casamento | Prova da Fila de 1 de Janeiro |
| other | WEDDING_INVITECARD_ESSENCE | Wedding Invitecard | Convite de Casamento | Cartão de Casamento |
| other | CONGREGATE_ESSENCE | Congregate | Convocação | Contato Imediato, Chamado Urgente |
| other | FORCE_TOKEN_ESSENCE | Force Token | Ordem de Facção | Ordem de Bravo: Corona |
| other | DYNSKILLEQUIP_ESSENCE | Dynskillequip | Equipamento de Habilidade | Selo de Lacre Marcial Autêntico |
| other | MONEY_CONVERTIBLE_ESSENCE | Money Convertible | Cheque | Cheque do Banco (10 Ouros) |
| other | MONSTER_SPIRIT_ESSENCE | Monster Spirit | Espírito de Monstro | Origem da Destruição de Ordem 1 |
| other | POKER_DICE_ESSENCE | Poker Dice | Pacote de Avatar | Caixa de Avatar, Pacote do Avatar |
| other | POKER_ESSENCE | Poker | Carta de Avatar | Alexander, Eldros, Mayen |
| other | SHOP_TOKEN_ESSENCE | Shop Token | Ficha de Loja | Baú Glorioso do Dragão |
| other | UNIVERSAL_TOKEN_ESSENCE | Universal Token | Ficha Universal | Ordem da Cruzada do Imp. da Luz |
| other | ASTROLABE_ESSENCE | Astrolabe | Astrolábio | Astrolábio: Guerreiro |
| other | ASTROLABE_RANDOM_ADDON_ESSENCE | Astrolabe Random Addon | Esfera Nebulosa | Esfera Nebulosa |
| other | ASTROLABE_INC_INNER_POINT_VALUE_ESSENCE | Astrolabe Inc Inner Point Value | Pérola Astral | Pérola Astral - Nv 1 |
| other | ASTROLABE_INC_EXP_ESSENCE | Astrolabe Inc Exp | Pérola de Astrolábio | Pérola de Astrolábio - Nv 2 |
| other | ITEM_PACKAGE_BY_PROFESSION_ESSENCE | Item Package By Profession | Pacote por Classe | Baú de Astrolábios |
| other | FIREWORKS2_ESSENCE | Fireworks2 | Fogos de Artifício Especiais | Afeição de Lótus, Romance Rosa |
| other | FIX_POSITION_TRANSMIT_ESSENCE | Fix Position Transmit | Teleporte Fixo | Ordem do Céu Celestial |

Também é possível **mover listas de grupo**. Por exemplo, os seis tipos do Astrolábio poderiam formar um grupo próprio, em vez de ficarem em "Outros". Isso mudaria a árvore e a home, mas não os dados.
