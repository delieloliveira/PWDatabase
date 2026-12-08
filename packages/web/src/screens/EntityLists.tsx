import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import {
  ApiError,
  mapsQuery,
  monsterTypesQuery,
  monstersQuery,
  npcsQuery,
  recipeTypesQuery,
  recipesQuery,
  resourceTypesQuery,
  resourcesQuery,
} from '../api/client';
import { useVersion } from '../layout/useVersion';
import { formatInteger } from '../ui/format';
import { ItemIcon } from '../ui/ItemIcon';
import { ItemLink } from '../ui/ItemLink';
import { Pager } from '../ui/Pager';
import { SortHeader } from '../ui/SortHeader';
import { WhereText } from '../ui/WhereText';

const LEVEL_BANDS = ['1-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-99', '100-109', '110-150', '151-999'];

type Search = Record<string, string | number | boolean | undefined>;

/** Título, estado de erro, pager e tabela de uma lista de entidade. */
function ListPage({ title, filters, page, error, loading, head, children }: {
  title: string;
  filters: ReactNode;
  page: { page: number; total: number; perPage: number } | undefined;
  error: unknown;
  loading: boolean;
  head: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLingui();
  const { locale } = useVersion();
  useEffect(() => {
    document.title = t`${title} · PW Database`;
  }, [title, t]);
  return (
    <>
      <header className="page-header">
        <h1>{title}</h1>
      </header>
      {filters}
      {error instanceof ApiError && error.code === 'BAD_REQUEST' ? (
        <p className="notice-card" role="alert">
          <Trans>Filtro inválido: use textos de até 200 caracteres.</Trans>
        </p>
      ) : error ? (
        <p className="notice-card" role="alert">
          <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
        </p>
      ) : (
        <>
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} />}
          <div className="table-card">
            <table className="table" aria-busy={loading}>
              <thead>
                <tr>{head}</tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={99} className="muted">
                      <Trans>Carregando…</Trans>
                    </td>
                  </tr>
                ) : (
                  children
                )}
              </tbody>
            </table>
          </div>
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} bottom />}
        </>
      )}
    </>
  );
}

