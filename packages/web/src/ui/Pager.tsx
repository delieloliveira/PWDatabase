import { Link } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import type { Locale } from '../i18n/locales';
import { formatInteger } from './format';

type SearchUpdate = (prev: Record<string, unknown>) => Record<string, unknown>;

/** « ‹ › » e "página X de Y · N no total"; a página fica na URL (`page`, omitida na 1). */
export function Pager({ page, total, perPage, locale }: { page: number; total: number; perPage: number; locale: Locale }) {
  const { t } = useLingui();
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;
  const to = (p: number): SearchUpdate => (prev) => ({ ...prev, page: p === 1 ? undefined : p });
  const steps: [number, string, string][] = [
    [1, '«', t`Primeira página`],
    [page - 1, '‹', t`Página anterior`],
    [page + 1, '›', t`Próxima página`],
    [pages, '»', t`Última página`],
  ];
  const totalText = formatInteger(total, locale);
  return (
    <nav className="pager" aria-label={t`Paginação`}>
      {steps.map(([p, symbol, label]) =>
        p < 1 || p > pages || p === page ? (
          <span key={label} className="btn btn-secondary is-disabled" aria-hidden="true">
            {symbol}
          </span>
        ) : (
          <Link key={label} to="." search={to(p) as never} className="btn btn-secondary" aria-label={label}>
            {symbol}
          </Link>
        )
      )}
      <span className="muted">
        <Trans>
          página {page} de {pages} · {totalText} no total
        </Trans>
      </span>
    </nav>
  );
}
