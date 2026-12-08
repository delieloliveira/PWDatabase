import { useId, type ReactNode } from 'react';
import { Trans } from '@lingui/react/macro';
import type { Locale } from '../i18n/locales';
import { formatInteger } from './format';

/** Um painel com título e contagem; é uma região nomeada pelo título (navegável por leitor de tela). */
export function Panel({ title, count, id: anchor, children }: { title: ReactNode; count?: string; id?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section id={anchor} className="card panel-card" aria-labelledby={id}>
      <h2 className="panel-title" id={id}>
        {title} {count !== undefined && <span className="tag tag-neutral">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

/** "Mostrando 300 de 306." quando a API cortou a lista no limite do PHP. */
export function ShowingNote({ shown, total, locale }: { shown: number; total: number; locale: Locale }) {
  if (total <= shown) return null;
  const s = formatInteger(shown, locale);
  const t = formatInteger(total, locale);
  return (
    <p className="muted">
      <Trans>
        Mostrando {s} de {t}.
      </Trans>
    </p>
  );
}
