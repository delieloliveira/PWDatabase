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

/** Abreviações dos requisitos na faixa-resumo do item (o nome completo vai no title). */
const REQUIREMENT_ABBRS: Record<string, MessageDescriptor> = {
  strength: msg({ id: 'req.abbr.strength', message: 'For' }),
  dexterity: msg({ id: 'req.abbr.dexterity', message: 'Des' }),
  magic: msg({ id: 'req.abbr.magic', message: 'Mag' }),
  vitality: msg({ id: 'req.abbr.vitality', message: 'Vit' }),
  reputation: msg({ id: 'req.abbr.reputation', message: 'Rep' }),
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
export const requirementAbbr = pick(REQUIREMENT_ABBRS);
export const addonGroupLabel = pick(ADDON_GROUPS);
export const questKindLabel = pick(QUEST_KINDS);
export const relationLabel = pick(RELATIONS);

/** Campo de addon avulso sem slot conhecido: o nome do campo legível ("Id addon xyz"). */
export function humanizeField(field: string): string {
  const s = field.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const MONSTER_STATS: Record<string, MessageDescriptor> = {
  level: msg({ id: 'mstat.level', message: 'Nível' }),
  hp: msg({ id: 'mstat.hp', message: 'HP' }),
  exp: msg({ id: 'mstat.exp', message: 'Experiência' }),
  spirit: msg({ id: 'mstat.spirit', message: 'Espírito' }),
  coins: msg({ id: 'mstat.coins', message: 'Moedas' }),
  physicalAttack: msg({ id: 'mstat.physicalAttack', message: 'Ataque físico' }),
  magicAttack: msg({ id: 'mstat.magicAttack', message: 'Ataque mágico' }),
  physicalDefense: msg({ id: 'mstat.physicalDefense', message: 'Defesa física' }),
  magicDefense: msg({ id: 'mstat.magicDefense', message: 'Defesa mágica' }),
  accuracy: msg({ id: 'mstat.accuracy', message: 'Precisão' }),
  evasion: msg({ id: 'mstat.evasion', message: 'Esquiva' }),
  attackRange: msg({ id: 'mstat.attackRange', message: 'Alcance' }),
  attackSpeed: msg({ id: 'mstat.attackSpeed', message: 'Velocidade de ataque' }),
  speed: msg({ id: 'mstat.speed', message: 'Velocidade' }),
  behaviour: msg({ id: 'mstat.behaviour', message: 'Comportamento' }),
  hpRegen: msg({ id: 'mstat.hpRegen', message: 'Regeneração de HP' }),
  metal: msg({ id: 'element.metal', message: 'Metal' }),
  wood: msg({ id: 'element.wood', message: 'Madeira' }),
  water: msg({ id: 'element.water', message: 'Água' }),
  fire: msg({ id: 'element.fire', message: 'Fogo' }),
  earth: msg({ id: 'element.earth', message: 'Terra' }),
};

const SERVICES: Record<string, MessageDescriptor> = {
  sell: msg({ id: 'service.sell', message: 'Vende' }),
  buy: msg({ id: 'service.buy', message: 'Compra' }),
  repair: msg({ id: 'service.repair', message: 'Conserta' }),
  install: msg({ id: 'service.install', message: 'Engasta' }),
  uninstall: msg({ id: 'service.uninstall', message: 'Desengasta' }),
  task_out: msg({ id: 'service.task_out', message: 'Entrega quests' }),
  task_in: msg({ id: 'service.task_in', message: 'Recebe quests' }),
  task_matter: msg({ id: 'service.task_matter', message: 'Itens de quest' }),
  skill: msg({ id: 'service.skill', message: 'Ensina habilidades' }),
  heal: msg({ id: 'service.heal', message: 'Cura' }),
  transmit: msg({ id: 'service.transmit', message: 'Teletransporte' }),
  transport: msg({ id: 'service.transport', message: 'Transporte' }),
  proxy: msg({ id: 'service.proxy', message: 'Procurador' }),
  storage: msg({ id: 'service.storage', message: 'Armazém' }),
  make: msg({ id: 'service.make', message: 'Cria' }),
  decompose: msg({ id: 'service.decompose', message: 'Decompõe' }),
  identify: msg({ id: 'service.identify', message: 'Identifica' }),
  war_towerbuild: msg({ id: 'service.war_towerbuild', message: 'Torres de guerra' }),
  resetprop: msg({ id: 'service.resetprop', message: 'Redistribui atributos' }),
  petname: msg({ id: 'service.petname', message: 'Nome de mascote' }),
  petlearnskill: msg({ id: 'service.petlearnskill', message: 'Habilidades de mascote' }),
  petforgetskill: msg({ id: 'service.petforgetskill', message: 'Esquecer habilidade de mascote' }),
  equipbind: msg({ id: 'service.equipbind', message: 'Vincula equipamento' }),
  equipdestroy: msg({ id: 'service.equipdestroy', message: 'Destrói vínculo' }),
  equipundestroy: msg({ id: 'service.equipundestroy', message: 'Restaura vínculo' }),
  talk: msg({ id: 'service.talk', message: 'Conversa' }),
  engrave: msg({ id: 'service.engrave', message: 'Gravação' }),
  cross_server: msg({ id: 'service.cross_server', message: 'Entre servidores' }),
  force: msg({ id: 'service.force', message: 'Forças' }),
  randprop: msg({ id: 'service.randprop', message: 'Atributos aleatórios' }),
  goblin_skill: msg({ id: 'service.goblin_skill', message: 'Habilidades de gênio' }),
};

export const monsterStatLabel = pick(MONSTER_STATS);
/** Serviço do NPC pelo nome do campo (sell, make, task_out…); sem tradução, o nome do campo legível. */
export const serviceLabel = (i18n: I18n, core: string) => (SERVICES[core] ? i18n._(SERVICES[core]) : humanizeField(core));

const QUEST_VOCAB: Record<string, MessageDescriptor> = {
  ratio: msg({ id: 'reward.variant.ratio', message: 'Pela proporção de conclusão' }),
  items: msg({ id: 'reward.variant.items', message: 'Pelos itens entregues' }),
  event: msg({ id: 'reward.variant.event', message: 'Pela pontuação do evento' }),
  carrier: msg({ id: 'reward.variant.carrier', message: 'Pelo HP da escolta' }),
  deliver: msg({ id: 'talk.deliver', message: 'Ao aceitar' }),
  unqualified: msg({ id: 'talk.unqualified', message: 'Sem os requisitos' }),
  deliver_item: msg({ id: 'talk.deliver_item', message: 'Entrega de item' }),
  progress: msg({ id: 'talk.progress', message: 'Em andamento' }),
  award: msg({ id: 'talk.award', message: 'Recompensa' }),
};
export const questVocab = pick(QUEST_VOCAB);
