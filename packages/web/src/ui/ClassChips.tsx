import { useQuery } from '@tanstack/react-query';
import { Trans, useLingui } from '@lingui/react/macro';
import { classesQuery } from '../api/client';
import { className } from '../i18n/domain';
import { useVersion } from '../layout/useVersion';

/**
 * "Usado por": as classes que podem usar acesas, as outras apagadas; um chip só quando todas podem.
 * `strike`: as que não podem ficam com contorno e riscadas (herói da página do item).
 */
export function ClassChips({ classes, strike = false }: { classes: { all: boolean; ids: number[] }; strike?: boolean }) {
  const { i18n, t } = useLingui();
  const { ds } = useVersion();
  const all = useQuery(classesQuery(ds)).data ?? [];
  if (classes.all) {
    return (
      <span className="tag tag-accent">
        <Trans>Todas as classes</Trans>
      </span>
    );
  }
  if (classes.ids.length === 0) {
    return (
      <span className="muted">
        <Trans>nenhuma</Trans>
      </span>
    );
  }
  const on = new Set(classes.ids);
  // os chips mostram acesas e apagadas pela cor; o leitor de tela recebe só a lista das que podem usar
  return (
    <>
      <span className="class-chips" aria-hidden="true">
        {all.map((c) => (
          <span key={c.id} className={`tag ${on.has(c.id) ? 'tag-accent is-on' : strike ? 'tag-struck is-off' : 'tag-neutral is-off'}`}>
            {className(i18n, c.id, c.dbName)}
          </span>
        ))}
      </span>
      <ul className="sr-only" aria-label={t`Classes que podem usar`}>
        {all
          .filter((c) => on.has(c.id))
          .map((c) => (
            <li key={c.id}>{className(i18n, c.id, c.dbName)}</li>
          ))}
      </ul>
    </>
  );
}
