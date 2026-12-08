import { useEffect, useId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { ApiError, classesQuery, itemQuery, type ItemDetail } from '../api/client';
import { formatChance, levelRange } from '../game/format';
import { itemNameColor } from '../game/itemColors';
import { listLabel } from '../i18n/domain';
import { questKindLabel, requirementAbbr, requirementLabel, statLabel } from '../i18n/vocab';
import { useVersion } from '../layout/useVersion';
import { ClassChips } from '../ui/ClassChips';
import { FieldsTable } from '../ui/FieldsTable';
import { formatInteger } from '../ui/format';
import { GameText } from '../ui/GameText';
import { ItemIcon } from '../ui/ItemIcon';
import { AddonsView, RefineView, SetView, StatsSections, StatValue } from '../ui/ItemParts';
import { ItemLink } from '../ui/ItemLink';
import { ShowingNote } from '../ui/Panel';
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { WhereText } from '../ui/WhereText';
import { parseDetailId } from '../ui/detailId';

/**
 * Detalhe do Item (site/pages/item.php), no layout do redesign: herói com a faixa-resumo, Stats ao lado de
 * "Como conseguir", "Usos" e os dados brutos recolhidos.
 */
export function ItemScreen() {
  const { id } = useParams({ from: '/{-$lang}/$version/itens/$id' });
  const { ds } = useVersion();
  const itemId = parseDetailId(id);
  const q = useQuery({ ...itemQuery(ds, itemId ?? 0), enabled: itemId !== null });
  const { t } = useLingui();
  const missing = itemId === null || (q.error instanceof ApiError && q.error.code === 'NOT_FOUND');
  const notFound = t`Item #${id} não encontrado`;
  const title = q.data?.item.name ?? (missing ? notFound : undefined);
  useEffect(() => {
    if (title) document.title = t`${title} · PW Database`;
  }, [title, t]);

  if (missing) return <h1>{notFound}</h1>;
  if (q.isError) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  if (!q.data) return <p className="muted" aria-busy="true" />;
  // key: trocar de item recomeça a página (o que estava aberto fecha)
  return <ItemView key={q.data.item.id} d={q.data} />;
}

type Item = ItemDetail['item'];
type ItemsSearch = { g?: string; l?: number; maj?: number; sub?: number };

/** Stats que aparecem na faixa-resumo, por prioridade (as três primeiras que o item tem). */
const SUMMARY_STATS = ['physicalAttack', 'magicAttack', 'attackRate', 'attackRange', 'physicalDefense', 'hp', 'mp', 'evasion'];

function ItemView({ d }: { d: ItemDetail }) {
  const { i18n } = useLingui();
  const it = d.item;
  const list = listLabel(i18n, it.list.name, it.list.label);
  const hasStats =
    (d.stats !== null && d.stats.stats.length + d.stats.requirements.length + d.stats.sockets.length > 0) || d.addons !== null || d.refine !== null || d.sets.length > 0;
  const getCount =
    d.craftedWith.length + d.droppedBy.total + d.harvestedFrom.rows.length + d.soldBy.length + d.questRewards.total + d.obtainedByDecomposing.total;
  const useCount = d.usedIn.total + d.questUses.total + d.decomposesInto.length + d.toolFor.length;
  return (
    <div className="item-page">
      <Breadcrumb it={it} list={list} />
      <Hero d={d} list={list} />
      <SectionNav item={it.id} stats={hasStats} getCount={getCount} useCount={useCount} />
      {(hasStats || getCount > 0) && (
        <div className="item-columns">
          {hasStats && <StatsCard d={d} />}
          {getCount > 0 && <HowToGet d={d} />}
        </div>
      )}
      {useCount > 0 && <Uses d={d} />}
      <FieldsTable fields={d.fields} id="dados" />
    </div>
  );
}

/** "Itens › Arma › Acha › Lança": cada degrau leva à lista filtrada; o último é a página atual. */
function Breadcrumb({ it, list }: { it: Item; list: string }) {
  const { t } = useLingui();
  const { params } = useVersion();
  const g = it.group ?? undefined;
  const maj = it.major !== null && it.major >= 0 ? it.major : undefined;
  const steps: { label: string; search: ItemsSearch | null }[] = [
    { label: t`Itens`, search: g ? { g } : null },
    { label: list, search: g ? { g, l: it.list.idx } : null },
  ];
  if (it.majorName) steps.push({ label: it.majorName, search: g ? { g, l: it.list.idx, maj } : null });
  if (it.subName && it.sub !== null) steps.push({ label: it.subName, search: g ? { g, l: it.list.idx, maj, sub: it.sub } : null });
  return (
    <nav aria-label={t`Caminho`} className="crumbs">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <span key={i} className="crumb">
            {i > 0 && <span aria-hidden="true">›</span>}
            {last ? (
              <span aria-current="page" className="crumb-current">
                {s.label}
              </span>
            ) : s.search ? (
              <Link to="/{-$lang}/$version/itens" params={params} search={s.search}>
                {s.label}
              </Link>
            ) : (
              <span>{s.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Identidade do item: ícone, nome nas cores do jogo, tags, descrição, faixa-resumo e classes. */
function Hero({ d, list }: { d: ItemDetail; list: string }) {
  const { t } = useLingui();
  const { ds, locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const it = d.item;
  const titleId = useId();
  const path = [list, it.majorName, it.subName].filter(Boolean).join(' › ');
  const level = it.reqLevel;
  const grade = it.grade;
  const pile = n(it.pile);
  const itemId = it.id;
  return (
    <section className="card item-hero" aria-labelledby={titleId}>
      <div className="hero-id">
        <div className="hero-icon">
          <ItemIcon dataset={ds} icon={it.icon} alt="" size={64} />
        </div>
        <div className="hero-title">
          <h1 id={titleId} className="item-name-tip" style={{ color: itemNameColor(it.color) }}>
            {it.name}
          </h1>
          <div className="hero-meta">
            <span>{path}</span>
            <span aria-hidden="true">·</span>
            {level ? <span className="tag tag-accent">{t`Nível ${level}`}</span> : null}
            {grade ? <span className="tag tag-neutral">{t`Grade ${grade}`}</span> : null}
            {it.pile > 1 && <span className="tag tag-neutral">{t`Pilha ${pile}`}</span>}
            <span className="tag tag-neutral">{t`ID ${itemId}`}</span>
          </div>
        </div>
      </div>
      {it.descr && <GameText text={it.descr} label={t`Descrição`} />}
      <Summary d={d} />
      <HeroFacts d={d} />
      {d.classes && <UsedBy classes={d.classes} />}
    </section>
  );
}

/** Faixa-resumo: as stats principais, os requisitos e o preço, em números grandes. */
function Summary({ d }: { d: ItemDetail }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const cells: { label: string; value: ReactNode }[] = [];
  const stats = d.stats?.stats ?? [];
  for (const key of SUMMARY_STATS) {
    const s = stats.find((x) => x.key === key);
    if (s && cells.length < 3) cells.push({ label: statLabel(i18n, s.key), value: <StatValue stat={s} locale={locale} /> });
  }
  const reqs = d.stats?.requirements ?? [];
  if (reqs.length)
    cells.push({
      label: t`Requisitos`,
      value: reqs.map((r, i) => (
        <span key={r.key}>
          {i > 0 && ' · '}
          {n(r.value)}{' '}
          <abbr className="unit" title={requirementLabel(i18n, r.key)}>
            {requirementAbbr(i18n, r.key)}
          </abbr>
        </span>
      )),
    });
  if (d.item.price !== null)
    cells.push({
      label: t`Preço venda / compra`,
      value: (
        <>
          {n(d.item.price)} <span className="unit">/ {n(d.item.shopPrice ?? 0)}</span>
        </>
      ),
    });
  if (cells.length === 0) return null;
  return (
    <div role="group" aria-label={t`Resumo do item`}>
      <dl className="item-summary">
        {cells.map((c) => (
          <div key={c.label}>
            <dt>{c.label}</dt>
            <dd>{c.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Conjunto e quests que o item inicia: só quando existem. */
function HeroFacts({ d }: { d: ItemDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  if (d.sets.length === 0 && d.startsQuests.total === 0) return null;
  return (
    <dl className="hero-facts">
      {d.sets.length > 0 && (
        <div className="sheet-field">
          <dt>{t`Conjunto`}</dt>
          <dd>
            {d.sets.map((s, i) => (
              <span key={s.set.id}>
                {i > 0 && ', '}
                <RecordLink record={s.set} />
              </span>
            ))}
          </dd>
        </div>
      )}
      {d.startsQuests.total > 0 && (
        <div className="sheet-field">
          <dt>{t`Inicia quest`}</dt>
          <dd>
            {d.startsQuests.rows.map((r, i) => (
              <span key={r.id}>
                {i > 0 && ', '}
                <QuestLink quest={r.quest} id={r.id} /> <span className="muted">#{r.id}</span>
                {d.startsQuests.total > 1 && r.prob !== null && r.prob > 0 && r.prob < 1 && <span className="tag tag-accent">{formatChance(r.prob, locale)}</span>}
              </span>
            ))}
            {d.startsQuests.total > d.startsQuests.rows.length && ' …'}
          </dd>
        </div>
      )}
    </dl>
  );
}

/** "Usado por · 8 de 12 classes" e os chips (as que não podem, riscadas). */
function UsedBy({ classes }: { classes: { all: boolean; ids: number[] } }) {
  const { t } = useLingui();
  const { ds } = useVersion();
  const total = useQuery(classesQuery(ds)).data?.length ?? 0;
  const on = classes.ids.length;
  const label = classes.all ? t`Usado por · todas as classes` : on === 0 ? t`Usado por · nenhuma classe` : t`Usado por · ${on} de ${total} classes`;
  return (
    <div className="used-by">
      <div className="eyebrow">{label}</div>
      {!classes.all && on > 0 && <ClassChips classes={classes} strike />}
    </div>
  );
}

/** Atalhos para as seções que existem nesta página. */
function SectionNav({ item, stats, getCount, useCount }: { item: number; stats: boolean; getCount: number; useCount: number }) {
  const { t } = useLingui();
  const { params, locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const to = '/{-$lang}/$version/itens/$id' as const;
  const p = { ...params, id: String(item) };
  // "Dados brutos" fica recolhido: o atalho também abre
  const openRaw = () => {
    const raw = document.getElementById('dados');
    if (raw instanceof HTMLDetailsElement) raw.open = true;
  };
  return (
    <nav aria-label={t`Seções da página`} className="section-nav">
      {stats && (
        <Link to={to} params={p} hash="stats" className="section-link">
          {t`Stats`}
        </Link>
      )}
      {getCount > 0 && (
        <Link to={to} params={p} hash="como-conseguir" className="section-link">
          {t`Como conseguir`}
          <span className="tag tag-accent">{n(getCount)}</span>
        </Link>
      )}
      {useCount > 0 && (
        <Link to={to} params={p} hash="usos" className="section-link">
          {t`Usos`}
          <span className="tag tag-accent">{n(useCount)}</span>
        </Link>
      )}
      <Link to={to} params={p} hash="dados" className="section-link" onClick={openRaw}>
        {t`Dados brutos`}
      </Link>
    </nav>
  );
}

/** Um bloco recolhível dentro de Stats (Addons, Refino, Conjunto). */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>
        <span>{title}</span>
        <span className="muted fold-hint" aria-hidden="true">
          <span className="when-closed">
            <Trans>mostrar</Trans>
          </span>
          <span className="when-open">
            <Trans>ocultar</Trans>
          </span>
        </span>
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

function StatsCard({ d }: { d: ItemDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useId();
  return (
    <section id="stats" className="card item-card item-stats" aria-labelledby={titleId}>
      <h2 id={titleId}>{t`Stats`}</h2>
      {d.stats && <StatsSections stats={d.stats} locale={locale} />}
      {(d.addons || d.refine || d.sets.length > 0) && (
        <div className="folds">
          {d.addons && (
            <Fold title={t`Addons`}>
              <AddonsView addons={d.addons} locale={locale} />
            </Fold>
          )}
          {d.refine && (
            <Fold title={t`Refino`}>
              <RefineView refine={d.refine} addonList={d.fields.addonList} />
            </Fold>
          )}
          {d.sets.length > 0 && (
            <Fold title={t`Conjunto`}>
              {d.sets.map((s) => (
                <SetView key={s.set.id} set={s} current={d.item.id} />
              ))}
            </Fold>
          )}
        </div>
      )}
    </section>
  );
}

/** Uma fonte (ou um uso) com subtítulo: região nomeada dentro da seção. */
function Source({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="item-source" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
}

function HowToGet({ d }: { d: ItemDetail }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const titleId = useId();
  const recipes = d.craftedWith.length;
  const drops = n(d.droppedBy.total);
  const harvest = n(d.harvestedFrom.rows.length);
  const shops = n(d.soldBy.length);
  const quests = n(d.questRewards.total);
  const decompose = n(d.obtainedByDecomposing.total);
  const tags = [
    recipes > 0 && plural(recipes, { one: 'Criar · # receita', other: 'Criar · # receitas' }),
    d.droppedBy.total > 0 && t`Drop · ${drops}`,
    d.harvestedFrom.rows.length > 0 && t`Coleta · ${harvest}`,
    d.soldBy.length > 0 && t`Loja · ${shops}`,
    d.questRewards.total > 0 && t`Quests · ${quests}`,
    d.obtainedByDecomposing.total > 0 && t`Decomposição · ${decompose}`,
  ].filter((x): x is string => !!x);
  return (
    <section id="como-conseguir" className="card item-card item-get" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Como conseguir`} tags={tags} />
      {recipes > 0 && (
        <Source title={t`Criado com`}>
          {d.craftedWith.map((c) => (
            <RecipeCard key={c.recipe.id} c={c} />
          ))}
        </Source>
      )}
      {d.droppedBy.total > 0 && (
        <Source title={t`Dropado por`}>
          <Table head={[t`Monstro`, t`Nível`, t`Chance`, t`Onde`]} numeric={[1, 2]}>
            {d.droppedBy.rows.map((r) => (
              <tr key={`${r.monster.list}:${r.monster.id}`}>
                <td>
                  <RecordLink record={r.monster} />
                </td>
                <td className="num">{r.level ?? ''}</td>
                <td className="num">{formatChance(r.prob, locale)}</td>
                <td>
                  <WhereText where={r.where} />
                </td>
              </tr>
            ))}
          </Table>
          <ShowingNote shown={d.droppedBy.rows.length} total={d.droppedBy.total} locale={locale} />
        </Source>
      )}
      {d.harvestedFrom.rows.length > 0 && (
        <Source title={t`Coletado de`}>
          <Table head={[t`Recurso`, t`Nível`, t`Chance`, t`Onde`]} numeric={[1, 2]}>
            {d.harvestedFrom.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <RecordLink record={r.resource} />
                </td>
                <td className="num">{r.level ?? ''}</td>
                <td className="num">{r.prob !== null ? formatChance(r.prob, locale) : ''}</td>
                <td>
                  <WhereText where={r.where} />
                </td>
              </tr>
            ))}
          </Table>
        </Source>
      )}
      {d.soldBy.length > 0 && (
        <Source title={t`Vendido por`}>
          <ul className="plain-list">
            {d.soldBy.map((s) => (
              <li key={s.shop.id}>
                <RecordLink record={s.shop} />
                {s.npcs.length > 0 && ' — '}
                {s.npcs.map((r) => (
                  <span key={r.npc.id} className="npc-where">
                    <RecordLink record={r.npc} /> <WhereText where={r.where} />
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </Source>
      )}
      {d.questRewards.total > 0 && (
        <Source title={t`Recompensa de quest`}>
          <Table head={[t`Quest`, t`Nível`, t`Quantidade`, t`Chance`]} numeric={[1, 2, 3]}>
            {d.questRewards.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <QuestLink quest={r.quest} id={r.quest.id} /> {r.kind !== 'award' && <QuestKind kind={r.kind} />}
                </td>
                <td className="num">{levelRange(r.quest.lvlMin, r.quest.lvlMax)}</td>
                <td className="num">{r.amount || ''}</td>
                <td className="num">{r.prob !== null ? formatChance(r.prob, locale) : ''}</td>
              </tr>
            ))}
          </Table>
          <ShowingNote shown={d.questRewards.rows.length} total={d.questRewards.total} locale={locale} />
        </Source>
      )}
      {d.obtainedByDecomposing.total > 0 && (
        <Source title={t`Obtido ao decompor`}>
          <div className="item-chip-list">
            {d.obtainedByDecomposing.rows.map((m, i) => (
              <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
            ))}
          </div>
          <ShowingNote shown={d.obtainedByDecomposing.rows.length} total={d.obtainedByDecomposing.total} locale={locale} />
        </Source>
      )}
    </section>
  );
}

function QuestKind({ kind }: { kind: string }) {
  const { i18n } = useLingui();
  return <span className="muted">{questKindLabel(i18n, kind)}</span>;
}

/** Uma receita: nome, materiais com quantidade e onde é feita. */
function RecipeCard({ c }: { c: ItemDetail['craftedWith'][number] }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const titleId = useId();
  const count = c.materials.length;
  return (
    <article className="recipe-card" aria-labelledby={titleId}>
      <header>
        <h4 id={titleId}>
          <RecordLink record={c.recipe} />
        </h4>
        <span className="muted">
          {plural(count, { one: '# material', other: '# materiais' })}
          {c.fee !== null && (
            <>
              {' · '}
              <Fee fee={n(c.fee)} />
            </>
          )}
          {c.prob !== null && <span className="tag tag-accent">{formatChance(c.prob, locale)}</span>}
        </span>
      </header>
      <ul className="materials" aria-label={t`Materiais`}>
        {c.materials.map((m, i) => (
          <li key={i}>
            <ItemLink item={m.item} id={m.id} />
            <span className="mat-qty">×{n(m.amount || 1)}</span>
          </li>
        ))}
      </ul>
      {c.npcs.total > 0 && (
        <div className="recipe-where">
          <span className="eyebrow">{t`Feito em`}</span>
          {c.npcs.rows.map((r) => (
            <span key={r.npc.id} className="npc-where">
              <RecordLink record={r.npc} /> <WhereText where={r.where} />
            </span>
          ))}
          {c.npcs.total > c.npcs.rows.length && (
            <span className="muted">
              <More count={c.npcs.total - c.npcs.rows.length} />
            </span>
          )}
        </div>
      )}
    </article>
  );
}

/** Cabeçalho de seção com o título e uma tag por tipo de fonte (ou de uso). */
function CardHead({ id, title, tags }: { id: string; title: string; tags: string[] }) {
  return (
    <div className="card-head">
      <h2 id={id}>{title}</h2>
      {tags.map((tag) => (
        <span key={tag} className="tag tag-neutral">
          {tag}
        </span>
      ))}
    </div>
  );
}

/** Uma receita que consome o item: nome, quanto usa e o que produz. */
function UseRecipeCard({ r }: { r: ItemDetail['usedIn']['rows'][number] }) {
  const { t } = useLingui();
  const { locale } = useVersion();
  const titleId = useId();
  const needed = formatInteger(r.needed, locale);
  return (
    <article className="recipe-card" aria-labelledby={titleId}>
      <header>
        <h4 id={titleId}>
          <RecordLink record={r.recipe} />
        </h4>
        {r.needed > 0 && <span className="muted">{t`Usa ×${needed}`}</span>}
      </header>
      <ul className="materials" aria-label={t`Produz`}>
        {r.makes.map((m) => (
          <li key={m.id}>
            <ItemLink item={m.item} id={m.id} />
          </li>
        ))}
      </ul>
    </article>
  );
}

function Uses({ d }: { d: ItemDetail }) {
  const { t, i18n } = useLingui();
  const { locale } = useVersion();
  const titleId = useId();
  const n = (v: number) => formatInteger(v, locale);
  const recipes = n(d.usedIn.total);
  const quests = n(d.questUses.total);
  const decompose = n(d.decomposesInto.length);
  const harvest = n(d.toolFor.length);
  const tags = [
    d.usedIn.total > 0 && t`Receitas · ${recipes}`,
    d.questUses.total > 0 && t`Quests · ${quests}`,
    d.decomposesInto.length > 0 && t`Decomposição · ${decompose}`,
    d.toolFor.length > 0 && t`Coleta · ${harvest}`,
  ].filter((x): x is string => !!x);
  return (
    <section id="usos" className="card item-card item-uses" aria-labelledby={titleId}>
      <CardHead id={titleId} title={t`Usos`} tags={tags} />
      {d.usedIn.total > 0 && (
        <Source title={t`Usado em receitas`}>
          {d.usedIn.rows.map((r) => (
            <UseRecipeCard key={r.recipe.id} r={r} />
          ))}
          <ShowingNote shown={d.usedIn.rows.length} total={d.usedIn.total} locale={locale} />
        </Source>
      )}
      {d.questUses.total > 0 && (
        <Source title={t`Usado em quests`}>
          <Table head={[t`Quest`, t`Nível`, t`Quantidade`, t`Como`]} numeric={[1, 2]}>
            {d.questUses.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <QuestLink quest={r.quest} id={r.quest.id} />
                </td>
                <td className="num">{levelRange(r.quest.lvlMin, r.quest.lvlMax)}</td>
                <td className="num">{r.amount || ''}</td>
                <td className="muted">
                  {questKindLabel(i18n, r.kind)} {r.monster && <RecordLink record={r.monster} />}{' '}
                  {r.kind === 'kill_item' && r.prob !== null && r.prob < 1 && <span className="tag tag-accent">{formatChance(r.prob, locale)}</span>}
                </td>
              </tr>
            ))}
          </Table>
          <ShowingNote shown={d.questUses.rows.length} total={d.questUses.total} locale={locale} />
        </Source>
      )}
      {d.decomposesInto.length > 0 && (
        <Source title={t`Decompõe em`}>
          <div className="item-chip-list">
            {d.decomposesInto.map((m, i) => (
              <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
            ))}
          </div>
        </Source>
      )}
      {d.toolFor.length > 0 && (
        <Source title={t`Ferramenta de coleta de`}>
          <ul className="plain-list">
            {d.toolFor.map((r) => (
              <li key={`${r.list}:${r.id}`}>
                <RecordLink record={r} />
              </li>
            ))}
          </ul>
        </Source>
      )}
    </section>
  );
}

function Fee({ fee }: { fee: string }) {
  return <Trans>Taxa {fee}</Trans>;
}

function More({ count }: { count: number }) {
  return <Trans>e mais {count}</Trans>;
}

function Table({ head, numeric = [], children }: { head: string[]; numeric?: number[]; children: ReactNode }) {
  return (
    <div className="table-card">
      <table className="table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} className={numeric.includes(i) ? 'num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
