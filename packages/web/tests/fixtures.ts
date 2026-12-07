import type { DatasetInfo, DatasetMeta, HomeCounts } from '../src/api/client';

export const DATASETS: DatasetInfo[] = [{ key: 'pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true }];

export const META: DatasetMeta = {
  title: 'PW 1.5.5',
  elementsVersion: '145',
  elementsCfg: 'PW_1.5.3_v145.cfg',
  tasksVersion: '124',
  importedAt: '2026-12-07T21:27:06Z',
};

export const HOME: HomeCounts = {
  groups: [
    { key: 'weapons', label: 'Weapons', count: 2611 },
    { key: 'armor', label: 'Armor', count: 2515 },
    { key: 'ammo', label: 'Ammo', count: 0 },
  ],
  monsters: 7746,
  npcs: 4491,
  resources: 1520,
  recipes: 7676,
  maps: 70,
  quests: 13951,
};

export const TREE = {
  group: { key: 'weapons', label: 'Weapons' },
  lists: [
    {
      idx: 3,
      name: 'WEAPON_ESSENCE',
      label: 'Weapon',
      count: 2611,
      majors: [
        { id: 13, name: 'Espadas', count: 144, subs: [{ id: 96, name: 'Espada Longa', count: 144 }] },
        { id: 9, name: 'Lâminas', count: 2467, subs: [{ id: 99, name: 'Lâmina Dupla', count: 2000 }, { id: 98, name: 'Lâmina Curta', count: 467 }] },
      ],
    },
  ],
};

export const ITEMS_PAGE = {
  rows: [
    { id: 16083, name: 'Espada do Teste', icon: 10, color: 2, list: 3, listName: 'WEAPON_ESSENCE', listLabel: 'Weapon', sub: 96, subName: 'Espada Longa', grade: 1, reqLevel: 5 },
    { id: 16084, name: 'Lâmina Sem Tipo', icon: -1, color: 0, list: 3, listName: 'WEAPON_ESSENCE', listLabel: 'Weapon', sub: null, subName: null, grade: null, reqLevel: null },
  ],
  total: 2611,
  page: 2,
  perPage: 50,
};

export const CLASSES = Array.from({ length: 12 }, (_, id) => ({ id, dbName: `Classe ${id}` }));
