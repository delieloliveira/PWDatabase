import { createPool, type Pool, type PoolOptions, type RowDataPacket } from 'mysql2/promise';
import type { Env } from '../config/env.js';
import { mysqlDatasetReader, type DatasetReader } from './reader.js';
import { buildRegistry, type DatasetInfo } from './registry.js';

function poolOptions(env: Env, database?: string): PoolOptions {
  return {
    host: env.PWDB_DB_HOST,
    port: env.PWDB_DB_PORT,
    user: env.PWDB_DB_USER,
    password: env.PWDB_DB_PASS,
    database,
    charset: 'utf8mb4',
    supportBigNumbers: true,
    bigNumberStrings: false,
    connectionLimit: 5,
  };
}

/**
 * Descobre os bancos `pwdb_*` (como o install.sh fazia), lê a `meta` de cada um e cria um pool por Data set.
 * Data sets novos exigem reiniciar a API.
 */
export async function discoverDatasets(env: Env): Promise<{
  datasets: DatasetInfo[];
  reader: (key: string) => DatasetReader;
  close: () => Promise<void>;
}> {
  const pools = new Map<string, Pool>();
  const admin = createPool(poolOptions(env));
  try {
    const [dbs] = await admin.query<RowDataPacket[]>("SHOW DATABASES LIKE 'pwdb\\_%'");
    const entries: { database: string; meta: Record<string, string> }[] = [];
    for (const row of dbs) {
      const database = String(Object.values(row)[0]);
      const pool = createPool(poolOptions(env, database));
      pools.set(database, pool);
      entries.push({ database, meta: await mysqlDatasetReader(pool).meta() });
    }
    const datasets = buildRegistry(entries, env.PWDB_DEFAULT_VERSION);
    const readers = new Map(datasets.map((d) => [d.key, mysqlDatasetReader(pools.get(d.database)!)]));
    return {
      datasets,
      reader: (key) => readers.get(key)!,
      close: async () => {
        await Promise.all([...pools.values()].map((p) => p.end()));
      },
    };
  } finally {
    await admin.end();
  }
}
