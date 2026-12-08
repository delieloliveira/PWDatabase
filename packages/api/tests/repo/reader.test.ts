import { expect, test } from 'vitest';
import type { Pool } from 'mysql2/promise';
import { mysqlDatasetReader } from '../../src/datasets/reader.js';

test('Data set sem a tabela task: quests = 0, sem erro', async () => {
  const pool = {
    async query(sql: string) {
      if (sql.includes('FROM task')) throw Object.assign(new Error('no table'), { code: 'ER_NO_SUCH_TABLE' });
      if (sql.includes('FROM grp')) return [[{ key: 'weapons', label: 'Weapons', n: 3 }]];
      return [[{ n: 7 }]];
    },
  } as unknown as Pool;
  const h = await mysqlDatasetReader(pool).homeCounts();
  expect(h.quests).toBe(0);
  expect(h.monsters).toBe(7);
});
