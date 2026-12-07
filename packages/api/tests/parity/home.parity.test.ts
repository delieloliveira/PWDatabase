import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createPool } from 'mysql2/promise';
import { mysqlDatasetReader } from '../../src/datasets/reader.js';

// Só roda com o banco de desenvolvimento no ar: PWDB_TEST_DB=1 pnpm --filter @pwdb/api test:parity
const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, '..', '..', '.env');
if (process.env.PWDB_TEST_DB === '1' && existsSync(envFile)) process.loadEnvFile(envFile);

describe.runIf(process.env.PWDB_TEST_DB === '1')('paridade: home pw155', () => {
  const pool = createPool({
    host: process.env.PWDB_DB_HOST ?? '127.0.0.1',
    port: Number(process.env.PWDB_DB_PORT ?? 3307),
    user: process.env.PWDB_DB_USER ?? 'pwdb_ro',
    password: process.env.PWDB_DB_PASS ?? 'pwdb_ro_local',
    database: 'pwdb_pw155',
    charset: 'utf8mb4',
  });
  afterAll(() => pool.end());

  test('contagens iguais às do PHP', async () => {
    const api = await mysqlDatasetReader(pool).homeCounts();
    const { groups, ...counts } = JSON.parse(readFileSync(join(here, 'reference', 'home.pw155.json'), 'utf8'));
    expect(api.groups.filter((g) => g.count > 0).map((g) => ({ label: g.label, count: g.count }))).toEqual(groups);
    expect({
      monsters: api.monsters,
      npcs: api.npcs,
      resources: api.resources,
      recipes: api.recipes,
      maps: api.maps,
      quests: api.quests,
    }).toEqual(counts);
  });
});
