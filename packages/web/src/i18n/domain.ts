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
