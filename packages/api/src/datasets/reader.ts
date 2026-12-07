import type { Pool, RowDataPacket } from 'mysql2/promise';

export type HomeCounts = {
  groups: { key: string; label: string; count: number }[];
  monsters: number;
  npcs: number;
  resources: number;
  recipes: number;
  maps: number;
  quests: number;
};

/** Leitura de um Data set. As rotas só falam com esta interface; os testes trocam por uma falsa. */
export interface DatasetReader {
  meta(): Promise<Record<string, string>>;
  homeCounts(): Promise<HomeCounts>;
}

async function count(pool: Pool, sql: string): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(sql);
  return Number(rows[0]?.n ?? 0);
}

/** Data sets antigos podem não ter a tabela de quests; aí a contagem é zero. */
async function countOptional(pool: Pool, sql: string): Promise<number> {
  try {
    return await count(pool, sql);
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_NO_SUCH_TABLE') return 0;
    throw err;
  }
}

/** Consultas portadas de site/pages/home.php e de page_foot() em site/inc/app.php. */
export function mysqlDatasetReader(pool: Pool): DatasetReader {
  return {
    async meta() {
      const [rows] = await pool.query<RowDataPacket[]>('SELECT k, v FROM meta');
      const out: Record<string, string> = {};
      for (const r of rows) out[String(r.k)] = String(r.v ?? '');
      return out;
    },

    async homeCounts() {
      const [groups] = await pool.query<RowDataPacket[]>(
        'SELECT g.`key`, g.label, COUNT(i.id) n FROM grp g LEFT JOIN item i ON i.grp = g.`key` GROUP BY g.`key`, g.label, g.ord ORDER BY g.ord'
      );
      const [monsters, npcs, resources, recipes, maps, quests] = await Promise.all([
        count(pool, 'SELECT COUNT(*) n FROM mob'),
        count(pool, "SELECT COUNT(*) n FROM npc WHERE name <> ''"),
        count(pool, 'SELECT COUNT(*) n FROM mine'),
        count(pool, 'SELECT COUNT(*) n FROM recipe'),
        count(pool, 'SELECT COUNT(*) n FROM map'),
        countOptional(pool, 'SELECT COUNT(*) n FROM task WHERE parent = 0'),
      ]);
      return {
        groups: groups.map((g) => ({ key: String(g.key), label: String(g.label), count: Number(g.n) })),
        monsters,
        npcs,
        resources,
        recipes,
        maps,
        quests,
      };
    },
  };
}
