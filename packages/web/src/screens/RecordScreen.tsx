import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { ApiError, recordQuery } from '../api/client';
import { formatChance } from '../game/format';
import { listLabel } from '../i18n/domain';
import { relationLabel } from '../i18n/vocab';
import { useVersion } from '../layout/useVersion';
import { FieldsTable } from '../ui/FieldsTable';
import { formatInteger } from '../ui/format';
import { AddonsView, SetView } from '../ui/ItemParts';
import { ItemLink } from '../ui/ItemLink';
import { Panel } from '../ui/Panel';
import { parseDetailId } from '../ui/detailId';

const ROUTE = {
  item: '/{-$lang}/$version/itens/$id',
  monster: '/{-$lang}/$version/monstros/$id',
  npc: '/{-$lang}/$version/npcs/$id',
  recipe: '/{-$lang}/$version/receitas/$id',
  resource: '/{-$lang}/$version/recursos/$id',
} as const;

/** Qualquer registro do elements.data, mostrado de forma genérica (site/pages/rec.php). */
export function RecordScreen() {
  const { t, i18n } = useLingui();
  const { list, id } = useParams({ from: '/{-$lang}/$version/registros/$list/$id' });
  const { params, ds, locale } = useVersion();
  const navigate = useNavigate();
  const listId = parseDetailId(list);
  const recId = parseDetailId(id);
  const valid = listId !== null && recId !== null;
  const q = useQuery({ ...recordQuery(ds, listId ?? 0, recId ?? 0), enabled: valid });
  const data = q.data;
  const redirect = data && 'redirect' in data ? data.redirect : null;
  const page = data && !('redirect' in data) ? data : null;
  const missing = !valid || (q.error instanceof ApiError && q.error.code === 'NOT_FOUND');
  const notFoundTitle = t`Registro ${list}/${id} não encontrado`;
  const title = page ? page.record.name || `#${page.record.id}` : missing ? notFoundTitle : null;

  useEffect(() => {
    if (redirect) void navigate({ to: ROUTE[redirect.kind], params: { ...params, id: String(redirect.id) }, replace: true });
  }, [redirect?.kind, redirect?.id]);
  useEffect(() => {
    if (title) document.title = t`${title} · PW Database`;
  }, [title, t]);

  if (missing) {
    return (
      <h1>
        <Trans>Registro não encontrado</Trans>
      </h1>
    );
  }
  if (q.isError) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  if (!page) return <p className="muted" aria-busy="true" />;
  const r = page.record;
  const recordId = r.id;
  const addonType = page.addonText?.type;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>{title}</h1>
          <p className="muted">
            {listLabel(i18n, r.listName, r.listLabel)} · <Trans>ID {recordId}</Trans> · <span className="mono">{r.listName}</span>
          </p>
        </div>
      </header>
      {page.addonText && !page.addonText.text && (
        <p className="muted">
          <Trans>Tipo de propriedade {addonType} (configs\item_ext_prop.txt); este tipo ainda não tem texto.</Trans>
        </p>
      )}
      {page.addonText?.text && (
        <Panel title={page.addonText.text}>
          <p className="muted">
            <Trans>Como o jogo mostra: tipo de propriedade {addonType} do configs\item_ext_prop.txt.</Trans>
          </p>
        </Panel>
      )}
      {page.addons && (
        <Panel title={t`Addons`}>
          <AddonsView addons={page.addons} locale={locale} />
        </Panel>
      )}
      {page.set && (
        <Panel title={t`Conjunto`}>
          <SetView set={page.set} />
        </Panel>
      )}
      {page.relations.map((g) => (
        <Panel key={g.rel} title={relationLabel(i18n, g.rel)} count={formatInteger(g.rows.length, locale)}>
          <div className="item-chip-list">
            {g.rows.map((x, i) => (
              <span key={i}>
                <ItemLink item={x.item} id={x.id} amount={x.amount} />
                {x.prob !== null && <span className="tag tag-accent">{formatChance(x.prob, locale)}</span>}
              </span>
            ))}
          </div>
        </Panel>
      ))}
      <FieldsTable fields={page.fields} open={page.relations.length === 0} />
    </>
  );
}
