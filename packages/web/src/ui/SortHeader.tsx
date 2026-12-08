import { Link } from '@tanstack/react-router';
import { useLingui } from '@lingui/react/macro';

/**
 * Cabeçalho de coluna ordenável no servidor: o 1º clique ordena ascendente, o seguinte descendente, e a lista
 * volta para a página 1. `aria-sort` indica a coluna ativa.
 */
export function SortHeader({
  col,
  label,
  sort,
  dir,
  numeric = false,
}: {
  col: string;
  label: string;
  sort: string | undefined;
  dir: 'asc' | 'desc' | undefined;
  numeric?: boolean;
}) {
  const { t } = useLingui();
  const on = sort === col;
  const next = on && dir !== 'desc' ? 'desc' : 'asc';
  const what = label.toLocaleLowerCase();
  const hint = next === 'desc' ? t`Ordenar por ${what}, maior primeiro` : t`Ordenar por ${what}`;
  return (
    <th className={numeric ? 'num' : undefined} aria-sort={on ? (dir === 'desc' ? 'descending' : 'ascending') : undefined}>
      <Link to="." search={((prev: Record<string, unknown>) => ({ ...prev, sort: col, dir: next, page: undefined })) as never} className="sort-link" title={hint}>
        {label}
      </Link>
    </th>
  );
}
