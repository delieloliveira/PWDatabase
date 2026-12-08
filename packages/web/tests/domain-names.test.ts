import { i18n } from '@lingui/core';
import { activateNativeLocale } from '../src/i18n/locales';
import { groupLabel, listLabel } from '../src/i18n/domain';

beforeAll(() => activateNativeLocale());

/** Todas as listas que aparecem na árvore de itens do pw155 (docs/nomes-pt-br.md). */
const TREE_LISTS = [
  'WEAPON_ESSENCE', 'ARMOR_ESSENCE', 'DECORATION_ESSENCE', 'FASHION_ESSENCE', 'FLYSWORD_ESSENCE', 'WINGMANWING_ESSENCE',
  'MEDICINE_ESSENCE', 'AUTOHP_ESSENCE', 'AUTOMP_ESSENCE', 'MATERIAL_ESSENCE', 'FACTION_MATERIAL_ESSENCE',
  'DAMAGERUNE_ESSENCE', 'ARMORRUNE_ESSENCE', 'ELEMENT_ESSENCE', 'STONE_ESSENCE', 'REFINE_TICKET_ESSENCE', 'SHARPENER_ESSENCE',
  'PROJECTILE_ESSENCE', 'QUIVER_ESSENCE', 'SKILLTOME_ESSENCE', 'SKILLMATTER_ESSENCE', 'BIBLE_ESSENCE',
  'PET_EGG_ESSENCE', 'PET_FOOD_ESSENCE', 'PET_FACETICKET_ESSENCE', 'GOBLIN_ESSENCE', 'GOBLIN_EQUIP_ESSENCE', 'GOBLIN_EXPPILL_ESSENCE',
  'TASKMATTER_ESSENCE', 'TASKDICE_ESSENCE', 'TASKNORMALMATTER_ESSENCE',
  'TOWNSCROLL_ESSENCE', 'REVIVESCROLL_ESSENCE', 'TOSSMATTER_ESSENCE', 'FACETICKET_ESSENCE', 'FACEPILL_ESSENCE',
  'GM_GENERATOR_ESSENCE', 'FIREWORKS_ESSENCE', 'WAR_TANKCALLIN_ESSENCE', 'DESTROYING_ESSENCE', 'SPEAKER_ESSENCE',
  'DOUBLE_EXP_ESSENCE', 'TRANSMITSCROLL_ESSENCE', 'DYE_TICKET_ESSENCE', 'SELL_CERTIFICATE_ESSENCE', 'TARGET_ITEM_ESSENCE',
  'LOOK_INFO_ESSENCE', 'INC_SKILL_ABILITY_ESSENCE', 'WEDDING_BOOKCARD_ESSENCE', 'WEDDING_INVITECARD_ESSENCE',
  'CONGREGATE_ESSENCE', 'FORCE_TOKEN_ESSENCE', 'DYNSKILLEQUIP_ESSENCE', 'MONEY_CONVERTIBLE_ESSENCE',
  'MONSTER_SPIRIT_ESSENCE', 'POKER_DICE_ESSENCE', 'POKER_ESSENCE', 'SHOP_TOKEN_ESSENCE', 'UNIVERSAL_TOKEN_ESSENCE',
  'ASTROLABE_ESSENCE', 'ASTROLABE_RANDOM_ADDON_ESSENCE', 'ASTROLABE_INC_INNER_POINT_VALUE_ESSENCE', 'ASTROLABE_INC_EXP_ESSENCE',
  'ITEM_PACKAGE_BY_PROFESSION_ESSENCE', 'FIREWORKS2_ESSENCE', 'FIX_POSITION_TRANSMIT_ESSENCE',
];

test.each(TREE_LISTS)('lista %s tem nome em pt-BR (não cai no rótulo do importador)', (name) => {
  expect(listLabel(i18n, name, '<fallback>')).not.toBe('<fallback>');
});

test('nomes das listas são únicos (a árvore não mostra dois tipos iguais)', () => {
  const names = TREE_LISTS.map((n) => listLabel(i18n, n, n));
  expect(new Set(names).size).toBe(names.length);
});

test.each([
  ['AUTOHP_ESSENCE', 'Amuleto de HP'],
  ['TOWNSCROLL_ESSENCE', 'Portal da Cidade'],
  ['STONE_ESSENCE', 'Pedra'],
  ['TASKDICE_ESSENCE', 'Pacote de Quest'],
  ['TASKNORMALMATTER_ESSENCE', 'Item de Quest Comum'],
])('lista %s → %s', (name, want) => expect(listLabel(i18n, name, '')).toBe(want));

test.each([
  ['potions', 'Poções e Amuletos'],
  ['gems', 'Pedras, Amuletos e Runas'],
])('grupo %s → %s', (key, want) => expect(groupLabel(i18n, key, '')).toBe(want));
