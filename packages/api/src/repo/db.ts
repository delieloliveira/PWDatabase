import type { Pool, RowDataPacket } from 'mysql2/promise';

/** `?,?,?` para um `IN (...)` com um placeholder por valor. Lista vazia é erro: quem chama não consulta. */
export function inPlaceholders(n: number): string {
  if (n <= 0) throw new Error('inPlaceholders: lista vazia');
  return Array.from({ length: n }, () => '?').join(',');
}

/**
 * Consulta pelo protocolo de texto (pool.query), como o PDO do PHP: colunas FLOAT chegam como o MariaDB as
 * escreve ("0.29105"), e não como o float32 alargado do protocolo binário, o que mudaria as porcentagens.
 */
export async function rows<T = RowDataPacket>(pool: Pool, sql: string, args: unknown[] = []): Promise<T[]> {
  const [result] = await pool.query<RowDataPacket[]>(sql, args);
  return result as T[];
}

export async function first<T = RowDataPacket>(pool: Pool, sql: string, args: unknown[] = []): Promise<T | null> {
  return (await rows<T>(pool, sql, args))[0] ?? null;
}
