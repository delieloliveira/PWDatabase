import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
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
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { SortHeader } from '../ui/SortHeader';
import { WhereText } from '../ui/WhereText';
import { Breadcrumb, CardHead, Collapsible, DetailHero, SectionNav, Source, type Crumb } from '../ui/DetailLayout';
import { MatList } from '../ui/ItemParts';
import { parseDetailId } from '../ui/detailId';
import { LoadError } from '../ui/LoadError';

const QUEST_BANDS = ['1-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-99', '100-105', '106-150'];

function useTitle(title: string | undefined) {
  const { t } = useLingui();
  useEffect(() => {
    if (title) document.title = t`${title} · PW Database`;
  }, [title, t]);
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
        <LoadError error={q.error} />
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
  if (q.isError) return <LoadError error={q.error} />;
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
  const { locale, params } = useVersion();
  const q = d.quest;
  const lv = levelRange(q.lvlMin, q.lvlMax);
  const limit = q.timeLimit ? hms(q.timeLimit) : '';
  const qid = q.id;
  const o = d.overview;
  const facts: [string, ReactNode][] = [];
  const npcs = (rows: QuestDetail['overview']['givers']) =>
    rows.map((r) => (
      <span key={r.npc.id} className="npc-where">
        <RecordLink record={r.npc} /> <WhereText where={r.where} />
      </span>
    ));
  if (o.givers.length) facts.push([t`Início`, npcs(o.givers)]);
  if (o.starterItems.length) facts.push([t`Iniciada ao usar`, o.starterItems.map((it) => <ItemLink key={it.id} item={it} />)]);
  if (o.takers.length) facts.push([t`Entrega`, npcs(o.takers)]);
  if (o.follows.length) facts.push([t`Segue`, <QuestList list={o.follows} />]);
  if (o.requires.length) facts.push([t`Requer`, <QuestList list={o.requires} />]);
  if (o.excludes.length) facts.push([t`Exclui`, <QuestList list={o.excludes} />]);
  if (o.next.length) facts.push([t`Próxima`, <QuestList list={o.next} />]);
  if (o.unlocks.total) facts.push([t`Desbloqueia`, <>{<QuestList list={o.unlocks.rows} />}{o.unlocks.total > o.unlocks.rows.length && ' …'}</>]);

  const plain = q.plainName || t`Quest #${qid}`;
  const crumbs: Crumb[] = [
    { label: t`Quests`, link: <Link to="/{-$lang}/$version/quests" params={params}>{t`Quests`}</Link> },
    ...d.chain.map((c) => ({ label: c.name || `#${c.id}`, link: <QuestLink quest={c} id={c.id} /> })),
    { label: plain, link: null },
  ];
  const hasObjectives =
    d.objectives !== null &&
    d.objectives.kill.length + d.objectives.wantItem.length + d.objectives.pkItem.length + d.objectives.premItem.length + d.objectives.given.length + d.objectives.contrib.length > 0;
  const r = d.rewards;
  const extraTexts = !!(d.texts.okText || d.texts.noText || d.texts.tribute);
  const subs = d.subquests.length;
  return (
    <div className="item-page">
      <Breadcrumb steps={crumbs} />
      <DetailHero
        icon={<span className="entity-letter hero-letter" aria-hidden="true">{plain.charAt(0)}</span>}
        name={q.plainName ? <ColoredName text={q.name} /> : plain}
        meta={
          <>
            <span>{t`Quest`}</span>
            <span aria-hidden="true">·</span>
            {lv && <span className="tag tag-accent">{t`Nível ${lv}`}</span>}
            {limit && <span className="tag tag-neutral">{t`Tempo limite ${limit}`}</span>}
            <span className="tag tag-neutral">{t`ID ${qid}`}</span>
          </>
        }
        facts={facts}
        factsLabel={t`Visão geral`}
      >
        {d.texts.descr && <GameText text={d.texts.descr} label={t`Descrição`} />}
      </DetailHero>
      <SectionNav
        to="/{-$lang}/$version/quests/$id"
        id={qid}
        links={[
          ...(hasObjectives ? [{ hash: 'objetivos', label: t`Objetivos` }] : []),
          ...(r ? [{ hash: 'recompensas', label: t`Recompensas` }] : []),
          ...(subs > 0 ? [{ hash: 'subquests', label: t`Subquests`, count: subs }] : []),
          ...(extraTexts ? [{ hash: 'textos', label: t`Textos` }] : []),
          ...(d.talk.length > 0 ? [{ hash: 'dialogos', label: t`Diálogos`, count: d.talk.length }] : []),
          { hash: 'dados', label: t`Dados brutos` },
        ]}
      />
      {(hasObjectives || r) && (
        <div className="item-columns">
          {hasObjectives && d.objectives && <QuestObjectives o={d.objectives} />}
          {r && <QuestRewards r={r} />}
        </div>
      )}
      {subs > 0 && <QuestSubquests rows={d.subquests} />}
      {extraTexts && (
        <section id="textos" className="card item-card" aria-labelledby="quest-textos">
          <h2 id="quest-textos">{t`Textos`}</h2>
          {d.texts.okText && (
            <Source title={t`Ao concluir`}>
              <GameText text={d.texts.okText} label={t`Ao concluir`} />
            </Source>
          )}
          {d.texts.noText && (
            <Source title={t`Ainda não pronta`}>
              <GameText text={d.texts.noText} label={t`Ainda não pronta`} />
            </Source>
          )}
          {d.texts.tribute && (
            <Source title={t`Tributo`}>
              <GameText text={d.texts.tribute} label={t`Tributo`} />
            </Source>
          )}
        </section>
      )}
      {d.talk.length > 0 && (
        <Collapsible id="dialogos" title={<Trans>Diálogos de NPC</Trans>} count={formatInteger(d.talk.length, locale)}>
          <div className="quest-talk">
            {d.talk.map((k) => (
              <Source key={k.kind} title={questVocab(i18n, k.kind)}>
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
              </Source>
            ))}
          </div>
        </Collapsible>
      )}
      <Collapsible
        id="dados"
        title={<Trans>Todas as configurações</Trans>}
        count={formatInteger(d.props.length, locale)}
        note={<Trans>Todo valor escalar do tasks.data diferente do padrão (nomes do Universal Data Editor).</Trans>}
      >
        <div className="table-card">
          <table className="table fields-table">
            <tbody>
              {[{ key: 'parent', value: String(q.parent) }, { key: 'type', value: String(q.type) }, ...d.props].map((p) => (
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
      </Collapsible>
    </div>
  );
}

function QuestObjectives({ o }: { o: NonNullable<QuestDetail['objectives']> }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useId();
  const sections = [
    ['want_item', t`Entregar`, o.wantItem],
    ['pk_item', t`Obter de jogadores`, o.pkItem],
    ['prem_item', t`Necessário para aceitar`, o.premItem],
    ['given', t`Recebido ao aceitar`, o.given],
  ] as const;
  return (
    <section id="objetivos" className="card item-card card-half" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Objetivos`} tags={[]} />
      {o.kill.length > 0 && (
        <Source title={t`Derrotar`}>
          <ul className="quest-cards kill-cards" aria-label={t`Monstros`}>
            {o.kill.map((k, i) => {
              const amount = formatInteger(k.amount, locale);
              return (
                <li key={i}>
                  <span className="quest-card-name">
                    <RecordLink record={k.monster} />
                    {k.amount > 0 && <span className="mat-qty">×{amount}</span>}
                    <span className="muted">
                      <WhereText where={k.where} />
                    </span>
                  </span>
                  {k.collect && (
                    <span className="kill-collect">
                      <span className="muted">
                        <Trans>coletar</Trans>
                      </span>
                      <ItemLink item={k.collect.item} id={k.collect.id} />
                      {k.collect.amount > 0 && <span className="mat-qty">×{formatInteger(k.collect.amount, locale)}</span>}
                      {k.collect.prob !== null && k.collect.prob < 1 && <span className="tag tag-accent">{formatChance(k.collect.prob, locale)}</span>}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Source>
      )}
      {sections.map(([key, label, rows]) =>
        rows.length ? (
          <Source key={key} title={label}>
            <MatList label={label} items={rows} />
          </Source>
        ) : null
      )}
      {o.contrib.length > 0 && (
        <Source title={t`Contribuição de`}>
          <ul className="quest-cards" aria-label={t`Contribuição de`}>
            {o.contrib.map((m) => (
              <li key={m.id}>
                <span className="quest-card-name">
                  <RecordLink record={m} />
                </span>
              </li>
            ))}
          </ul>
        </Source>
      )}
    </section>
  );
}

function QuestRewards({ r }: { r: NonNullable<QuestDetail['rewards']> }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const titleId = useId();
  const values: [string, string][] = [];
  if (r.exp !== 0) values.push([t`Experiência`, n(r.exp)]);
  if (r.sp !== 0) values.push([t`Espírito`, n(r.sp)]);
  if (r.gold !== 0) values.push([t`Moedas`, n(r.gold)]);
  if (r.rep !== 0) values.push([t`Reputação`, n(r.rep)]);
  return (
    <section id="recompensas" className="card item-card card-half" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Recompensas`} tags={[]} />
      {values.length > 0 && (
        <dl className="hero-facts">
          {values.map(([k, v]) => (
            <Field key={k} label={k}>
              {v}
            </Field>
          ))}
        </dl>
      )}
      {r.groups.map((g, gi) => {
        const pools = g.pools.map((p) => {
          const choice = p.pool + 1;
          const label = p.random ? t`Um destes (sorteado)` : g.pools.length > 1 ? t`Escolha ${choice}` : t`Itens`;
          return (
            <div key={p.pool} className="reward-pool">
              <span className="eyebrow">{label}</span>
              <MatList
                label={label}
                items={p.rows.map((x) => ({
                  ...x,
                  extra: p.random && x.prob !== null ? <span className="tag tag-accent">{formatChance(x.prob, locale)}</span> : null,
                }))}
              />
            </div>
          );
        });
        return g.variant === 'base' ? (
          <div key={gi} className="reward-group">
            {pools}
          </div>
        ) : (
          <Source
            key={gi}
            title={
              <>
                {questVocab(i18n, g.variant)}
                {g.tierCount > 1 && <Tier n={g.tier + 1} />}
              </>
            }
          >
            {pools}
          </Source>
        );
      })}
      {r.pqAward.length > 0 && (
        <Source title={t`Recompensas de ranking`}>
          <MatList label={t`Recompensas de ranking`} items={r.pqAward} />
        </Source>
      )}
      {r.titles.length > 0 && <Titles ids={r.titles} />}
    </section>
  );
}

function QuestSubquests({ rows }: { rows: QuestDetail['subquests'] }) {
  const { t } = useLingui();
  const titleId = useId();
  return (
    <section id="subquests" className="card item-card" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Subquests`} tags={[]} />
      <ol className="quest-cards sub-cards" aria-label={t`Subquests`}>
        {rows.map((s, i) => {
          const lvl = levelRange(s.quest.lvlMin, s.quest.lvlMax);
          return (
            <li key={s.quest.id}>
              <span className="quest-card-name">
                <span className="sub-n" aria-hidden="true">
                  {i + 1}
                </span>
                <QuestLink quest={s.quest} id={s.quest.id} />
              </span>
              <span className="quest-card-meta">
                {s.subCount > 0 && <Steps count={s.subCount} />}
                {lvl && <span className="muted">{t`Nível ${lvl}`}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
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
        <LoadError error={q.error} />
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
  if (q.isError && !missing) return <LoadError error={q.error} />;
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
