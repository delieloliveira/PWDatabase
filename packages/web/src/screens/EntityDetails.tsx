import { useEffect, useId as useReactId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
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
import { Breadcrumb, CardHead, SectionNav, Source, type Crumb } from '../ui/DetailLayout';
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

function MonsterView({ d }: { d: MonsterDetail }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: Number.isInteger(v) ? 0 : 1 }).format(v);
  const dec = (v: number, max: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(v);
  const value = (s: MonsterDetail['stats'][number]): ReactNode => {
    switch (s.key) {
      case 'level':
        return s.value;
      case 'coins':
        return `${num(s.value ?? 0)}${s.variance ? ` ± ${num(s.variance)}` : ''}`;
      case 'physicalAttack':
      case 'magicAttack':
        return `${num(s.min ?? 0)} – ${num(s.max ?? 0)}`;
      case 'magicDefense':
        return s.elements?.map((e) => `${monsterStatLabel(i18n, e.element)} ${num(e.value)}`).join(' · ');
      case 'attackRange':
        return `${dec(s.value ?? 0, 1)} m`;
      case 'attackSpeed':
        return `${dec(s.value ?? 0, 2)} s`;
      case 'speed': {
        const walk = dec(s.walk ?? 0, 1);
        const run = dec(s.run ?? 0, 1);
        return t`andando ${walk} · correndo ${run} m/s`;
      }
      case 'behaviour':
        return s.aggressive ? t`Agressivo` : t`Passivo`;
      default:
        return num(s.value ?? 0);
    }
  };
  const sheet: [string, ReactNode][] = d.stats.map((s) => [monsterStatLabel(i18n, s.key), value(s)]);
  if (d.links.petEgg) sheet.push([t`Capturado como`, <ItemLink item={d.links.petEgg.item} id={d.links.petEgg.id} />]);
  if (d.links.leavesResource)
    sheet.push([t`Deixa o recurso`, <><RecordLink record={d.links.leavesResource.resource} />{d.links.leavesResource.count > 1 && ` ×${d.links.leavesResource.count}`}</>]);
  if (d.links.summons) sheet.push([t`Invoca`, <><RecordLink record={d.links.summons.monster} />{d.links.summons.count > 1 && ` ×${d.links.summons.count}`}</>]);
  if (d.links.usedByNpcs.length) sheet.push([t`Usado por NPC`, d.links.usedByNpcs.map((n, i) => <span key={n.id}>{i > 0 && ', '}<RecordLink record={n} /></span>)]);
  const typeName = d.monster.typeName;
  const monsterId = d.monster.id;
  return (
    <>
      <Head
        letter={(d.monster.name || '?').charAt(0)}
        name={d.monster.name || `#${d.monster.id}`}
        path={typeName ? t`Monstro · ${typeName} · ID ${monsterId}` : t`Monstro · ID ${monsterId}`}
        where={d.where}
        sheet={sheet}
        sheetLabel={t`Ficha do monstro`}
      />
      {d.drops.rows.length > 0 && (
        <Panel title={t`Drops`} count={formatInteger(d.drops.rows.length, locale)}>
          {(d.drops.dropTimes > 1 || d.drops.perRoll.length > 0) && <DropNote drops={d.drops} />}
          <ChanceList rows={d.drops.rows.map((r) => ({ key: r.id, node: <ItemLink item={r.item} id={r.id} />, prob: r.prob }))} />
        </Panel>
      )}
      {d.skills.length > 0 && (
        <Panel title={t`Habilidades`} count={formatInteger(d.skills.length, locale)}>
          <div className="table-card">
            <table className="table compact">
              <thead>
                <tr>
                  <th>{t`Habilidade`}</th>
                  <th className="num">{t`Nível`}</th>
                  <th>{t`Quando`}</th>
                </tr>
              </thead>
              <tbody>
                {d.skills.map((s, i) => (
                  <tr key={i}>
                    <td>
                      {s.name ?? `#${s.id}`} <span className="muted">#{s.id}</span>
                    </td>
                    <td className="num">{s.level ?? ''}</td>
                    <td className="muted">
                      <SkillWhen skill={s} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      <Quests title={t`Quests`} list={d.quests} />
      <Locations data={d.locations} />
      <FieldsTable fields={d.fields} />
    </>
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

function NpcView({ d }: { d: NpcDetail }) {
  const { t, i18n } = useLingui();
  const sheet: [string, ReactNode][] = [];
  if (d.basedOn) sheet.push([t`Baseado no monstro`, <RecordLink record={d.basedOn} />]);
  if (d.services.length) sheet.push([t`Serviços`, d.services.map((s) => serviceLabel(i18n, s.core)).join(', ')]);
  const typeName = d.npc.typeName;
  const npcId = d.npc.id;
  return (
    <>
      <Head
        letter={(d.npc.name || '?').charAt(0)}
        name={d.npc.name || `#${d.npc.id}`}
        path={typeName ? t`NPC · ${typeName} · ID ${npcId}` : t`NPC · ID ${npcId}`}
        where={d.where}
        sheet={sheet}
        sheetLabel={t`Ficha do NPC`}
      >
        {d.hello && <GameText text={`“${d.hello}”`} label={t`Saudação`} />}
      </Head>
      {d.services
        .filter((s) => s.pages.length > 0 || s.skills.length > 0)
        .map((s) => (
          <Panel key={s.field} title={<>{serviceLabel(i18n, s.core)}: {s.service ? <RecordLink record={s.service} /> : `#${s.id}`}</>}>
            {s.pages.map((p) => (
              <div key={p.n}>
                <h3>
                  {p.title ?? <PageN n={p.n} />} <span className="tag tag-neutral">{p.entries.length}</span>
                </h3>
                <div className="item-chip-list">
                  {p.entries.map((e, i) =>
                    e.makes ? (
                      e.makes.length ? (
                        e.makes.map((m) => <ItemLink key={`${i}:${m.id}`} item={m.item} id={m.id} />)
                      ) : e.recipe ? (
                        <RecordLink key={i} record={e.recipe} />
                      ) : null
                    ) : (
                      <ItemLink key={i} item={e.item ?? null} id={e.id} />
                    )
                  )}
                </div>
              </div>
            ))}
            {s.skills.length > 0 && (
              <ul className="plain-list cols3">
                {s.skills.map((k) => (
                  <li key={k.id}>
                    {k.name ?? `#${k.id}`} <span className="muted">#{k.id}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ))}
      <Quests title={t`Inicia quests`} list={d.quests.starts} />
      <Quests title={t`Conclui quests`} list={d.quests.completes} />
      <Locations data={d.locations} />
      <FieldsTable fields={d.fields} />
    </>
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
  const { locale, params } = useVersion();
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
  const titleId = useReactId();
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
      <section className="card item-hero" aria-labelledby={titleId}>
        <div className="hero-id">
          <RecipeIcon icon={r.icon} />
          <div className="hero-title">
            <h1 id={titleId}>{name}</h1>
            <div className="hero-meta">
              <span>{path ? t`Receita · ${path}` : t`Receita`}</span>
              <span aria-hidden="true">·</span>
              {level ? <span className="tag tag-accent">{t`Nível ${level}`}</span> : null}
              <span className="tag tag-neutral">{t`ID ${recipeId}`}</span>
            </div>
          </div>
        </div>
        {facts.length > 0 && (
          <dl className="hero-facts" aria-label={t`Ficha da receita`}>
            {facts.map(([k, v]) => (
              <div key={k} className="sheet-field">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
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

function RecipeIcon({ icon }: { icon: number }) {
  const { ds } = useVersion();
  return (
    <div className="hero-icon">
      <ItemIcon dataset={ds} icon={icon} alt="" size={64} />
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