/** Formulário de filtros: ao enviar, vai para a página 1 com os filtros na URL (vazios ficam de fora). */
function useFilters<T extends Search>(initial: T) {
  const navigate = useNavigate();
  const [values, setValues] = useState<T>(initial);
  // o formulário acompanha a URL (voltar, avançar, link da barra lateral, troca de tipo)
  const key = JSON.stringify(initial);
  useEffect(() => {
    setValues(JSON.parse(key) as T);
  }, [key]);
  const set = (k: keyof T, v: T[keyof T]) => setValues((prev) => ({ ...prev, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const search: Search = {};
    for (const [k, v] of Object.entries(values)) if (v !== '' && v !== false && v !== undefined) search[k] = v;
    void navigate({ to: '.', search: search as never });
  };
  return { values, set, submit };
}

/** Opções de um filtro; um valor da URL que não está na lista aparece também (senão o select mostraria "Qualquer"). */
function withCurrent(list: { name: string }[] | undefined, current: string | undefined): { name: string }[] {
  const all = list ?? [];
  return current && !all.some((x) => x.name === current) ? [...all, { name: current }] : all;
}

function FilterButton() {
  return (
    <button type="submit" className="btn btn-primary">
      <Trans>Filtrar</Trans>
    </button>
  );
}

export function MonstersScreen() {
  const { t } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/monstros' });
  const { params, ds, locale } = useVersion();
  const q = useQuery(monstersQuery(ds, { q: s.q, lv: s.lv, t: s.t, all: s.all, page: s.page, sort: s.sort, dir: s.dir }));
  const types = useQuery(monsterTypesQuery(ds));
  const f = useFilters({ q: s.q ?? '', lv: s.lv ?? '', t: s.t ?? '', all: s.all ?? false });
  const n = (v: number) => formatInteger(v, locale);
  return (
    <ListPage
      title={t`Monstros`}
      error={q.error}
      loading={q.isPending}
      page={q.data}
      filters={
        <form className="filter-bar" onSubmit={f.submit}>
          <input type="search" className="input" aria-label={t`Nome do monstro`} placeholder={t`Nome do monstro`} value={f.values.q} onChange={(e) => f.set('q', e.target.value)} />
          <select className="input" aria-label={t`Nível`} value={f.values.lv} onChange={(e) => f.set('lv', e.target.value)}>
            <option value="">{t`Qualquer nível`}</option>
            {LEVEL_BANDS.map((b) => (
              <option key={b} value={b}>
                {t`Nível ${b}`}
              </option>
            ))}
          </select>
          <select className="input" aria-label={t`Tipo`} value={f.values.t} onChange={(e) => f.set('t', e.target.value)}>
            <option value="">{t`Qualquer tipo`}</option>
            {withCurrent(types.data, s.t).map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}
              </option>
            ))}
          </select>
          <label className="check">
            <input type="checkbox" checked={f.values.all} onChange={(e) => f.set('all', e.target.checked)} /> <Trans>incluir monstros fora dos mapas</Trans>
          </label>
          <FilterButton />
        </form>
      }
      head={
        <>
          <SortHeader col="name" label={t`Monstro`} sort={s.sort} dir={s.dir} />
          <SortHeader col="lv" label={t`Nível`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="hp" label={t`HP`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="exp" label={t`Exp`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="type" label={t`Tipo`} sort={s.sort} dir={s.dir} />
          <SortHeader col="where" label={t`Onde`} sort={s.sort} dir={s.dir} />
          <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
        </>
      }
    >
      {q.data?.rows.map((r) => (
        <tr key={r.id}>
          <td>
            <Link to="/{-$lang}/$version/monstros/$id" params={{ ...params, id: String(r.id) }}>
              {r.name || `#${r.id}`}
            </Link>
            {r.aggressive && (
              <span className="aggr" title={t`Agressivo`}>
                {' '}●<span className="sr-only">{t`agressivo`}</span>
              </span>
            )}
          </td>
          <td className="num">{r.level}</td>
          <td className="num">{n(r.life)}</td>
          <td className="num">{n(r.exp)}</td>
          <td className="muted">{r.typeName ?? ''}</td>
          <td>
            <WhereText where={r.where} />
          </td>
          <td className="num">{r.id}</td>
        </tr>
      ))}
    </ListPage>
  );
}

export function NpcsScreen() {
  const { t } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/npcs' });
  const { params, ds } = useVersion();
  const q = useQuery(npcsQuery(ds, { q: s.q, m: s.m, all: s.all, page: s.page, sort: s.sort, dir: s.dir }));
  const maps = useQuery(mapsQuery(ds));
  const f = useFilters({ q: s.q ?? '', m: s.m ?? '', all: s.all ?? false });
  return (
    <ListPage
      title={t`NPCs`}
      error={q.error}
      loading={q.isPending}
      page={q.data}
      filters={
        <form className="filter-bar" onSubmit={f.submit}>
          <input type="search" className="input" aria-label={t`Nome do NPC`} placeholder={t`Nome do NPC`} value={f.values.q} onChange={(e) => f.set('q', e.target.value)} />
          <select className="input" aria-label={t`Mapa`} value={f.values.m} onChange={(e) => f.set('m', e.target.value)}>
            <option value="">{t`Qualquer mapa`}</option>
            {maps.data?.map((m) => (
              <option key={m.path} value={m.path}>
                {m.name}
              </option>
            ))}
          </select>
          <label className="check">
            <input type="checkbox" checked={f.values.all} onChange={(e) => f.set('all', e.target.checked)} /> <Trans>incluir NPCs sem nome ou fora dos mapas</Trans>
          </label>
          <FilterButton />
        </form>
      }
      head={
        <>
          <SortHeader col="name" label={t`NPC`} sort={s.sort} dir={s.dir} />
          <SortHeader col="type" label={t`Tipo`} sort={s.sort} dir={s.dir} />
          <SortHeader col="where" label={t`Onde`} sort={s.sort} dir={s.dir} />
          <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
        </>
      }
    >
      {q.data?.rows.map((r) => (
        <tr key={r.id}>
          <td>
            <Link to="/{-$lang}/$version/npcs/$id" params={{ ...params, id: String(r.id) }}>
              {r.name || `#${r.id}`}
            </Link>
          </td>
          <td className="muted">{r.typeName ?? ''}</td>
          <td>
            <WhereText where={r.where} />
          </td>
          <td className="num">{r.id}</td>
        </tr>
      ))}
    </ListPage>
  );
}

export function ResourcesScreen() {
  const { t } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/recursos' });
  const { params, ds } = useVersion();
  const q = useQuery(resourcesQuery(ds, { q: s.q, t: s.t, all: s.all, page: s.page, sort: s.sort, dir: s.dir }));
  const types = useQuery(resourceTypesQuery(ds));
  const f = useFilters({ q: s.q ?? '', t: s.t ?? '', all: s.all ?? false });
  return (
    <ListPage
      title={t`Recursos`}
      error={q.error}
      loading={q.isPending}
      page={q.data}
      filters={
        <form className="filter-bar" onSubmit={f.submit}>
          <input type="search" className="input" aria-label={t`Nome do recurso ou do item`} placeholder={t`Nome do recurso ou do item`} value={f.values.q} onChange={(e) => f.set('q', e.target.value)} />
          <select className="input" aria-label={t`Tipo`} value={f.values.t} onChange={(e) => f.set('t', e.target.value)}>
            <option value="">{t`Qualquer tipo`}</option>
            {withCurrent(types.data, s.t).map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}
              </option>
            ))}
          </select>
          <label className="check">
            <input type="checkbox" checked={f.values.all} onChange={(e) => f.set('all', e.target.checked)} /> <Trans>incluir recursos sem nome ou fora dos mapas</Trans>
          </label>
          <FilterButton />
        </form>
      }
      head={
        <>
          <SortHeader col="name" label={t`Recurso`} sort={s.sort} dir={s.dir} />
          <SortHeader col="lv" label={t`Nível`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="tool" label={t`Ferramenta`} sort={s.sort} dir={s.dir} />
          <SortHeader col="yields" label={t`Rende`} sort={s.sort} dir={s.dir} />
          <SortHeader col="where" label={t`Onde`} sort={s.sort} dir={s.dir} />
          <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
        </>
      }
    >
      {q.data?.rows.map((r) => (
        <tr key={r.id}>
          <td>
            <Link to="/{-$lang}/$version/recursos/$id" params={{ ...params, id: String(r.id) }} className="item-link">
              <ItemIcon dataset={ds} icon={r.icon} alt="" />
              <span>{r.name || `#${r.id}`}</span>
            </Link>
          </td>
          <td className="num">{r.level || ''}</td>
          <td>{r.tool && <ItemLink item={r.tool.item} id={r.tool.id} />}</td>
          <td className="muted">
            {r.yields.map((y) => (y.item ? y.item.name || '(?)' : `#${y.id}`)).join(', ')}
            {r.moreYields > 0 && ` +${r.moreYields}`}
          </td>
          <td>
            <WhereText where={r.where} />
          </td>
          <td className="num">{r.id}</td>
        </tr>
      ))}
    </ListPage>
  );
}

