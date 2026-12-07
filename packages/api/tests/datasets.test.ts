import { describe, expect, test } from 'vitest';
import { parseDatabaseName } from '../src/datasets/names.js';
import { buildRegistry } from '../src/datasets/registry.js';

describe('parseDatabaseName', () => {
  test('banco nativo é pt-BR', () =>
    expect(parseDatabaseName('pwdb_pw155')).toEqual({ key: 'pw155', version: 'pw155', lang: 'pt-BR' }));

  test('sufixo de 2 letras é o idioma', () =>
    expect(parseDatabaseName('pwdb_pw155_en')).toEqual({ key: 'pw155_en', version: 'pw155', lang: 'en' }));

  test('nomes fora do padrão são ignorados', () => {
    expect(parseDatabaseName('pwdb_')).toBeNull();
    expect(parseDatabaseName('mysql')).toBeNull();
  });
});

describe('buildRegistry', () => {
  test('meta.title, meta.version e meta.lang têm precedência', () => {
    const [d] = buildRegistry([{ database: 'pwdb_x', meta: { title: 'PW 1.5.5', version: 'pw155', lang: 'en' } }]);
    expect(d).toMatchObject({ key: 'x', database: 'pwdb_x', version: 'pw155', lang: 'en', title: 'PW 1.5.5' });
  });

  test('sem meta.title o título é a chave', () =>
    expect(buildRegistry([{ database: 'pwdb_pw155', meta: {} }])[0].title).toBe('pw155'));

  test('bancos fora do padrão ficam de fora', () =>
    expect(buildRegistry([{ database: 'pwdb_', meta: {} }])).toEqual([]));

  test('padrão: o nativo da versão pedida; senão o primeiro por chave; sempre exatamente um', () => {
    const e = ['pwdb_b_en', 'pwdb_b', 'pwdb_a'].map((database) => ({ database, meta: {} }));
    const defaults = (version?: string) =>
      buildRegistry(e, version)
        .filter((d) => d.default)
        .map((d) => d.key);
    expect(defaults('b')).toEqual(['b']);
    expect(defaults()).toEqual(['a']);
    expect(defaults('zzz')).toEqual(['a']);
  });

  test('ordenado pela chave', () =>
    expect(buildRegistry(['pwdb_b', 'pwdb_a'].map((database) => ({ database, meta: {} }))).map((d) => d.key)).toEqual([
      'a',
      'b',
    ]));
});
