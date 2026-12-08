import type { I18n, MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';

/**
 * Vocabulário do domínio que chega da API como código. Os rótulos do importador vêm em inglês; aqui ficam os
 * nomes em pt-BR, com IDs explícitos para o extrator do Lingui.
 */
const GROUPS: Record<string, MessageDescriptor> = {
  weapons: msg({ id: 'group.weapons', message: 'Armas' }),
  armor: msg({ id: 'group.armor', message: 'Armaduras' }),
  accessories: msg({ id: 'group.accessories', message: 'Acessórios' }),
  fashion: msg({ id: 'group.fashion', message: 'Trajes' }),
  flyers: msg({ id: 'group.flyers', message: 'Voadores e Asas' }),
  potions: msg({ id: 'group.potions', message: 'Poções e Amuletos' }),
  materials: msg({ id: 'group.materials', message: 'Materiais' }),
  gems: msg({ id: 'group.gems', message: 'Pedras, Amuletos e Runas' }),
  ammo: msg({ id: 'group.ammo', message: 'Munição' }),
  books: msg({ id: 'group.books', message: 'Livros de Habilidade e Tomos' }),
  pets: msg({ id: 'group.pets', message: 'Mascotes' }),
  genies: msg({ id: 'group.genies', message: 'Gênios' }),
  quest: msg({ id: 'group.quest', message: 'Itens de Quest' }),
  other: msg({ id: 'group.other', message: 'Outros' }),
};

/** Nome do Grupo no idioma ativo; um Grupo sem tradução usa o rótulo do banco. */
export function groupLabel(i18n: I18n, key: string, fallback: string): string {
  const descriptor = GROUPS[key];
  return descriptor ? i18n._(descriptor) : fallback;
}

/** Rótulos das listas de itens (o importador grava em inglês); as outras usam o rótulo do banco. */
const LISTS: Record<string, MessageDescriptor> = {
  WEAPON_ESSENCE: msg({ id: 'list.WEAPON_ESSENCE', message: 'Arma' }),
  ARMOR_ESSENCE: msg({ id: 'list.ARMOR_ESSENCE', message: 'Armadura' }),
  DECORATION_ESSENCE: msg({ id: 'list.DECORATION_ESSENCE', message: 'Acessório' }),
  FASHION_ESSENCE: msg({ id: 'list.FASHION_ESSENCE', message: 'Traje' }),
  FLYSWORD_ESSENCE: msg({ id: 'list.FLYSWORD_ESSENCE', message: 'Voador' }),
  WINGMANWING_ESSENCE: msg({ id: 'list.WINGMANWING_ESSENCE', message: 'Asas' }),
  MEDICINE_ESSENCE: msg({ id: 'list.MEDICINE_ESSENCE', message: 'Poção' }),
  MATERIAL_ESSENCE: msg({ id: 'list.MATERIAL_ESSENCE', message: 'Material' }),
  STONE_ESSENCE: msg({ id: 'list.STONE_ESSENCE', message: 'Pedra' }),
  ELEMENT_ESSENCE: msg({ id: 'list.ELEMENT_ESSENCE', message: 'Pedra de Refino' }),
  REFINE_TICKET_ESSENCE: msg({ id: 'list.REFINE_TICKET_ESSENCE', message: 'Bilhete de Refino' }),
  PROJECTILE_ESSENCE: msg({ id: 'list.PROJECTILE_ESSENCE', message: 'Projétil' }),
  QUIVER_ESSENCE: msg({ id: 'list.QUIVER_ESSENCE', message: 'Aljava' }),
  SKILLTOME_ESSENCE: msg({ id: 'list.SKILLTOME_ESSENCE', message: 'Livro de Habilidade' }),
  BIBLE_ESSENCE: msg({ id: 'list.BIBLE_ESSENCE', message: 'Tomo' }),
  PET_EGG_ESSENCE: msg({ id: 'list.PET_EGG_ESSENCE', message: 'Ovo de Mascote' }),
  PET_FOOD_ESSENCE: msg({ id: 'list.PET_FOOD_ESSENCE', message: 'Comida de Mascote' }),
  GOBLIN_ESSENCE: msg({ id: 'list.GOBLIN_ESSENCE', message: 'Gênio' }),
  GOBLIN_EQUIP_ESSENCE: msg({ id: 'list.GOBLIN_EQUIP_ESSENCE', message: 'Equipamento de Gênio' }),
  TASKMATTER_ESSENCE: msg({ id: 'list.TASKMATTER_ESSENCE', message: 'Item de Quest' }),
  TASKDICE_ESSENCE: msg({ id: 'list.TASKDICE_ESSENCE', message: 'Pacote de Quest' }),
  FIREWORKS_ESSENCE: msg({ id: 'list.FIREWORKS_ESSENCE', message: 'Fogos de Artifício' }),
  SUITE_ESSENCE: msg({ id: 'list.SUITE_ESSENCE', message: 'Conjunto' }),
  EQUIPMENT_ADDON: msg({ id: 'list.EQUIPMENT_ADDON', message: 'Addon' }),
  NPC_SELL_SERVICE: msg({ id: 'list.NPC_SELL_SERVICE', message: 'Loja de NPC' }),
  MONSTER_ESSENCE: msg({ id: 'list.MONSTER_ESSENCE', message: 'Monstro' }),
  NPC_ESSENCE: msg({ id: 'list.NPC_ESSENCE', message: 'NPC' }),
  MINE_ESSENCE: msg({ id: 'list.MINE_ESSENCE', message: 'Recurso' }),
  RECIPE_ESSENCE: msg({ id: 'list.RECIPE_ESSENCE', message: 'Receita' }),
  // listas sem rótulo em pt-BR até 2026-12-08 (proposta em docs/nomes-pt-br.md, aprovada pelo dono)
  AUTOHP_ESSENCE: msg({ id: 'list.AUTOHP_ESSENCE', message: 'Amuleto de HP' }),
  AUTOMP_ESSENCE: msg({ id: 'list.AUTOMP_ESSENCE', message: 'Amuleto de MP' }),
  FACTION_MATERIAL_ESSENCE: msg({ id: 'list.FACTION_MATERIAL_ESSENCE', message: 'Material de Clã' }),
  DAMAGERUNE_ESSENCE: msg({ id: 'list.DAMAGERUNE_ESSENCE', message: 'Amuleto de Ataque' }),
  ARMORRUNE_ESSENCE: msg({ id: 'list.ARMORRUNE_ESSENCE', message: 'Amuleto de Defesa' }),
  SHARPENER_ESSENCE: msg({ id: 'list.SHARPENER_ESSENCE', message: 'Runa' }),
  SKILLMATTER_ESSENCE: msg({ id: 'list.SKILLMATTER_ESSENCE', message: 'Item de Habilidade' }),
  PET_FACETICKET_ESSENCE: msg({ id: 'list.PET_FACETICKET_ESSENCE', message: 'Melhoria de Mascote' }),
  GOBLIN_EXPPILL_ESSENCE: msg({ id: 'list.GOBLIN_EXPPILL_ESSENCE', message: 'Pílula de Experiência de Gênio' }),
  TASKNORMALMATTER_ESSENCE: msg({ id: 'list.TASKNORMALMATTER_ESSENCE', message: 'Item de Quest Comum' }),
  TOWNSCROLL_ESSENCE: msg({ id: 'list.TOWNSCROLL_ESSENCE', message: 'Portal da Cidade' }),
  REVIVESCROLL_ESSENCE: msg({ id: 'list.REVIVESCROLL_ESSENCE', message: 'Pergaminho de Ressurreição' }),
  TOSSMATTER_ESSENCE: msg({ id: 'list.TOSSMATTER_ESSENCE', message: 'Arma de Arremesso' }),
  FACETICKET_ESSENCE: msg({ id: 'list.FACETICKET_ESSENCE', message: 'Disfarce' }),
  FACEPILL_ESSENCE: msg({ id: 'list.FACEPILL_ESSENCE', message: 'Pílula de Transformação' }),
  GM_GENERATOR_ESSENCE: msg({ id: 'list.GM_GENERATOR_ESSENCE', message: 'Invocação de GM' }),
  WAR_TANKCALLIN_ESSENCE: msg({ id: 'list.WAR_TANKCALLIN_ESSENCE', message: 'Veículo de Guerra' }),
  DESTROYING_ESSENCE: msg({ id: 'list.DESTROYING_ESSENCE', message: 'Item em Destruição' }),
  SPEAKER_ESSENCE: msg({ id: 'list.SPEAKER_ESSENCE', message: 'Alto-falante' }),
  DOUBLE_EXP_ESSENCE: msg({ id: 'list.DOUBLE_EXP_ESSENCE', message: 'Experiência Dupla' }),
  TRANSMITSCROLL_ESSENCE: msg({ id: 'list.TRANSMITSCROLL_ESSENCE', message: 'Pedra de Teleporte' }),
  DYE_TICKET_ESSENCE: msg({ id: 'list.DYE_TICKET_ESSENCE', message: 'Tintura' }),
  SELL_CERTIFICATE_ESSENCE: msg({ id: 'list.SELL_CERTIFICATE_ESSENCE', message: 'Certificado de Loja' }),
  TARGET_ITEM_ESSENCE: msg({ id: 'list.TARGET_ITEM_ESSENCE', message: 'Amuleto de Alvo' }),
  LOOK_INFO_ESSENCE: msg({ id: 'list.LOOK_INFO_ESSENCE', message: 'Observação' }),
  INC_SKILL_ABILITY_ESSENCE: msg({ id: 'list.INC_SKILL_ABILITY_ESSENCE', message: 'Encantamento de Habilidade' }),
  WEDDING_BOOKCARD_ESSENCE: msg({ id: 'list.WEDDING_BOOKCARD_ESSENCE', message: 'Reserva de Casamento' }),
  WEDDING_INVITECARD_ESSENCE: msg({ id: 'list.WEDDING_INVITECARD_ESSENCE', message: 'Convite de Casamento' }),
  CONGREGATE_ESSENCE: msg({ id: 'list.CONGREGATE_ESSENCE', message: 'Convocação' }),
  FORCE_TOKEN_ESSENCE: msg({ id: 'list.FORCE_TOKEN_ESSENCE', message: 'Ordem de Facção' }),
  DYNSKILLEQUIP_ESSENCE: msg({ id: 'list.DYNSKILLEQUIP_ESSENCE', message: 'Equipamento de Habilidade' }),
  MONEY_CONVERTIBLE_ESSENCE: msg({ id: 'list.MONEY_CONVERTIBLE_ESSENCE', message: 'Cheque' }),
  MONSTER_SPIRIT_ESSENCE: msg({ id: 'list.MONSTER_SPIRIT_ESSENCE', message: 'Espírito de Monstro' }),
  POKER_DICE_ESSENCE: msg({ id: 'list.POKER_DICE_ESSENCE', message: 'Pacote de Avatar' }),
  POKER_ESSENCE: msg({ id: 'list.POKER_ESSENCE', message: 'Carta de Avatar' }),
  SHOP_TOKEN_ESSENCE: msg({ id: 'list.SHOP_TOKEN_ESSENCE', message: 'Ficha de Loja' }),
  UNIVERSAL_TOKEN_ESSENCE: msg({ id: 'list.UNIVERSAL_TOKEN_ESSENCE', message: 'Ficha Universal' }),
  ASTROLABE_ESSENCE: msg({ id: 'list.ASTROLABE_ESSENCE', message: 'Astrolábio' }),
  ASTROLABE_RANDOM_ADDON_ESSENCE: msg({ id: 'list.ASTROLABE_RANDOM_ADDON_ESSENCE', message: 'Esfera Nebulosa' }),
  ASTROLABE_INC_INNER_POINT_VALUE_ESSENCE: msg({ id: 'list.ASTROLABE_INC_INNER_POINT_VALUE_ESSENCE', message: 'Pérola Astral' }),
  ASTROLABE_INC_EXP_ESSENCE: msg({ id: 'list.ASTROLABE_INC_EXP_ESSENCE', message: 'Pérola de Astrolábio' }),
  ITEM_PACKAGE_BY_PROFESSION_ESSENCE: msg({ id: 'list.ITEM_PACKAGE_BY_PROFESSION_ESSENCE', message: 'Pacote por Classe' }),
  FIREWORKS2_ESSENCE: msg({ id: 'list.FIREWORKS2_ESSENCE', message: 'Fogos de Artifício Especiais' }),
  FIX_POSITION_TRANSMIT_ESSENCE: msg({ id: 'list.FIX_POSITION_TRANSMIT_ESSENCE', message: 'Teleporte Fixo' }),
};

export function listLabel(i18n: I18n, name: string, fallback: string): string {
  const d = LISTS[name];
  return d ? i18n._(d) : fallback;
}

/** Nomes das classes (os do painel pw-api); classe sem tradução usa o nome do cfg. */
const CLASSES: Record<number, MessageDescriptor> = {
  0: msg({ id: 'class.0', message: 'Guerreiro' }),
  1: msg({ id: 'class.1', message: 'Mago' }),
  2: msg({ id: 'class.2', message: 'Psíquico' }),
  3: msg({ id: 'class.3', message: 'Venomante' }),
  4: msg({ id: 'class.4', message: 'Bárbaro' }),
  5: msg({ id: 'class.5', message: 'Assassino' }),
  6: msg({ id: 'class.6', message: 'Arqueiro' }),
  7: msg({ id: 'class.7', message: 'Sacerdote' }),
  8: msg({ id: 'class.8', message: 'Arcano' }),
  9: msg({ id: 'class.9', message: 'Místico' }),
  10: msg({ id: 'class.10', message: 'Retalhador' }),
  11: msg({ id: 'class.11', message: 'Tormentador' }),
};

export function className(i18n: I18n, id: number, dbName: string): string {
  const d = CLASSES[id];
  return d ? i18n._(d) : dbName;
}