export function RecipesScreen() {
  const { t } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/receitas' });
  const { params, ds, locale } = useVersion();
  const navigate = useNavigate();
  const q = useQuery(recipesQuery(ds, { q: s.q, maj: s.maj, sub: s.sub, all: s.all, page: s.page, sort: s.sort, dir: s.dir }));
  const types = useQuery(recipeTypesQuery(ds, s.maj));
  const f = useFilters({ q: s.q ?? '', maj: s.maj ?? '', sub: s.sub ?? '', all: s.all ?? false });
  return (
    <ListPage
      title={t`Receitas`}
      error={q.error}
      loading={q.isPending}
      page={q.data}
      filters={
        <form className="filter-bar" onSubmit={f.submit}>
          <input type="search" className="input" aria-label={t`Nome da receita ou do item`} placeholder={t`Nome da receita ou do item`} value={f.values.q} onChange={(e) => f.set('q', e.target.value)} />
          <select
            className="input"
            aria-label={t`Tipo`}
            value={f.values.maj}
            onChange={(e) => {
              // trocar o tipo limpa o subtipo e já filtra, como o PHP
              const q = f.values.q.trim();
              const search: Search = { ...(q ? { q } : {}), ...(e.target.value ? { maj: e.target.value } : {}), ...(f.values.all ? { all: true } : {}) };
              void navigate({ to: '.', search: search as never });
            }}
          >
            <option value="">{t`Qualquer tipo`}</option>
            {withCurrent(types.data?.majors, s.maj).map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}
              </option>
            ))}
          </select>
          {s.maj && (types.data?.subs.length ?? 0) > 0 && (
            <select className="input" aria-label={t`Subtipo`} value={f.values.sub} onChange={(e) => f.set('sub', e.target.value)}>
              <option value="">{t`Qualquer subtipo`}</option>
              {withCurrent(types.data?.subs, s.sub).map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
          <label className="check">
            <input type="checkbox" checked={f.values.all} onChange={(e) => f.set('all', e.target.checked)} /> <Trans>incluir receitas que nenhum NPC oferece</Trans>
          </label>
          <FilterButton />
        </form>
      }
      head={
        <>
          <SortHeader col="makes" label={t`Faz`} sort={s.sort} dir={s.dir} />
          <SortHeader col="name" label={t`Receita`} sort={s.sort} dir={s.dir} />
          <SortHeader col="type" label={t`Tipo`} sort={s.sort} dir={s.dir} />
          <SortHeader col="lv" label={t`Nível`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="skill" label={t`Habilidade`} sort={s.sort} dir={s.dir} />
          <SortHeader col="fee" label={t`Taxa`} sort={s.sort} dir={s.dir} numeric />
          <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
        </>
      }
    >
      {q.data?.rows.map((r) => (
        <tr key={r.id}>
          <td>
            {r.makes.map((m) => (
              <ItemLink key={m.id} item={m.item} id={m.id} amount={r.num} />
            ))}
            {r.moreMakes > 0 && <span className="muted"> +{r.moreMakes}</span>}
          </td>
          <td>
            <Link to="/{-$lang}/$version/receitas/$id" params={{ ...params, id: String(r.id) }}>
              {r.name || `#${r.id}`}
            </Link>
          </td>
          <td className="muted">{[r.majorName, r.subName].filter(Boolean).join(' › ')}</td>
          <td className="num">{r.level || ''}</td>
          <td className="muted">{r.skill ? `${r.skill.name ?? `#${r.skill.id}`} ${r.skill.level}` : ''}</td>
          <td className="num">{r.price ? formatInteger(r.price, locale) : ''}</td>
          <td className="num">{r.id}</td>
        </tr>
      ))}
    </ListPage>
  );
}
