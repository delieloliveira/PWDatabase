import { useQuery } from '@tanstack/react-query';
import { Trans } from '@lingui/react/macro';
import { metaQuery } from '../api/client';
import type { Locale } from '../i18n/locales';

/** Rodapé: Versão, versões dos arquivos do cliente e data da importação. */
export function Footer({ dataset, locale }: { dataset: string; locale: Locale }) {
  const meta = useQuery(metaQuery(dataset));
  const m = meta.data;
  if (!m) return <footer className="site-footer" />;
  const elementsVersion = m.elementsVersion ?? '?';
  const tasksVersion = m.tasksVersion;
  const title = m.title;
  const cfg = m.elementsCfg ? ` (${m.elementsCfg})` : '';
  // data inválida no banco mostra "?" em vez de derrubar a página (Intl lança RangeError com Invalid Date)
  const date = m.importedAt ? new Date(m.importedAt) : null;
  const importedAt = date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(date) : '?';
  return (
    <footer className="site-footer muted">
      {/* frase inteira no catálogo (ICU); sem tasks.data, a outra frase */}
      {tasksVersion ? (
        <Trans>
          {title} · elements.data v{elementsVersion}
          {cfg} · tasks.data v{tasksVersion} · importado em {importedAt}
        </Trans>
      ) : (
        <Trans>
          {title} · elements.data v{elementsVersion}
          {cfg} · importado em {importedAt}
        </Trans>
      )}
    </footer>
  );
}
