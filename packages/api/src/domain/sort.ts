/**
 * Uma coluna ordenável: expressão (ou expressões) do ORDER BY, condição de "célula vazia" (essas linhas vão
 * para o fim nos dois sentidos) e se é numérica (texto usa natural_sort_key quando o banco tem).
 * O parâmetro `sort` da URL só escolhe a chave deste mapa fechado: nunca entra no SQL.
 */
export type SortColumn = { sql: string | string[]; blank?: string; numeric?: boolean };

/** Coluna de nome: sem espaços nas pontas (inclusive o espaço largo U+3000); nomes vazios por último. */
export function sortName(col: string): SortColumn {
  const e = `REGEXP_REPLACE(${col}, '^[[:space:]　]+|[[:space:]　]+$', '')`;
  return { sql: e, blank: `COALESCE(${e}, '') = ''` };
}

/** ORDER BY da coluna escolhida (porte de sort_sql em site/inc/app.php); chave desconhecida → `fallback`. */
export function orderBy(
  cols: Record<string, SortColumn>,
  sort: string | undefined,
  dir: 'asc' | 'desc',
  fallback: string,
  tie: string,
  natural: boolean
): string {
  if (sort === undefined || !Object.hasOwn(cols, sort)) return fallback;
  const c = cols[sort];
  const nat = !c.numeric && natural;
  const parts: string[] = [];
  if (c.blank) parts.push(`(${c.blank})`);
  for (const e of Array.isArray(c.sql) ? c.sql : [c.sql]) {
    parts.push((nat ? `natural_sort_key(${e})` : e) + (dir === 'desc' ? ' DESC' : ''));
  }
  parts.push(tie);
  return parts.join(', ');
}
