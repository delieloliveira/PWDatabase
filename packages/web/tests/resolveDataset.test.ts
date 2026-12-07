import type { DatasetInfo } from '../src/api/client';
import { defaultVersion, resolveDataset } from '../src/datasets/resolveDataset';
import type { Locale } from '../src/i18n/locales';

const ds: DatasetInfo[] = [
  { key: 'pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true },
  { key: 'pw155_en', version: 'pw155', lang: 'en', title: 'PW 1.5.5', default: false },
  { key: 'pw178', version: 'pw178', lang: 'pt-BR', title: 'PW 1.7.8', default: false },
];

test('idioma com Data set próprio', () =>
  expect(resolveDataset(ds, 'pw155', 'en' as Locale)).toEqual({ dataset: ds[1], contentFallback: false }));

test('sem Data set no idioma, usa o nativo e avisa', () =>
  expect(resolveDataset(ds, 'pw178', 'en' as Locale)).toEqual({ dataset: ds[2], contentFallback: true }));

test('idioma nativo', () => expect(resolveDataset(ds, 'pw155', 'pt-BR')).toEqual({ dataset: ds[0], contentFallback: false }));

test('Versão inexistente', () => expect(resolveDataset(ds, 'pw999', 'pt-BR')).toBeNull());

test('Versão padrão', () => expect(defaultVersion(ds)).toBe('pw155'));
