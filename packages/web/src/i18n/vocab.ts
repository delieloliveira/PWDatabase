import type { I18n, MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';

// Vocabulário dos códigos que a API devolve (a API nunca manda texto de interface). IDs explícitos.

const STATS: Record<string, MessageDescriptor> = {
  type: msg({ id: 'stats.type', message: 'Tipo' }),
  attackRate: msg({ id: 'stats.attackRate', message: 'Taxa de ataque' }),
  weakRange: msg({ id: 'stats.weakRange', message: 'Alcance fraco' }),
  attackRange: msg({ id: 'stats.attackRange', message: 'Alcance' }),
  physicalAttack: msg({ id: 'stats.physicalAttack', message: 'Ataque físico' }),
  magicAttack: msg({ id: 'stats.magicAttack', message: 'Ataque mágico' }),
  physicalDefense: msg({ id: 'stats.physicalDefense', message: 'Defesa física' }),
  resistMetal: msg({ id: 'stats.resistMetal', message: 'Resistência a Metal' }),
  resistWood: msg({ id: 'stats.resistWood', message: 'Resistência a Madeira' }),
  resistWater: msg({ id: 'stats.resistWater', message: 'Resistência a Água' }),
  resistFire: msg({ id: 'stats.resistFire', message: 'Resistência a Fogo' }),
  resistEarth: msg({ id: 'stats.resistEarth', message: 'Resistência a Terra' }),
  hp: msg({ id: 'stats.hp', message: 'HP' }),
  mp: msg({ id: 'stats.mp', message: 'MP' }),
  evasion: msg({ id: 'stats.evasion', message: 'Evasão' }),
  durability: msg({ id: 'stats.durability', message: 'Durabilidade' }),
  ranged: msg({ id: 'stats.mode.ranged', message: 'À distância' }),
  melee: msg({ id: 'stats.mode.melee', message: 'Corpo a corpo' }),
};

const REQUIREMENTS: Record<string, MessageDescriptor> = {
  strength: msg({ id: 'req.strength', message: 'Força' }),
  dexterity: msg({ id: 'req.dexterity', message: 'Destreza' }),
  magic: msg({ id: 'req.magic', message: 'Magia' }),
  vitality: msg({ id: 'req.vitality', message: 'Vitalidade' }),
  reputation: msg({ id: 'req.reputation', message: 'Reputação' }),
};

const ADDON_GROUPS: Record<string, MessageDescriptor> = {
  drop: msg({ id: 'addonGroup.drop', message: 'Ao dropar' }),
  craft: msg({ id: 'addonGroup.craft', message: 'Ao criar' }),
  dropOrCraft: msg({ id: 'addonGroup.dropOrCraft', message: 'Ao dropar ou criar' }),
  unique: msg({ id: 'addonGroup.unique', message: 'Addon único' }),
  addons: msg({ id: 'addonGroup.addons', message: 'Addons' }),
  weapon: msg({ id: 'addonSlot.weapon', message: 'Em armas' }),
  armor: msg({ id: 'addonSlot.armor', message: 'Em armaduras' }),
  decoration: msg({ id: 'addonSlot.decoration', message: 'Em acessórios' }),
  refine: msg({ id: 'addonSlot.refine', message: 'Refino, por nível' }),
};

const QUEST_KINDS: Record<string, MessageDescriptor> = {
  award_fail: msg({ id: 'quest.reward.fail', message: 'na falha' }),
  pq_award: msg({ id: 'quest.reward.ranking', message: 'ranking' }),
  want_item: msg({ id: 'quest.use.want_item', message: 'Entregar para concluir' }),
  prem_item: msg({ id: 'quest.use.prem_item', message: 'Necessário para aceitar' }),
  given: msg({ id: 'quest.use.given', message: 'Dado pela quest' }),
  kill_item: msg({ id: 'quest.use.kill_item', message: 'Obtido de' }),
  pk_item: msg({ id: 'quest.use.pk_item', message: 'Obtido de jogadores' }),
};

const RELATIONS: Record<string, MessageDescriptor> = {
  drop: msg({ id: 'relation.drop', message: 'Dropa' }),
  mine: msg({ id: 'relation.mine', message: 'Rende' }),
  recipe_out: msg({ id: 'relation.recipe_out', message: 'Faz' }),
  recipe_in: msg({ id: 'relation.recipe_in', message: 'Materiais' }),
  sell: msg({ id: 'relation.sell', message: 'Vende' }),
  decompose: msg({ id: 'relation.decompose', message: 'Decompõe em' }),
};

const pick = (table: Record<string, MessageDescriptor>) => (i18n: I18n, key: string, fallback = key) =>
  table[key] ? i18n._(table[key]) : fallback;

export const statLabel = pick(STATS);
export const requirementLabel = pick(REQUIREMENTS);
export const addonGroupLabel = pick(ADDON_GROUPS);
export const questKindLabel = pick(QUEST_KINDS);
export const relationLabel = pick(RELATIONS);

/** Campo de addon avulso sem slot conhecido: o nome do campo legível ("Id addon xyz"). */
export function humanizeField(field: string): string {
  const s = field.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
