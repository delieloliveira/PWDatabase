import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { ApiError, itemsQuery, treeQuery, type ItemTree } from '../api/client';
import { groupLabel, listLabel } from '../i18n/domain';
import { useVersion } from '../layout/useVersion';
import { formatInteger } from '../ui/format';
import { ItemLink } from '../ui/ItemLink';
import { Pager } from '../ui/Pager';
import { SortHeader } from '../ui/SortHeader';

/** Lista de itens de um Grupo: árvore lista → tipo → subtipo ao lado e tabela paginada (site/pages/items.php). */
export function ItemsScreen() {
  const { t, i18n } = useLingui();
  const search = useSearch({ from: '/{-$lang}/$version/itens' });
  const { params, ds, locale } = useVersion();
  const navigate = useNavigate();
  const g = search.g ?? '';
  const tree = useQuery({ ...treeQuery(ds, g), enabled: g !== '' });
  const items = useQuery({
    ...itemsQuery(ds, { g, l: search.l, maj: search.maj, sub: search.sub, page: search.page, sort: search.sort, dir: search.dir }),
    enabled: g !== '',
  });

  // Grupo inválido (ou nenhum) volta para a home, como o PHP
  const invalid = g === '' || (tree.error instanceof ApiError && tree.error.code === 'NOT_FOUND');
  useEffect(() => {
    if (invalid) void navigate({ to: '/{-$lang}/$version', params, replace: true });
    // só quando o Grupo vira inválido: navigate e params não disparam de novo
  }, [invalid]);

  const data = tree.data;
  const glabel = data ? groupLabel(i18n, data.group.key, data.group.label) : '';
  const list = data?.lists.find((l) => l.idx === search.l);
  const major = list?.majors.find((m) => m.id === search.maj);
  const sub = list?.majors.flatMap((m) => m.subs).find((s) => s.id === search.sub);
  const crumb = [glabel, list && listLabel(i18n, list.name, list.label), search.l !== undefined && major ? major.name ?? `#${major.id}` : null, search.l !== undefined && sub ? sub.name ?? `#${sub.id}` : null]
    .filter(Boolean)
    .join(' › ');

  useEffect(() => {
    if (crumb) document.title = t`${crumb} · PW Database`;
  }, [crumb, t]);

  if (items.isError && !invalid) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  const page = items.data;
  return (
    <>
      <header className="page-header">
        <h1>{crumb}</h1>
      </header>
      <div className="browse">
        {data && <Tree tree={data} groupName={glabel} search={search} />}
        {tree.isError && !invalid && (
          <p className="notice-card" role="alert">
            <Trans>Não foi possível carregar os tipos de item. A lista continua abaixo.</Trans>
          </p>
        )}
        <section className="browse-list">
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} />}
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <SortHeader col="name" label={t`Nome`} sort={search.sort} dir={search.dir} />
                  <SortHeader col="type" label={t`Tipo`} sort={search.sort} dir={search.dir} />
                  <SortHeader col="lv" label={t`Nível`} sort={search.sort} dir={search.dir} numeric />
                  <SortHeader col="grade" label={t`Grade`} sort={search.sort} dir={search.dir} numeric />
                  <SortHeader col="id" label={t`ID`} sort={search.sort} dir={search.dir} numeric />
                </tr>
              </thead>
              <tbody>
                {page?.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <ItemLink item={r} />
                    </td>
                    <td className="muted">{r.sub !== null ? (r.subName ?? `#${r.sub}`) : listLabel(i18n, r.listName, r.listLabel)}</td>
                    <td className="num">{r.reqLevel ?? ''}</td>
                    <td className="num">{r.grade ?? ''}</td>
                    <td className="num">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} bottom />}
        </section>
      </div>
    </>
  );
}

type ItemsSearch = { g?: string; l?: number; maj?: number; sub?: number };

/** A lista tem subtipos a mostrar (um único tipo sem nome não aparece, como no PHP). */
function hasSubtypes(l: ItemTree['lists'][number]): boolean {
  return l.majors.some((m) => !(m.id < 0 && l.majors.length === 1 && m.subs.length === 1 && m.subs[0].id < 0));
}

/** A árvore do Grupo, com as mesmas regras de exibição do PHP (tipo único sem nome não aparece). */
function Tree({ tree, groupName, search }: { tree: ItemTree; groupName: string; search: ItemsSearch }) {
  const { t, i18n } = useLingui();
  const { params, locale } = useVersion();
  const g = tree.group.key;
  const n = (v: number) => formatInteger(v, locale);
  // a lista ativa abre sozinha; as outras abrem e fecham pelo botão, sem sair da página
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const subtypesLabel = (list: string) => t`Subtipos de ${list}`;
  return (
    <nav className="browse-tree" aria-label={t`Tipos de item`}>
      <Link to="/{-$lang}/$version/itens" params={params} search={{ g }} className={search.l === undefined ? 'is-active' : undefined}>
        <Trans>Todos: {groupName}</Trans>
      </Link>
      {tree.lists.map((l) => (
        // sem <details>: um link dentro de <summary> é controle interativo aninhado (axe); o botão abre os subtipos
        <div key={l.idx} className="browse-list-item">
          <div>
            {hasSubtypes(l) && (
              <button
                type="button"
                className="tree-toggle"
                aria-expanded={toggled[l.idx] ?? l.idx === search.l}
                aria-label={subtypesLabel(listLabel(i18n, l.name, l.label))}
                onClick={() => setToggled((prev) => ({ ...prev, [l.idx]: !(prev[l.idx] ?? l.idx === search.l) }))}
              >
                {(toggled[l.idx] ?? l.idx === search.l) ? '▾' : '▸'}
              </button>
            )}
            <Link
              to="/{-$lang}/$version/itens"
              params={params}
              search={{ g, l: l.idx }}
              className={l.idx === search.l && search.maj === undefined ? 'is-active' : undefined}
            >
              {listLabel(i18n, l.name, l.label)}
            </Link>{' '}
            <span className="tag tag-neutral">{n(l.count)}</span>
          </div>
          {(toggled[l.idx] ?? l.idx === search.l) && l.majors.map((m) => {
            if (m.id < 0 && l.majors.length === 1 && m.subs.length === 1 && m.subs[0].id < 0) return null;
            const showSubs = m.subs.length > 1 || !m.subs.some((s) => s.id < 0);
            return (
              <div key={m.id} className="browse-major">
                {m.id >= 0 && (
                  <Link
                    to="/{-$lang}/$version/itens"
                    params={params}
                    search={{ g, l: l.idx, maj: m.id }}
                    className={l.idx === search.l && m.id === search.maj && search.sub === undefined ? 'is-active' : undefined}
                  >
                    {m.name ?? `#${m.id}`}
                  </Link>
                )}
                {showSubs &&
                  m.subs
                    .filter((s) => s.id >= 0)
                    .map((s) => (
                      <Link
                        key={s.id}
                        to="/{-$lang}/$version/itens"
                        params={params}
                        search={{ g, l: l.idx, maj: m.id >= 0 ? m.id : undefined, sub: s.id }}
                        className={`browse-sub${l.idx === search.l && m.id === search.maj && s.id === search.sub ? ' is-active' : ''}`}
                      >
                        {s.name ?? `#${s.id}`} <span className="muted">{n(s.count)}</span>
                      </Link>
                    ))}
              </div>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
