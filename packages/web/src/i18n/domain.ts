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
  potions: msg({ id: 'group.potions', message: 'Poções e Talismãs' }),
  materials: msg({ id: 'group.materials', message: 'Materiais' }),
  gems: msg({ id: 'group.gems', message: 'Fragmentos e Pedras' }),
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
  STONE_ESSENCE: msg({ id: 'list.STONE_ESSENCE', message: 'Fragmento' }),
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
  TASKDICE_ESSENCE: msg({ id: 'list.TASKDICE_ESSENCE', message: 'Dado de Quest' }),
  FIREWORKS_ESSENCE: msg({ id: 'list.FIREWORKS_ESSENCE', message: 'Fogos de Artifício' }),
  SUITE_ESSENCE: msg({ id: 'list.SUITE_ESSENCE', message: 'Conjunto' }),
  EQUIPMENT_ADDON: msg({ id: 'list.EQUIPMENT_ADDON', message: 'Addon' }),
  NPC_SELL_SERVICE: msg({ id: 'list.NPC_SELL_SERVICE', message: 'Loja de NPC' }),
  MONSTER_ESSENCE: msg({ id: 'list.MONSTER_ESSENCE', message: 'Monstro' }),
  NPC_ESSENCE: msg({ id: 'list.NPC_ESSENCE', message: 'NPC' }),
  MINE_ESSENCE: msg({ id: 'list.MINE_ESSENCE', message: 'Recurso' }),
  RECIPE_ESSENCE: msg({ id: 'list.RECIPE_ESSENCE', message: 'Receita' }),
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
