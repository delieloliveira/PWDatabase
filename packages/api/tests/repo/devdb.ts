import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe } from 'vitest';
import { createPool, type Pool } from 'mysql2/promise';

// Testes que leem o banco de desenvolvimento (docker-compose.dev.yml): PWDB_TEST_DB=1 pnpm test
export const DEV_DB = process.env.PWDB_TEST_DB === '1';
const envFile = join(import.meta.dirname, '..', '..', '.env');
if (DEV_DB && existsSync(envFile)) process.loadEnvFile(envFile);

export const withDb = (name: string, fn: () => void) => describe.runIf(DEV_DB)(name, fn);

export function devPool(database = 'pwdb_pw155'): Pool {
  return createPool({
    host: process.env.PWDB_DB_HOST ?? '127.0.0.1',
    port: Number(process.env.PWDB_DB_PORT ?? 3307),
    user: process.env.PWDB_DB_USER ?? 'pwdb_ro',
    password: process.env.PWDB_DB_PASS ?? 'pwdb_ro_local',
    database,
    charset: 'utf8mb4',
    supportBigNumbers: true,
    bigNumberStrings: false,
  });
}
