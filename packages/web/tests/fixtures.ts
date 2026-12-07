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
