import { afterAll, describe, expect, test } from 'vitest';
import { inPlaceholders } from '../../src/repo/db.js';
import { buildWhere } from '../../src/repo/where.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { devPool, withDb } from './devdb.js';

test('inPlaceholders', () => {
  expect(inPlaceholders(3)).toBe('?,?,?');
  expect(() => inPlaceholders(0)).toThrow();
});

describe('buildWhere (where_text do PHP, em dados)', () => {
  const names = new Map([['world', 'Mundo']]);
  const row = (map: string, points: number) => ({ map, points, x: -3000, y: 125, z: 100 });
  test('um ponto traz a coordenada de exibição', () =>
    expect(buildWhere([row('world', 1)], names, 2)).toEqual({
      maps: [{ path: 'world', name: 'Mundo', points: 1, at: { x: 100, y: 560, h: 13 } }],
      more: 0,
    }));
  test('vários pontos: só a contagem; mapa sem nome usa o caminho', () =>
    expect(buildWhere([row('a26', 12)], names, 2)).toEqual({ maps: [{ path: 'a26', name: 'a26', points: 12, at: null }], more: 0 }));
  test('mais mapas que o máximo: "+N"', () =>
    expect(buildWhere([row('a', 3), row('b', 2), row('c', 1)], names, 2).more).toBe(1));
  test('sem linhas', () => expect(buildWhere(undefined, names, 2)).toEqual({ maps: [], more: 0 }));
});

withDb('DatasetRepo no banco de desenvolvimento', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  test('listas por índice e por nome (cache)', async () => {
    const weapon = await repo.listIdx('WEAPON_ESSENCE');
    expect(weapon).toBe(3);
    expect((await repo.lists()).get(3)?.isItem).toBe(true);
    expect(await repo.lists()).toBe(await repo.lists());
  });
  test('capacidades do banco', async () =>
    expect(await repo.caps()).toEqual({ natural: true, addonTable: true, refineColumn: true }));
  test('RecordRef.kind pelo nome da lista', async () => {
    const monster = (await repo.listIdx('MONSTER_ESSENCE'))!;
    expect((await repo.recordRef(monster, 1004, null)).kind).toBe('monster');
    expect((await repo.recordRef(3, 12, null)).kind).toBe('item');
    expect((await repo.recordRef(0, 753, null)).kind).toBe('record');
  });
  test('record lê os valores com o is_int do PHP', async () => {
    const r = await repo.record(3, 12);
    expect(r?.name).toBe('☆Lâmina de Ferro Revestido');
    expect(r?.values.get('level')).toEqual({ int: true, value: expect.any(Number) });
  });
  test('textos de addon', async () => expect((await repo.addonTexts([753])).get(753)).toBe('Ataque físico +2'));
  test('itemsById e lista vazia sem consulta', async () => {
    expect((await repo.itemsById([12])).get(12)).toMatchObject({ id: 12, name: '☆Lâmina de Ferro Revestido' });
    expect((await repo.itemsById([])).size).toBe(0);
  });
});
