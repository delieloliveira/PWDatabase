import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { searchQuery } from '../api/client';
import { levelRange } from '../game/format';
import { listLabel } from '../i18n/domain';
import { useVersion } from '../layout/useVersion';
import { formatInteger } from '../ui/format';
import { ItemLink } from '../ui/ItemLink';
import { Pager } from '../ui/Pager';
import { Panel } from '../ui/Panel';
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { SortHeader } from '../ui/SortHeader';

/** Busca (site/pages/search.php): ID exato vai direto para o Item ou a Quest; texto lista os três painéis. */
export function SearchScreen() {
  const { t, i18n } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/busca' });
  const { params, ds, locale } = useVersion();
  const navigate = useNavigate();
  const q = s.q.trim();
  const res = useQuery({ ...searchQuery(ds, { q, page: s.page, sort: s.sort, dir: s.dir }), enabled: q !== '' });
  const data = res.data;
  const redirect = data && 'redirect' in data ? data.redirect : null;

  useEffect(() => {
    document.title = q ? t`Busca: ${q} · PW Database` : t`Busca · PW Database`;
  }, [q, t]);
  useEffect(() => {
    if (!redirect) return;
    const id = String(redirect.id);
    if (redirect.kind === 'item') void navigate({ to: '/{-$lang}/$version/itens/$id', params: { ...params, id }, replace: true });
    else void navigate({ to: '/{-$lang}/$version/quests/$id', params: { ...params, id }, replace: true });
    // só quando chega um redirecionamento novo
  }, [redirect?.kind, redirect?.id]);

  if (q === '') {
    return (
      <>
        <h1>
          <Trans>Busca</Trans>
        </h1>
        <p className="muted">
          <Trans>Digite o nome de um item, quest, monstro ou NPC, ou um ID, na caixa de busca.</Trans>
        </p>
      </>
    );
  }
  if (res.isError) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  const result = data && !('redirect' in data) ? data : null;
  const n = (v: number) => formatInteger(v, locale);
  const empty = result && result.items.total === 0 && result.quests.rows.length === 0 && result.records.rows.length === 0;
  return (
    <>
      <h1>
        <Trans>Busca: {q}</Trans>
      </h1>
      {result && result.items.total > 0 && (
        <Panel title={t`Itens`} count={n(result.items.total)}>
          <Pager page={result.items.page} total={result.items.total} perPage={result.items.perPage} locale={locale} />
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <SortHeader col="name" label={t`Nome`} sort={s.sort} dir={s.dir} />
                  <SortHeader col="type" label={t`Tipo`} sort={s.sort} dir={s.dir} />
                  <SortHeader col="lv" label={t`Nível`} sort={s.sort} dir={s.dir} numeric />
                  <SortHeader col="grade" label={t`Grade`} sort={s.sort} dir={s.dir} numeric />
                  <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
                </tr>
              </thead>
              <tbody>
                {result.items.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <ItemLink item={r} />
                    </td>
                    <td className="muted">{listLabel(i18n, r.listName, r.listLabel)}</td>
                    <td className="num">{r.reqLevel ?? ''}</td>
                    <td className="num">{r.grade ?? ''}</td>
                    <td className="num">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={result.items.page} total={result.items.total} perPage={result.items.perPage} locale={locale} bottom />
        </Panel>
      )}
      {result && result.quests.rows.length > 0 && (
        <Panel title={t`Quests`} count={`${n(result.quests.rows.length)}${result.quests.more ? '+' : ''}`}>
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>{t`Quest`}</th>
                  <th className="num">{t`Nível`}</th>
                  <th className="num">{t`ID`}</th>
                </tr>
              </thead>
              <tbody>
                {result.quests.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <QuestLink quest={r} id={r.id} />{' '}
                      {r.step && (
                        <span className="muted">
                          <Trans>passo</Trans>
                        </span>
                      )}
                    </td>
                    <td className="num">{levelRange(r.lvlMin, r.lvlMax)}</td>
                    <td className="num">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {result && result.records.rows.length > 0 && (
        <Panel title={t`Monstros, NPCs, receitas e outros registros`} count={`${n(result.records.rows.length)}${result.records.more ? '+' : ''}`}>
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>{t`Nome`}</th>
                  <th>{t`Tipo`}</th>
                  <th className="num">{t`ID`}</th>
                </tr>
              </thead>
              <tbody>
                {result.records.rows.map((r) => (
                  <tr key={`${r.list}:${r.id}`}>
                    <td>
                      <RecordLink record={r} />
                    </td>
                    <td className="muted">{listLabel(i18n, r.listName, r.listLabel)}</td>
                    <td className="num">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {empty && (
        <p className="muted">
          <Trans>Nada encontrado para “{q}”.</Trans>
        </p>
      )}
    </>
  );
}
