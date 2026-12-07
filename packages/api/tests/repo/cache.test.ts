import { expect, test } from 'vitest';
import type { Pool } from 'mysql2/promise';
import { DatasetRepo } from '../../src/repo/repo.js';

/** Pool falso: a primeira consulta falha (banco reiniciando), as seguintes respondem. */
function flakyPool(answer: (sql: string) => unknown[], failures = 1): Pool {
  let left = failures;
  return {
    async query(sql: string) {
      if (left > 0) {
        left--;
        throw Object.assign(new Error('ECONNRESET'), { code: 'ECONNRESET' });
      }
      return [answer(sql)];
    },
  } as unknown as Pool;
}

const LIST_ROW = { idx: 3, name: 'WEAPON_ESSENCE', label: 'Weapon', row_count: 1, is_item: 1, grp: 'weapons', fields: '["ID"]', types: '["int32"]' };

test('falha passageira em lists() não fica guardada no cache', async () => {
  const repo = new DatasetRepo(flakyPool(() => [LIST_ROW]));
  await expect(repo.lists()).rejects.toThrow('ECONNRESET');
  expect((await repo.lists()).get(3)?.name).toBe('WEAPON_ESSENCE');
});

test('falha passageira em mapNames() não fica guardada', async () => {
  const repo = new DatasetRepo(flakyPool(() => [{ path: 'world', name: 'Mundo' }]));
  await expect(repo.mapNames()).rejects.toThrow();
  expect((await repo.mapNames()).get('world')).toBe('Mundo');
});

test('caps(): erro de conexão não vira natural=false para sempre', async () => {
  const repo = new DatasetRepo(flakyPool(() => [{ n: 'a' }]));
  await expect(repo.caps()).rejects.toThrow();
  expect((await repo.caps()).natural).toBe(true);
});

test('caps(): função natural_sort_key inexistente (1305) → natural=false', async () => {
  const pool = {
    async query(sql: string) {
      if (sql.includes('natural_sort_key')) throw Object.assign(new Error('FUNCTION does not exist'), { code: 'ER_SP_DOES_NOT_EXIST', errno: 1305 });
      return [[]];
    },
  } as unknown as Pool;
  expect(await new DatasetRepo(pool).caps()).toEqual({ natural: false, addonTable: false, refineColumn: false });
});
