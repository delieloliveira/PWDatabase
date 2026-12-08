import { useQuery } from '@tanstack/react-query';
import { Trans, useLingui } from '@lingui/react/macro';
import { metaQuery } from '../api/client';
import type { Locale } from '../i18n/locales';

/** Rodapé: Versão, versões dos arquivos do cliente e data da importação. */
export function Footer({ dataset, locale }: { dataset: string; locale: Locale }) {
  const { t } = useLingui();
  const meta = useQuery(metaQuery(dataset));
  const m = meta.data;
  if (!m) return <footer className="site-footer" />;
  const elementsVersion = m.elementsVersion ?? '?';
  const tasksVersion = m.tasksVersion;
  const elements = t`elements.data v${elementsVersion}` + (m.elementsCfg ? ` (${m.elementsCfg})` : '');
  const tasks = tasksVersion ? ` · ${t`tasks.data v${tasksVersion}`}` : '';
  // data inválida no banco mostra "?" em vez de derrubar a página (Intl lança RangeError com Invalid Date)
  const date = m.importedAt ? new Date(m.importedAt) : null;
  const importedAt = date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(date) : '?';
  return (
    <footer className="site-footer muted">
      {m.title} · {elements}
      {tasks} · <Trans>importado em {importedAt}</Trans>
    </footer>
  );
}
