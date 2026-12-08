import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { ApiError, mapQuery, mapsListQuery, questQuery, questsQuery, type MapDetail, type QuestDetail } from '../api/client';
import { formatChance, levelRange } from '../game/format';
import { parseGameText } from '../game/gameText';
import { questVocab } from '../i18n/vocab';
import { useVersion } from '../layout/useVersion';
import { formatInteger } from '../ui/format';
import { GameText } from '../ui/GameText';
import { ItemLink } from '../ui/ItemLink';
import { MiniMap } from '../ui/MiniMap';
import { Pager } from '../ui/Pager';
import { Panel } from '../ui/Panel';
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { SortHeader } from '../ui/SortHeader';
import { WhereText } from '../ui/WhereText';
import { parseDetailId } from '../ui/detailId';

const QUEST_BANDS = ['1-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-99', '100-105', '106-150'];

function useTitle(title: string | undefined) {
  const { t } = useLingui();
  useEffect(() => {
    if (title) document.title = t`${title} · PW Database`;
  }, [title, t]);
}

function LoadError() {
  return (
    <p className="notice-card" role="alert">
      <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
    </p>
  );
}

export function QuestsScreen() {
  const { t } = useLingui();
  const s = useSearch({ from: '/{-$lang}/$version/quests' });
  const { params, ds, locale } = useVersion();
  const navigate = useNavigate();
  const q = useQuery(questsQuery(ds, { q: s.q, lv: s.lv, all: s.all, page: s.page, sort: s.sort, dir: s.dir }));
  const initial = { q: s.q ?? '', lv: s.lv ?? '', all: s.all ?? false };
  const key = JSON.stringify(initial);
  const [f, setF] = useState(initial);
  useEffect(() => setF(JSON.parse(key) as typeof initial), [key]);
  useTitle(t`Quests`);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const search: Record<string, unknown> = {};
    if (f.q.trim()) search.q = f.q.trim();
    if (f.lv) search.lv = f.lv;
    if (f.all) search.all = true;
    void navigate({ to: '.', search: search as never });
  };
  const page = q.data;
  const n = (v: number) => formatInteger(v, locale);
  return (
    <>
      <header className="page-header">
        <h1>{t`Quests`}</h1>
      </header>
      <form className="filter-bar" onSubmit={submit}>
        <input type="search" className="input" aria-label={t`Nome da quest`} placeholder={t`Nome da quest`} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className="input" aria-label={t`Nível`} value={f.lv} onChange={(e) => setF({ ...f, lv: e.target.value })}>
          <option value="">{t`Qualquer nível`}</option>
          {QUEST_BANDS.map((b) => (
            <option key={b} value={b}>
              {t`Nível ${b}`}
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={f.all} onChange={(e) => setF({ ...f, all: e.target.checked })} /> <Trans>incluir subquests</Trans>
        </label>
        <button type="submit" className="btn btn-primary">
          <Trans>Filtrar</Trans>
        </button>
      </form>
      {q.isError ? (
        <LoadError />
      ) : (
        <>
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} />}
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <SortHeader col="name" label={t`Quest`} sort={s.sort} dir={s.dir} />
                  <SortHeader col="lv" label={t`Nível`} sort={s.sort} dir={s.dir} numeric />
                  <SortHeader col="start" label={t`Início`} sort={s.sort} dir={s.dir} />
                  <SortHeader col="exp" label={t`Exp`} sort={s.sort} dir={s.dir} numeric />
                  <SortHeader col="gold" label={t`Moedas`} sort={s.sort} dir={s.dir} numeric />
                  <SortHeader col="id" label={t`ID`} sort={s.sort} dir={s.dir} numeric />
                </tr>
              </thead>
              <tbody>
                {page?.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link to="/{-$lang}/$version/quests/$id" params={{ ...params, id: String(r.id) }}>
                        {r.name || `#${r.id}`}
                      </Link>{' '}
                      {r.subCount > 0 && <Steps count={r.subCount} />}
                    </td>
                    <td className="num">{levelRange(r.lvlMin, r.lvlMax)}</td>
                    <td>{r.startNpc && <RecordLink record={r.startNpc} />}</td>
                    <td className="num">{r.exp ? n(r.exp) : ''}</td>
                    <td className="num">{r.gold ? n(r.gold) : ''}</td>
                    <td className="num">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {page && <Pager page={page.page} total={page.total} perPage={page.perPage} locale={locale} bottom />}
        </>
      )}
    </>
  );
}

function Steps({ count }: { count: number }) {
  return (
    <span className="muted">
      <Plural value={count} one="# passo" other="# passos" />
    </span>
  );
}

/** Tempo em H:MM:SS como o gmdate('H:i:s') do PHP. */
const hms = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');

export function QuestScreen() {
  const { t } = useLingui();
  const raw = useParams({ from: '/{-$lang}/$version/quests/$id' }).id;
  const id = parseDetailId(raw);
  const { ds } = useVersion();
  const q = useQuery({ ...questQuery(ds, id ?? 0), enabled: id !== null });
  const d = q.data;
  const missing = id === null || (q.error instanceof ApiError && q.error.code === 'NOT_FOUND');
  useTitle(d ? d.quest.plainName || t`Quest #${raw}` : missing ? t`Quest #${raw} não encontrada` : undefined);
  if (missing) return <h1>{t`Quest #${raw} não encontrada`}</h1>;
  if (q.isError) return <LoadError />;
  if (!d) return <p className="muted" aria-busy="true" />;
  return <QuestView d={d} />;
}

function QuestList({ list }: { list: ({ id: number; quest: QuestDetail['chain'][number] | null } | QuestDetail['chain'][number])[] }) {
  return (
    <>
      {list.map((x, i) => {
        const quest = 'quest' in x ? x.quest : x;
        return (
          <span key={i}>
            {i > 0 && ', '}
            <QuestLink quest={quest} id={x.id} />
          </span>
        );
      })}
    </>
  );
}

function QuestView({ d }: { d: QuestDetail }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const q = d.quest;
  const n = (v: number) => formatInteger(v, locale);
  const lv = levelRange(q.lvlMin, q.lvlMax);
  const limit = q.timeLimit ? hms(q.timeLimit) : '';
  const qid = q.id;
  const o = d.overview;
  const overview: [string, ReactNode][] = [];
  const npcs = (rows: QuestDetail['overview']['givers']) =>
    rows.map((r) => (
      <span key={r.npc.id} className="npc-where">
        <RecordLink record={r.npc} /> <WhereText where={r.where} />
      </span>
    ));
  if (o.givers.length) overview.push([t`Início`, npcs(o.givers)]);
  if (o.starterItems.length) overview.push([t`Iniciada ao usar`, o.starterItems.map((it) => <ItemLink key={it.id} item={it} />)]);
  if (o.takers.length) overview.push([t`Entrega`, npcs(o.takers)]);
  if (o.follows.length) overview.push([t`Segue`, <QuestList list={o.follows} />]);
  if (o.requires.length) overview.push([t`Requer`, <QuestList list={o.requires} />]);
  if (o.excludes.length) overview.push([t`Exclui`, <QuestList list={o.excludes} />]);
  if (o.next.length) overview.push([t`Próxima`, <QuestList list={o.next} />]);
  if (o.unlocks.total) overview.push([t`Desbloqueia`, <>{<QuestList list={o.unlocks.rows} />}{o.unlocks.total > o.unlocks.rows.length && ' …'}</>]);

  const r = d.rewards;
  const sections = [
    ['want_item', t`Entregar`, d.objectives?.wantItem],
    ['pk_item', t`Obter de jogadores`, d.objectives?.pkItem],
    ['prem_item', t`Necessário para aceitar`, d.objectives?.premItem],
    ['given', t`Recebido ao aceitar`, d.objectives?.given],
  ] as const;
  return (
    <>
      {d.chain.length > 0 && (
        <p className="muted">
          {d.chain.map((c) => (
            <span key={c.id}>
              <QuestLink quest={c} id={c.id} /> ›{' '}
            </span>
          ))}
        </p>
      )}
      <h1 className="quest-title item-name-tip">{q.plainName ? <ColoredName text={q.name} /> : t`Quest #${qid}`}</h1>
      <p className="muted">
        {t`Quest · ID ${qid}`}
        {lv && ` · ${t`Nível ${lv}`}`}
        {limit && ` · ${t`Tempo limite ${limit}`}`}
      </p>

      <div className="two-cols">
        <Panel title={t`Visão geral`}>
          <dl className="sheet-grid">
            {overview.map(([k, v]) => (
              <div key={k} className="sheet-field">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        {d.objectives && (
          <Panel title={t`Objetivos`}>
            {d.objectives.kill.length > 0 && (
              <>
                <h3>
                  <Trans>Derrotar</Trans>
                </h3>
                <ul className="plain-list">
                  {d.objectives.kill.map((k, i) => (
                    <li key={i}>
                      <RecordLink record={k.monster} />
                      {k.amount > 0 && ` ×${k.amount}`} <WhereText where={k.where} />
                      {k.collect && (
                        <>
                          {' — '}
                          <Trans>coletar</Trans> <ItemLink item={k.collect.item} id={k.collect.id} amount={k.collect.amount} />
                          {k.collect.prob !== null && k.collect.prob < 1 && <span className="tag tag-accent">{formatChance(k.collect.prob, locale)}</span>}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {sections.map(([key, label, rows]) =>
              rows && rows.length ? (
                <div key={key}>
                  <h3>{label}</h3>
                  <div className="item-chip-list">
                    {rows.map((m, i) => (
                      <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
                    ))}
                  </div>
                </div>
              ) : null
            )}
            {d.objectives.contrib.length > 0 && (
              <>
                <h3>
                  <Trans>Contribuição de</Trans>
                </h3>
                <ul className="plain-list">
                  {d.objectives.contrib.map((m) => (
                    <li key={m.id}>
                      <RecordLink record={m} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
        )}

        {r && (
          <Panel title={t`Recompensas`}>
            <dl className="sheet-grid">
              {r.exp !== 0 && <Field label={t`Experiência`}>{n(r.exp)}</Field>}
              {r.sp !== 0 && <Field label={t`Espírito`}>{n(r.sp)}</Field>}
              {r.gold !== 0 && <Field label={t`Moedas`}>{n(r.gold)}</Field>}
              {r.rep !== 0 && <Field label={t`Reputação`}>{n(r.rep)}</Field>}
            </dl>
            {r.groups.map((g, gi) => (
              <div key={gi}>
                {g.variant !== 'base' && (
                  <h3>
                    {questVocab(i18n, g.variant)}
                    {g.tierCount > 1 && <Tier n={g.tier + 1} />}
                  </h3>
                )}
                {g.pools.map((p) => (
                  <div key={p.pool} className="reward-pool">
                    <span className="muted">{p.random ? t`Um destes (sorteado)` : g.pools.length > 1 ? <Choice n={p.pool + 1} /> : t`Itens`}</span>
                    <div className="item-chip-list">
                      {p.rows.map((x, i) => (
                        <span key={i}>
                          <ItemLink item={x.item} id={x.id} amount={x.amount} />
                          {p.random && x.prob !== null && <span className="tag tag-accent">{formatChance(x.prob, locale)}</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
            {r.pqAward.length > 0 && (
              <>
                <h3>
                  <Trans>Recompensas de ranking</Trans>
                </h3>
                <div className="item-chip-list">
                  {r.pqAward.map((m, i) => (
                    <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
                  ))}
                </div>
              </>
            )}
            {r.titles.length > 0 && <Titles ids={r.titles} />}
          </Panel>
        )}
      </div>

      {d.subquests.length > 0 && (
        <Panel title={t`Subquests`} count={n(d.subquests.length)}>
          <ol className="plain-list">
            {d.subquests.map((s) => (
              <li key={s.quest.id}>
                <QuestLink quest={s.quest} id={s.quest.id} /> {s.subCount > 0 && <Steps count={s.subCount} />}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {(d.texts.descr || d.texts.okText || d.texts.noText || d.texts.tribute) && (
        <Panel title={t`Textos`}>
          {d.texts.descr && <GameText text={d.texts.descr} label={t`Descrição`} />}
          {d.texts.okText && (
            <>
              <h3>{t`Ao concluir`}</h3>
              <GameText text={d.texts.okText} label={t`Ao concluir`} />
            </>
          )}
          {d.texts.noText && (
            <>
              <h3>{t`Ainda não pronta`}</h3>
              <GameText text={d.texts.noText} label={t`Ainda não pronta`} />
            </>
          )}
          {d.texts.tribute && (
            <>
              <h3>{t`Tributo`}</h3>
              <GameText text={d.texts.tribute} label={t`Tributo`} />
            </>
          )}
        </Panel>
      )}

      {d.talk.length > 0 && (
        <section className="card panel-card">
          <details>
            <summary>
              <h2 className="panel-title" style={{ display: 'inline' }}>
                <Trans>Diálogos de NPC</Trans> <span className="tag tag-neutral">{d.talk.length}</span>
              </h2>
            </summary>
            {d.talk.map((k) => (
              <div key={k.kind}>
                <h3>{questVocab(i18n, k.kind)}</h3>
                {k.windows.map((w, i) => (
                  <div key={i} className="dialog">
                    {w.text && <GameText text={w.text} label={t`Fala`} />}
                    {w.options.length > 0 && (
                      <ul className="plain-list">
                        {w.options.map((op, j) => (
                          <li key={j}>
                            <GameText text={op} label={t`Opção`} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </details>
        </section>
      )}

      <section className="card panel-card">
        <details>
          <summary>
            <h2 className="panel-title" style={{ display: 'inline' }}>
              <Trans>Todas as configurações</Trans> <span className="tag tag-neutral">{d.props.length}</span>
            </h2>
          </summary>
          <p className="muted">
            <Trans>Todo valor escalar do tasks.data diferente do padrão (nomes do Universal Data Editor).</Trans>
          </p>
          <div className="table-card">
            <table className="table fields-table">
              <tbody>
                {[
                  { key: 'parent', value: String(q.parent) },
                  { key: 'type', value: String(q.type) },
                  ...d.props,
                ].map((p) => (
                  <tr key={p.key}>
                    <th scope="row" className="mono">
                      {p.key}
                    </th>
                    <td className="mono">{p.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </>
  );
}

/** Nome da quest com as cores do jogo (clareadas), numa linha só, sem virar um grupo para o leitor de tela. */
function ColoredName({ text }: { text: string }) {
  return (
    <>
      {parseGameText(text, { readable: true }).flatMap((line, i) =>
        line.map((seg, j) => (
          <span key={`${i}:${j}`} style={seg.color ? { color: seg.color } : undefined}>
            {seg.text}
          </span>
        ))
      )}
    </>
  );
}

function Tier({ n }: { n: number }) {
  return (
    <>
      {' · '}
      <Trans>nível {n}</Trans>
    </>
  );
}

function Choice({ n }: { n: number }) {
  return <Trans>Escolha {n}</Trans>;
}

function Titles({ ids }: { ids: number[] }) {
  const list = ids.map((x) => `#${x}`).join(', ');
  const count = ids.length;
  return (
    <p className="muted">
      <Plural value={count} one={`Também dá # título: ${list}`} other={`Também dá # títulos: ${list}`} />
    </p>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="sheet-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function MapsScreen() {
  const { t } = useLingui();
  const { params, ds, locale } = useVersion();
  const q = useQuery(mapsListQuery(ds));
  useTitle(t`Mapas`);
  const n = (v: number) => formatInteger(v, locale);
  return (
    <>
      <header className="page-header">
        <h1>{t`Mapas`}</h1>
      </header>
      {q.isError ? (
        <LoadError />
      ) : q.data && q.data.length === 0 ? (
        <p className="muted">
          <Trans>Nenhum npcgen.data foi importado para esta versão.</Trans>
        </p>
      ) : (
        <>
          <p className="muted">
            <Trans>Pontos de spawn do npcgen.data de cada mapa. As coordenadas aparecem como o jogo as mostra.</Trans>
          </p>
          <div className="table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>{t`Mapa`}</th>
                  <th>{t`Pasta`}</th>
                  <th className="num">{t`Monstros`}</th>
                  <th className="num">{t`NPCs`}</th>
                  <th className="num">{t`Recursos`}</th>
                  <th className="num">{t`Pontos de spawn`}</th>
                </tr>
              </thead>
              <tbody>
                {q.data?.map((m) => (
                  <tr key={m.path}>
                    <td>
                      <Link to="/{-$lang}/$version/mapas/$path" params={{ ...params, path: m.path }}>
                        {m.name}
                      </Link>
                    </td>
                    <td className="mono muted">{m.path}</td>
                    <td className="num">{m.monsters || ''}</td>
                    <td className="num">{m.npcs || ''}</td>
                    <td className="num">{m.resources || ''}</td>
                    <td className="num">{n(m.spawns)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export function MapScreen() {
  const { path } = useParams({ from: '/{-$lang}/$version/mapas/$path' });
  const s = useSearch({ from: '/{-$lang}/$version/mapas/$path' });
  const { params, ds } = useVersion();
  const navigate = useNavigate();
  const q = useQuery(mapQuery(ds, path, s.aba));
  const missing = q.error instanceof ApiError && q.error.code === 'NOT_FOUND';
  useEffect(() => {
    // mapa desconhecido volta para a lista, como o PHP
    if (missing) void navigate({ to: '/{-$lang}/$version/mapas', params, replace: true });
  }, [missing]);
  useTitle(q.data?.map.name);
  if (q.isError && !missing) return <LoadError />;
  if (!q.data) return <p className="muted" aria-busy="true" />;
  return <MapView d={q.data} />;
}

function MapView({ d }: { d: MapDetail }) {
  const { t } = useLingui();
  const { params, ds, locale } = useVersion();
  const m = d.map;
  const spawns = formatInteger(m.spawns, locale);
  const path = m.path;
  const size = `${m.cols}×${m.rows}`;
  const tabs: [MapDetail['tab'], string][] = [
    ['mon', t`Monstros`],
    ['npc', t`NPCs`],
    ['res', t`Recursos`],
  ];
  return (
    <>
      <h1>{m.name}</h1>
      <p className="muted">
        {t`Pasta do mapa ${path} · ${spawns} pontos de spawn`}
        {m.rows > 0 && ` · ${t`${size} km`}`}
      </p>
      <nav className="seg map-tabs" aria-label={t`Tipos de spawn`}>
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            to="/{-$lang}/$version/mapas/$path"
            params={{ ...params, path: m.path }}
            search={{ aba: key === 'mon' ? undefined : key }}
            className={`seg-opt${key === d.tab ? ' is-active' : ''}`}
            aria-current={key === d.tab ? 'page' : undefined}
          >
            {label} <span className="tag tag-neutral">{d.counts[key]}</span>
          </Link>
        ))}
      </nav>
      <div className="loc big">
        <MiniMap map={{ path: m.path, name: m.name, points: d.points, rows: [], more: 0, bounds: d.bounds, image: m.image }} dataset={ds} />
        <div className="loc-list">
          {d.totalPoints > d.points.length && <Sampled shown={d.points.length} total={d.totalPoints} />}
          <div className="table-card">
            <table className="table compact">
              <thead>
                <tr>
                  <th>{t`Nome`}</th>
                  <th className="num">{t`Nível`}</th>
                  <th>{t`Posição`}</th>
                  <th className="num">{t`Pontos`}</th>
                  <th className="num">{t`Quantidade`}</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.record.id}>
                    <td>
                      <RecordLink record={r.record} />
                    </td>
                    <td className="num">{r.level ?? ''}</td>
                    <td className="mono">
                      {r.at && (
                        <>
                          {r.at.x} {r.at.y} <span className="muted">({r.at.h})</span>
                        </>
                      )}
                    </td>
                    <td className="num">{r.points}</td>
                    <td className="num">{r.num}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

function Sampled({ shown, total }: { shown: number; total: number }) {
  const { locale } = useVersion();
  const s = formatInteger(shown, locale);
  const tt = formatInteger(total, locale);
  return (
    <p className="muted">
      <Trans>
        O minimapa mostra {s} de {tt} pontos (amostra uniforme).
      </Trans>
    </p>
  );
}
