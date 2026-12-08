import { useEffect, useId as useReactId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { msg, plural } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';
import {
  ApiError,
  monsterQuery,
  npcQuery,
  recipeQuery,
  resourceQuery,
  type MonsterDetail,
  type NpcDetail,
  type RecipeDetail,
  type ResourceDetail,
} from '../api/client';
import { formatChance, levelRange } from '../game/format';
import { monsterStatLabel, serviceLabel } from '../i18n/vocab';
import { useVersion } from '../layout/useVersion';
import { FieldsTable } from '../ui/FieldsTable';
import { formatInteger } from '../ui/format';
import { GameText } from '../ui/GameText';
import { ItemIcon } from '../ui/ItemIcon';
import { ItemLink } from '../ui/ItemLink';
import { Locations } from '../ui/Locations';
import { Panel, ShowingNote } from '../ui/Panel';
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { WhereText } from '../ui/WhereText';
import { Breadcrumb, CardHead, DetailHero, SectionNav, Source, type Crumb } from '../ui/DetailLayout';
import { MatList } from '../ui/ItemParts';
import { parseDetailId } from '../ui/detailId';

type QuestList = MonsterDetail['quests'];

/** Estados comuns de uma página de detalhe: não encontrado, erro, carregando; null quando há dados. */
function detailState(q: { data: unknown; error: unknown; isError: boolean }, notFound: string): ReactNode {
  if (q.error instanceof ApiError && q.error.code === 'NOT_FOUND') return <NotFound title={notFound} />;
  if (q.isError) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  if (!q.data) return <p className="muted" aria-busy="true" />;
  return null;
}

function NotFound({ title }: { title: string }) {
  useTitle(title);
  return <h1>{title}</h1>;
}

function useTitle(title: string | undefined) {
  const { t } = useLingui();
  useEffect(() => {
    if (title) document.title = t`${title} · PW Database`;
  }, [title, t]);
}

function Head({ icon, letter, name, path, where, sheet, sheetLabel, children }: {
  icon?: number;
  letter?: string;
  name: string;
  path: string;
  where?: MonsterDetail['where'];
  sheet: [string, ReactNode][];
  sheetLabel: string;
  children?: ReactNode;
}) {
  const { ds } = useVersion();
  return (
    <div className="card item-tooltip entity-head">
      <div className="item-title">
        {icon !== undefined ? <ItemIcon dataset={ds} icon={icon} alt="" /> : <span className="entity-letter" aria-hidden="true">{letter}</span>}
        <div>
          <h1>{name}</h1>
          <div className="muted">
            {path}
            {where && where.maps.length > 0 && (
              <>
                {' · '}
                <WhereText where={where} />
              </>
            )}
          </div>
        </div>
      </div>
      {sheet.length > 0 && (
        <div role="group" aria-label={sheetLabel}>
        <dl className="sheet-grid">
          {sheet.map(([k, v]) => (
            <div key={k} className="sheet-field">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        </div>
      )}
      {children}
    </div>
  );
}

function Quests({ title, list }: { title: string; list: QuestList }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  if (list.total === 0) return null;
  return (
    <Panel title={title} count={formatInteger(list.total, locale)}>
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
            {list.rows.map((q) => (
              <tr key={q.id}>
                <td>
                  <QuestLink quest={q} id={q.id} />
                </td>
                <td className="num">{levelRange(q.lvlMin, q.lvlMax)}</td>
                <td className="num">{q.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowingNote shown={list.rows.length} total={list.total} locale={locale} />
    </Panel>
  );
}

function ChanceList({ rows }: { rows: { key: string | number; node: ReactNode; prob?: number | null }[] }) {
  const { locale } = useVersion();
  return (
    <div className="item-chip-list">
      {rows.map((r) => (
        <span key={r.key}>
          {r.node} {r.prob !== null && r.prob !== undefined && <span className="tag tag-accent">{formatChance(r.prob, locale)}</span>}
        </span>
      ))}
    </div>
  );
}

const useId = (route: '/{-$lang}/$version/monstros/$id' | '/{-$lang}/$version/npcs/$id' | '/{-$lang}/$version/recursos/$id' | '/{-$lang}/$version/receitas/$id') => {
  const raw = useParams({ from: route }).id;
  return { raw, id: parseDetailId(raw) };
};

export function MonsterScreen() {
  const { raw, id } = useId('/{-$lang}/$version/monstros/$id');
  const { ds } = useVersion();
  const q = useQuery({ ...monsterQuery(ds, id ?? 0), enabled: id !== null });
  const { t } = useLingui();
  useTitle(q.data?.monster.name);
  const missing = t`Monstro #${raw} não encontrado`;
  if (id === null) return <NotFound title={missing} />;
  return detailState(q, missing) ?? <MonsterView d={q.data!} />;
}

const MONSTER_GROUPS: { title: MessageDescriptor; keys: string[] }[] = [
  { title: msg`Combate`, keys: ['hp', 'physicalAttack', 'magicAttack', 'physicalDefense', 'magicDefense', 'accuracy', 'evasion', 'hpRegen'] },
  { title: msg`Movimento`, keys: ['attackRange', 'attackSpeed', 'speed'] },
  { title: msg`Recompensa`, keys: ['exp', 'spirit', 'coins'] },
];
/** Na página, nível e comportamento são tags do herói, não linhas de stats. */
const MONSTER_HERO_KEYS = ['level', 'behaviour'];

function MonsterView({ d }: { d: MonsterDetail }) {
  const { t } = useLingui();
  const { params } = useVersion();
  const m = d.monster;
  const typeName = m.typeName;
  const monsterId = m.id;
  const level = d.stats.find((s) => s.key === 'level')?.value;
  const behaviour = d.stats.find((s) => s.key === 'behaviour');
  const facts: [string, ReactNode][] = [];
  if (d.where.maps.length > 0) facts.push([t`Onde`, <WhereText where={d.where} />]);
  if (d.links.petEgg) facts.push([t`Capturado como`, <ItemLink item={d.links.petEgg.item} id={d.links.petEgg.id} />]);
  if (d.links.leavesResource)
    facts.push([t`Deixa o recurso`, <><RecordLink record={d.links.leavesResource.resource} />{d.links.leavesResource.count > 1 && ` ×${d.links.leavesResource.count}`}</>]);
  if (d.links.summons) facts.push([t`Invoca`, <><RecordLink record={d.links.summons.monster} />{d.links.summons.count > 1 && ` ×${d.links.summons.count}`}</>]);
  if (d.links.usedByNpcs.length) facts.push([t`Usado por NPC`, d.links.usedByNpcs.map((n, i) => <span key={n.id}>{i > 0 && ', '}<RecordLink record={n} /></span>)]);
  const crumbs: Crumb[] = [{ label: t`Monstros`, link: <Link to="/{-$lang}/$version/monstros" params={params}>{t`Monstros`}</Link> }];
  if (typeName) crumbs.push({ label: typeName, link: null });
  const statRows = d.stats.filter((s) => !MONSTER_HERO_KEYS.includes(s.key));
  const hasStats = statRows.length > 0;
  const drops = d.drops.rows.length;
  return (
    <div className="item-page">
      <Breadcrumb steps={crumbs} />
      <DetailHero
        icon={<span className="entity-letter hero-letter" aria-hidden="true">{(m.name || '?').charAt(0)}</span>}
        name={m.name || `#${m.id}`}
        meta={
          <>
            <span>{typeName ? t`Monstro · ${typeName}` : t`Monstro`}</span>
            <span aria-hidden="true">·</span>
            {level ? <span className="tag tag-accent">{t`Nível ${level}`}</span> : null}
            {behaviour && <span className="tag tag-neutral">{behaviour.aggressive ? t`Agressivo` : t`Passivo`}</span>}
            <span className="tag tag-neutral">{t`ID ${monsterId}`}</span>
          </>
        }
        facts={facts}
        factsLabel={t`Ficha do monstro`}
      />
      <SectionNav
        to="/{-$lang}/$version/monstros/$id"
        id={m.id}
        links={[
          ...(hasStats ? [{ hash: 'stats', label: t`Stats` }] : []),
          ...(drops > 0 ? [{ hash: 'drops', label: t`Drops`, count: drops }] : []),
          ...(d.skills.length > 0 ? [{ hash: 'habilidades', label: t`Habilidades`, count: d.skills.length }] : []),
          ...(d.quests.total > 0 ? [{ hash: 'quests', label: t`Quests`, count: d.quests.total }] : []),
          ...(d.locations.total > 0 ? [{ hash: 'localizacoes', label: t`Localizações`, count: d.locations.total }] : []),
          { hash: 'dados', label: t`Dados brutos` },
        ]}
      />
      {(hasStats || drops > 0) && (
        <div className="item-columns">
          {hasStats && <MonsterStats rows={statRows} />}
          {drops > 0 && <MonsterDrops drops={d.drops} />}
        </div>
      )}
      {(d.skills.length > 0 || d.quests.total > 0) && (
        <div className="item-columns">
          {d.skills.length > 0 && <MonsterSkills skills={d.skills} />}
          {d.quests.total > 0 && <QuestCards title={t`Quests`} id="quests" list={d.quests} />}
        </div>
      )}
      <Locations data={d.locations} id="localizacoes" />
      <FieldsTable fields={d.fields} id="dados" />
    </div>
  );
}

type MonsterStat = MonsterDetail['stats'][number];

function MonsterStatValue({ s }: { s: MonsterStat }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: Number.isInteger(v) ? 0 : 1 }).format(v);
  const dec = (v: number, max: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(v);
  switch (s.key) {
    case 'coins':
      return <>{`${num(s.value ?? 0)}${s.variance ? ` ± ${num(s.variance)}` : ''}`}</>;
    case 'physicalAttack':
    case 'magicAttack':
      return <>{`${num(s.min ?? 0)} – ${num(s.max ?? 0)}`}</>;
    case 'magicDefense':
      return (
        <span className="stat-lines">
          {s.elements?.map((e) => (
            <span key={e.element}>
              {monsterStatLabel(i18n, e.element)} {num(e.value)}
            </span>
          ))}
        </span>
      );
    case 'attackRange':
      return <>{`${dec(s.value ?? 0, 1)} m`}</>;
    case 'attackSpeed':
      return <>{`${dec(s.value ?? 0, 2)} s`}</>;
    case 'speed': {
      const walk = dec(s.walk ?? 0, 1);
      const run = dec(s.run ?? 0, 1);
      return <>{t`andando ${walk} · correndo ${run} m/s`}</>;
    }
    default:
      return <>{num(s.value ?? 0)}</>;
  }
}

function MonsterStats({ rows }: { rows: MonsterStat[] }) {
  const { t, i18n } = useLingui();
  const titleId = useReactId();
  const known = MONSTER_GROUPS.flatMap((g) => g.keys);
  const groups = MONSTER_GROUPS.map((g, i) => ({
    title: i18n._(g.title),
    // stats sem grupo conhecido entram em Combate
    rows: rows.filter((s) => g.keys.includes(s.key) || (i === 0 && !known.includes(s.key))),
  })).filter((g) => g.rows.length > 0);
  return (
    <section id="stats" className="card item-card item-stats" aria-labelledby={titleId}>
      <h2 id={titleId}>{t`Stats`}</h2>
      {groups.map((g) => (
        <div key={g.title} className="stats-block">
          <h3>{g.title}</h3>
          <table className="kv">
            <tbody>
              {g.rows.map((s) => (
                <tr key={s.key}>
                  <th scope="row" className="muted">
                    {monsterStatLabel(i18n, s.key)}
                  </th>
                  <td>
                    <MonsterStatValue s={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}

function MonsterDrops({ drops }: { drops: MonsterDetail['drops'] }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useReactId();
  return (
    <section id="drops" className="card item-card monster-drops" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Drops`} tags={[]} />
      {(drops.dropTimes > 1 || drops.perRoll.length > 0) && <DropNote drops={drops} />}
      <MatList
        label={t`Itens`}
        items={drops.rows.map((r) => ({ ...r, extra: <span className="tag tag-accent">{formatChance(r.prob, locale)}</span> }))}
      />
    </section>
  );
}

function MonsterSkills({ skills }: { skills: MonsterDetail['skills'] }) {
  const { t } = useLingui();
  const titleId = useReactId();
  return (
    <section id="habilidades" className="card item-card card-half" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Habilidades`} tags={[]} />
      <ul className="quest-cards" aria-label={t`Habilidades`}>
        {skills.map((s, i) => {
          const lvl = s.level;
          return (
            <li key={i}>
              <span className="quest-card-name">
                {s.name ?? `#${s.id}`} <span className="muted">#{s.id}</span>
              </span>
              <span className="quest-card-meta">
                {lvl ? <span className="muted">{t`Nível ${lvl}`}</span> : null}
                <span className="muted">
                  <SkillWhen skill={s} />
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Quests em cartões (nome e faixa de nível). */
function QuestCards({ title, id, list }: { title: string; id: string; list: QuestList }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useReactId();
  return (
    <section id={id} className="card item-card card-half" aria-labelledby={titleId}>
      <CardHead id={titleId} title={title} tags={[]} />
      <ul className="quest-cards" aria-label={t`Quests`}>
        {list.rows.map((q) => {
          const lvl = levelRange(q.lvlMin, q.lvlMax);
          return (
            <li key={q.id}>
              <span className="quest-card-name">
                <QuestLink quest={q} id={q.id} />
              </span>
              <span className="quest-card-meta">{lvl && <span className="muted">{t`Nível ${lvl}`}</span>}</span>
            </li>
          );
        })}
      </ul>
      <ShowingNote shown={list.rows.length} total={list.total} locale={locale} />
    </section>
  );
}

function DropNote({ drops }: { drops: MonsterDetail['drops'] }) {
  const { locale } = useVersion();
  const times = drops.dropTimes;
  const perRoll = drops.perRoll.map((p) => `${p.n} → ${formatChance(p.prob, locale)}`).join(' · ');
  return (
    <p className="muted">
      {times > 1 && <Trans>Sorteado {times} vezes por morte.</Trans>} {perRoll && <Trans>Itens por sorteio: {perRoll}.</Trans>}{' '}
      <Trans>Cada item dropado é escolhido pela chance abaixo.</Trans>
    </p>
  );
}

function SkillWhen({ skill }: { skill: MonsterDetail['skills'][number] }) {
  const { locale } = useVersion();
  if (skill.when === 'normal') return <Trans>ataque normal</Trans>;
  if (skill.when === 'death') return <Trans>ao morrer</Trans>;
  if (skill.when !== 'hp') return null;
  const hp = skill.hpBelow;
  const chance = skill.prob !== null ? formatChance(skill.prob, locale) : null;
  return chance ? <Trans>abaixo de {hp}% do HP, {chance}</Trans> : <Trans>abaixo de {hp}% do HP</Trans>;
}

export function NpcScreen() {
  const { raw, id } = useId('/{-$lang}/$version/npcs/$id');
  const { ds } = useVersion();
  const q = useQuery({ ...npcQuery(ds, id ?? 0), enabled: id !== null });
  const { t } = useLingui();
  useTitle(q.data?.npc.name);
  const missing = t`NPC #${raw} não encontrado`;
  if (id === null) return <NotFound title={missing} />;
  return detailState(q, missing) ?? <NpcView d={q.data!} />;
}

type NpcService = NpcDetail['services'][number];
const serviceAnchor = (s: NpcService) => `servico-${s.core}`;
const serviceCount = (s: NpcService) => s.pages.reduce((n, p) => n + p.entries.length, 0) + s.skills.length;

function NpcView({ d }: { d: NpcDetail }) {
  const { t, i18n } = useLingui();
  const { params } = useVersion();
  const npc = d.npc;
  const typeName = npc.typeName;
  const npcId = npc.id;
  const facts: [string, ReactNode][] = [];
  if (d.where.maps.length > 0) facts.push([t`Onde`, <WhereText where={d.where} />]);
  if (d.basedOn) facts.push([t`Baseado no monstro`, <RecordLink record={d.basedOn} />]);
  if (d.services.length) facts.push([t`Serviços`, d.services.map((s) => serviceLabel(i18n, s.core)).join(', ')]);
  const crumbs: Crumb[] = [{ label: t`NPCs`, link: <Link to="/{-$lang}/$version/npcs" params={params}>{t`NPCs`}</Link> }];
  if (typeName) crumbs.push({ label: typeName, link: null });
  const services = d.services.filter((s) => s.pages.length > 0 || s.skills.length > 0);
  const { starts, completes } = d.quests;
  return (
    <div className="item-page">
      <Breadcrumb steps={crumbs} />
      <DetailHero
        icon={<span className="entity-letter hero-letter" aria-hidden="true">{(npc.name || '?').charAt(0)}</span>}
        name={npc.name || `#${npc.id}`}
        meta={
          <>
            <span>{typeName ? t`NPC · ${typeName}` : t`NPC`}</span>
            <span aria-hidden="true">·</span>
            <span className="tag tag-neutral">{t`ID ${npcId}`}</span>
          </>
        }
        facts={facts}
        factsLabel={t`Ficha do NPC`}
      >
        {d.hello && <GameText text={`“${d.hello}”`} label={t`Saudação`} />}
      </DetailHero>
      <SectionNav
        to="/{-$lang}/$version/npcs/$id"
        id={npc.id}
        links={[
          ...services.map((s) => ({ hash: serviceAnchor(s), label: serviceLabel(i18n, s.core), count: serviceCount(s) })),
          ...(starts.total > 0 ? [{ hash: 'inicia-quests', label: t`Inicia quests`, count: starts.total }] : []),
          ...(completes.total > 0 ? [{ hash: 'conclui-quests', label: t`Conclui quests`, count: completes.total }] : []),
          ...(d.locations.total > 0 ? [{ hash: 'localizacoes', label: t`Localizações`, count: d.locations.total }] : []),
          { hash: 'dados', label: t`Dados brutos` },
        ]}
      />
      {services.map((s) => (
        <NpcServiceCard key={s.field} s={s} />
      ))}
      {(starts.total > 0 || completes.total > 0) && (
        <div className="item-columns">
          {starts.total > 0 && <QuestCards title={t`Inicia quests`} id="inicia-quests" list={starts} />}
          {completes.total > 0 && <QuestCards title={t`Conclui quests`} id="conclui-quests" list={completes} />}
        </div>
      )}
      <Locations data={d.locations} id="localizacoes" />
      <FieldsTable fields={d.fields} id="dados" />
    </div>
  );
}

/** Um serviço do NPC: uma subseção por página (itens à venda ou o que as receitas fazem) e as habilidades ensinadas. */
function NpcServiceCard({ s }: { s: NpcService }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const titleId = useReactId();
  const pages = s.pages.length;
  const tags = pages > 1 ? [plural(pages, { one: '# página', other: '# páginas' })] : [];
  return (
    <section id={serviceAnchor(s)} className="card item-card" aria-labelledby={titleId}>
      <CardHead
        id={titleId}
        title={
          <>
            {serviceLabel(i18n, s.core)}: {s.service ? <RecordLink record={s.service} /> : `#${s.id}`}
          </>
        }
        tags={tags}
      />
      {s.pages.map((p) => {
        const items = p.entries.flatMap((e) => (e.makes ? e.makes : [{ id: e.id, item: e.item ?? null }]));
        const recipesOnly = p.entries.filter((e) => e.makes && e.makes.length === 0 && e.recipe);
        return (
          <Source
            key={p.n}
            title={
              <>
                {p.title ?? <PageN n={p.n} />} <span className="tag tag-neutral">{formatInteger(p.entries.length, locale)}</span>
              </>
            }
          >
            {items.length > 0 && <MatList label={t`Itens`} items={items} />}
            {recipesOnly.length > 0 && (
              <div className="item-chip-list">
                {recipesOnly.map((e, i) => (e.recipe ? <RecordLink key={i} record={e.recipe} /> : null))}
              </div>
            )}
          </Source>
        );
      })}
      {s.skills.length > 0 && (
        <ul className="quest-cards" aria-label={t`Habilidades`}>
          {s.skills.map((k) => (
            <li key={k.id}>
              <span className="quest-card-name">
                {k.name ?? `#${k.id}`} <span className="muted">#{k.id}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PageN({ n }: { n: number }) {
  return <Trans>Página {n}</Trans>;
}

export function ResourceScreen() {
  const { raw, id } = useId('/{-$lang}/$version/recursos/$id');
  const { ds } = useVersion();
  const q = useQuery({ ...resourceQuery(ds, id ?? 0), enabled: id !== null });
  const { t } = useLingui();
  useTitle(q.data?.resource.name);
  const missing = t`Recurso #${raw} não encontrado`;
  if (id === null) return <NotFound title={missing} />;
  return detailState(q, missing) ?? <ResourceView d={q.data!} />;
}

function ResourceView({ d }: { d: ResourceDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const s = d.stats;
  const n = (v: number) => formatInteger(v, locale);
  const sheet: [string, ReactNode][] = [];
  if (s.level) sheet.push([t`Nível`, s.level]);
  if (s.requiredLevel) sheet.push([t`Nível exigido`, s.requiredLevel]);
  if (s.gatherTime) sheet.push([t`Tempo de coleta`, `${s.gatherTime.min}${s.gatherTime.max !== s.gatherTime.min ? `–${s.gatherTime.max}` : ''} s`]);
  if (s.perGather.length) sheet.push([t`Itens por coleta`, s.perGather.map((g) => `${g.num} (${formatChance(g.prob, locale)})`).join(t` ou `)]);
  if (s.exp) sheet.push([t`Experiência`, n(s.exp)]);
  if (s.spirit) sheet.push([t`Espírito`, n(s.spirit)]);
  if (s.gatherersAtOnce) sheet.push([t`Coletores ao mesmo tempo`, s.gatherersAtOnce]);
  if (s.permanent !== null) sheet.push([t`Permanente`, s.permanent ? t`Sim` : t`Não`]);
  if (s.action) sheet.push([t`Ação`, s.action]);
  if (d.tool) sheet.push([t`Ferramenta`, <ItemLink item={d.tool.item} id={d.tool.id} />]);
  const typeName = d.resource.typeName;
  const resourceId = d.resource.id;
  return (
    <>
      <Head
        icon={d.resource.icon}
        name={d.resource.name || `#${d.resource.id}`}
        path={typeName ? t`Recurso · ${typeName} · ID ${resourceId}` : t`Recurso · ID ${resourceId}`}
        where={d.where}
        sheet={sheet}
        sheetLabel={t`Ficha do recurso`}
      />
      {d.yields.length > 0 && (
        <Panel title={t`Rende`} count={formatInteger(d.yields.length, locale)}>
          <ChanceList rows={d.yields.map((y) => ({ key: y.id, node: <ItemLink item={y.item} id={y.id} />, prob: y.prob }))} />
          {d.yields.length > 1 && (
            <p className="muted">
              <Trans>Cada item coletado é escolhido pelas chances mostradas.</Trans>
            </p>
          )}
        </Panel>
      )}
      {d.summons.length > 0 && (
        <Panel title={t`Pode invocar ao coletar`}>
          <ChanceList
            rows={d.summons.map((x, i) => ({
              key: i,
              node: <><RecordLink record={x.monster} />{x.num > 1 && ` ×${x.num}`}</>,
              prob: x.prob !== null && x.prob > 0 && x.prob < 1 ? x.prob : null,
            }))}
          />
        </Panel>
      )}
      {d.leftBy.length > 0 && (
        <Panel title={t`Deixado por`}>
          <ChanceList
            rows={d.leftBy.map((x) => ({
              key: x.monster.id,
              node: <><RecordLink record={x.monster} />{x.amount > 1 && ` ×${x.amount}`}</>,
              prob: x.prob !== null && x.prob > 0 && x.prob < 1 ? x.prob : null,
            }))}
          />
        </Panel>
      )}
      <Quests title={t`Quests`} list={d.quests} />
      <Locations data={d.locations} />
      <FieldsTable fields={d.fields} />
    </>
  );
}

export function RecipeScreen() {
  const { raw, id } = useId('/{-$lang}/$version/receitas/$id');
  const { ds } = useVersion();
  const q = useQuery({ ...recipeQuery(ds, id ?? 0), enabled: id !== null });
  const { t } = useLingui();
  useTitle(q.data?.recipe.name);
  const missing = t`Receita #${raw} não encontrada`;
  if (id === null) return <NotFound title={missing} />;
  return detailState(q, missing) ?? <RecipeView d={q.data!} />;
}

function RecipeView({ d }: { d: RecipeDetail }) {
  const { t } = useLingui();
  const { locale, params, ds } = useVersion();
  const s = d.stats;
  const n = (v: number) => formatInteger(v, locale);
  const r = d.recipe;
  const facts: [string, ReactNode][] = [];
  if (s.skill) {
    const skill = s.skill.name ?? `#${s.skill.id}`;
    const level = s.skill.level;
    facts.push([t`Habilidade de criação`, level ? t`${skill} nível ${level}` : skill]);
  }
  if (s.makesPerCraft) facts.push([t`Faz por criação`, s.makesPerCraft]);
  if (s.fee) {
    const fee = n(s.fee);
    facts.push([t`Taxa`, t`${fee} moedas`]);
  }
  if (s.failChance) facts.push([t`Chance de falha`, formatChance(s.failChance, locale)]);
  if (s.craftTime) facts.push([t`Tempo de criação`, `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(s.craftTime)} s`]);
  if (s.exp) facts.push([t`Experiência`, n(s.exp)]);
  if (s.spirit) facts.push([t`Espírito`, n(s.spirit)]);
  if (s.upgradeRate) facts.push([t`Taxa de aprimoramento`, formatChance(s.upgradeRate, locale)]);
  const level = s.recipeLevel;
  const recipeId = r.id;
  const name = r.name || `#${r.id}`;
  const path = [r.majorName, r.subName].filter(Boolean).join(' › ');
  const crumbs: Crumb[] = [{ label: t`Receitas`, link: <Link to="/{-$lang}/$version/receitas" params={params}>{t`Receitas`}</Link> }];
  if (r.majorName)
    crumbs.push({
      label: r.majorName,
      link: (
        <Link to="/{-$lang}/$version/receitas" params={params} search={{ maj: r.majorName }}>
          {r.majorName}
        </Link>
      ),
    });
  if (r.subName) crumbs.push({ label: r.subName, link: null });
  const matCount = d.materials.length + d.upgrades.length;
  return (
    <div className="item-page">
      <Breadcrumb steps={crumbs} />
      <DetailHero
        icon={<ItemIcon dataset={ds} icon={r.icon} alt="" size={64} />}
        name={name}
        meta={
          <>
            <span>{path ? t`Receita · ${path}` : t`Receita`}</span>
            <span aria-hidden="true">·</span>
            {level ? <span className="tag tag-accent">{t`Nível ${level}`}</span> : null}
            <span className="tag tag-neutral">{t`ID ${recipeId}`}</span>
          </>
        }
        facts={facts}
        factsLabel={t`Ficha da receita`}
      />
      <SectionNav
        to="/{-$lang}/$version/receitas/$id"
        id={r.id}
        links={[
          ...(d.makes.length > 0 ? [{ hash: 'faz', label: t`Faz` }] : []),
          ...(matCount > 0 ? [{ hash: 'materiais', label: t`Materiais`, count: matCount }] : []),
          ...(d.npcs.total > 0 || d.services.length > 0 ? [{ hash: 'criado-em', label: t`Criado em`, count: d.npcs.total }] : []),
          { hash: 'dados', label: t`Dados brutos` },
        ]}
      />
      {(d.makes.length > 0 || matCount > 0) && (
        <div className="item-columns">
          {d.makes.length > 0 && <RecipeMakes d={d} />}
          {matCount > 0 && <RecipeMaterials d={d} />}
        </div>
      )}
      {(d.npcs.total > 0 || d.services.length > 0) && <RecipeMadeAt d={d} />}
      <FieldsTable fields={d.fields} id="dados" />
    </div>
  );
}

function RecipeMakes({ d }: { d: RecipeDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useReactId();
  const many = d.makes.length > 1;
  return (
    <section id="faz" className="card item-card recipe-makes" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Faz`} tags={[]} />
      <MatList
        label={t`Itens`}
        items={d.makes.map((m) => ({
          ...m,
          extra: many || (m.prob !== null && m.prob < 1) ? <span className="tag tag-accent">{formatChance(m.prob ?? 0, locale)}</span> : null,
        }))}
      />
      {many && (
        <p className="muted">
          <Trans>Um destes é feito, pelas chances mostradas.</Trans>
        </p>
      )}
    </section>
  );
}

function RecipeMaterials({ d }: { d: RecipeDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useReactId();
  const up = formatInteger(d.upgrades.length, locale);
  const mats = formatInteger(d.materials.length, locale);
  // com só materiais, a tag repetiria o título
  const tags = d.upgrades.length > 0 ? [t`Aprimora · ${up}`, ...(d.materials.length > 0 ? [t`Materiais · ${mats}`] : [])] : [];
  return (
    <section id="materiais" className="card item-card recipe-materials" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Materiais`} tags={tags} />
      {d.upgrades.length > 0 && (
        <Source title={t`Aprimora`}>
          <MatList label={t`Itens aprimorados`} items={d.upgrades} />
        </Source>
      )}
      {d.materials.length > 0 &&
        (d.upgrades.length > 0 ? (
          <Source title={t`Mais`}>
            <MatList label={t`Materiais`} items={d.materials} />
          </Source>
        ) : (
          <MatList label={t`Materiais`} items={d.materials} />
        ))}
    </section>
  );
}

function RecipeMadeAt({ d }: { d: RecipeDetail }) {
  const { t } = useLingui();
  const titleId = useReactId();
  const tags = d.npcs.total > 0 ? [plural(d.npcs.total, { one: '# NPC', other: '# NPCs' })] : [];
  return (
    <section id="criado-em" className="card item-card" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Criado em`} tags={tags} />
      {d.services.length > 0 && (
        <p className="muted recipe-services">
          <Trans>Serviço:</Trans>{' '}
          {d.services.map((x, i) => (
            <span key={x.id}>
              {i > 0 && ', '}
              <RecordLink record={x} />
            </span>
          ))}
        </p>
      )}
      {d.npcs.rows.length > 0 && (
        <ul className="quest-cards npc-cards" aria-label={t`NPCs`}>
          {d.npcs.rows.map((row) => (
            <li key={row.npc.id}>
              <span className="quest-card-name">
                <RecordLink record={row.npc} />
              </span>
              <span className="quest-card-meta">
                <WhereText where={row.where} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {d.npcs.total > d.npcs.rows.length && (
        <p className="muted">
          <Plural value={d.npcs.total - d.npcs.rows.length} one="e mais # NPC" other="e mais # NPCs" />
        </p>
      )}
    </section>
  );
}
