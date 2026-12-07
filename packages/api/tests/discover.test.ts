import { describe, expect, test } from 'vitest';
import type { Pool, PoolOptions } from 'mysql2/promise';
import { discoverDatasets } from '../src/datasets/pools.js';
import type { Env } from '../src/config/env.js';

const ENV: Env = { PORT: 3000, PWDB_DB_HOST: 'h', PWDB_DB_PORT: 3306, PWDB_DB_USER: 'u', PWDB_DB_PASS: '' };

/** Pools falsos: o "admin" (sem database) lista os bancos; os outros respondem à meta ou falham. */
function fakePools(databases: string[], broken: Record<string, string> = {}, showFails = false) {
  const created: { database?: string; ended: boolean }[] = [];
  const createPool = (opts: PoolOptions) => {
    const record = { database: opts.database, ended: false };
    created.push(record);
    const pool = {
      async query(sql: string) {
        if (sql.startsWith('SHOW DATABASES')) {
          if (showFails) throw Object.assign(new Error('ECONNREFUSED'), { code: 'ECONNREFUSED' });
          return [databases.map((d) => ({ 'Database (pwdb\\_%)': d }))];
        }
        const err = broken[opts.database ?? ''];
        if (err) throw Object.assign(new Error(err), { code: err });
        return [[{ k: 'title', v: `T ${opts.database}` }]];
      },
      async end() {
        record.ended = true;
      },
    };
    return pool as unknown as Pool;
  };
  return { created, createPool };
}

describe('discoverDatasets', () => {
  test('um banco pwdb_* sem meta é ignorado (e o pool dele fechado); os outros seguem', async () => {
    const fake = fakePools(['pwdb_pw155', 'pwdb_meio'], { pwdb_meio: 'ER_NO_SUCH_TABLE' });
    const found = await discoverDatasets(ENV, { createPool: fake.createPool });
    expect(found.datasets.map((d) => d.key)).toEqual(['pw155']);
    expect(fake.created.find((c) => c.database === 'pwdb_meio')?.ended).toBe(true);
  });

  test('nome fora do padrão não ganha pool', async () => {
    const fake = fakePools(['pwdb_', 'pwdb_pw155']);
    await discoverDatasets(ENV, { createPool: fake.createPool });
    expect(fake.created.map((c) => c.database)).not.toContain('pwdb_');
  });

  test('falha geral fecha todos os pools antes de relançar', async () => {
    const fake = fakePools([], {}, true);
    await expect(discoverDatasets(ENV, { createPool: fake.createPool })).rejects.toThrow('ECONNREFUSED');
    expect(fake.created.every((c) => c.ended)).toBe(true);
  });
});
