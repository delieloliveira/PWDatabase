import { createPool as mysqlCreatePool, type Pool, type PoolOptions, type RowDataPacket } from 'mysql2/promise';
import type { Env } from '../config/env.js';
import { parseDatabaseName } from './names.js';
import { mysqlDatasetReader, type DatasetReader } from './reader.js';
import { buildRegistry, type DatasetInfo } from './registry.js';
import { DatasetRepo } from '../repo/repo.js';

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

export interface DiscoverDeps {
  /** Fábrica de pools; os testes passam uma falsa. */
  createPool?: (opts: PoolOptions) => Pool;
  /** Aviso de um banco ignorado (padrão: console.warn). */
  warn?: (message: string, err?: unknown) => void;
}

/**
 * Descobre os bancos `pwdb_*` (como o install.sh fazia), lê a `meta` de cada um e cria um pool por Data set.
 * Um banco que não responde à `meta` (importação em andamento, backup sem tabelas) é ignorado com um aviso,
 * sem derrubar os outros. Se a própria listagem falha, todos os pools são fechados antes de relançar.
 * Data sets novos exigem reiniciar a API.
 */
export async function discoverDatasets(
  env: Env,
  { createPool = mysqlCreatePool, warn = (m, e) => console.warn(m, e) }: DiscoverDeps = {}
): Promise<{
  datasets: DatasetInfo[];
  reader: (key: string) => DatasetReader;
  repo: (key: string) => DatasetRepo;
  close: () => Promise<void>;
}> {
  const pools = new Map<string, Pool>();
  const closeAll = () => Promise.all([...pools.values()].map((p) => p.end())).then(() => undefined);
  const admin = createPool(poolOptions(env));
  try {
    const [dbs] = await admin.query<RowDataPacket[]>("SHOW DATABASES LIKE 'pwdb\\_%'");
    const entries: { database: string; meta: Record<string, string> }[] = [];
    for (const row of dbs) {
      const database = String(Object.values(row)[0]);
      if (!parseDatabaseName(database)) continue;
      const pool = createPool(poolOptions(env, database));
      try {
        entries.push({ database, meta: await mysqlDatasetReader(pool).meta() });
        pools.set(database, pool);
      } catch (err) {
        warn(`Data set ${database} ignorado: não foi possível ler a tabela meta`, err);
        await pool.end();
      }
    }
    const datasets = buildRegistry(entries, env.PWDB_DEFAULT_VERSION);
    if (datasets.length === 0) warn('Nenhum Data set pwdb_* encontrado: confira o GRANT do usuário e a importação');
    const readers = new Map(datasets.map((d) => [d.key, mysqlDatasetReader(pools.get(d.database)!)]));
    const repos = new Map(datasets.map((d) => [d.key, new DatasetRepo(pools.get(d.database)!)]));
    return { datasets, reader: (key) => readers.get(key)!, repo: (key) => repos.get(key)!, close: closeAll };
  } catch (err) {
    await closeAll();
    throw err;
  } finally {
    await admin.end();
  }
}
