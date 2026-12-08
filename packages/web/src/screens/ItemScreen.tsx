import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { ApiError, itemQuery, type ItemDetail } from '../api/client';
import { formatChance, levelRange } from '../game/format';
import { itemNameColor } from '../game/itemColors';
import { listLabel } from '../i18n/domain';
import { questKindLabel } from '../i18n/vocab';
import { useVersion } from '../layout/useVersion';
import { ClassChips } from '../ui/ClassChips';
import { FieldsTable } from '../ui/FieldsTable';
import { formatInteger } from '../ui/format';
import { GameText } from '../ui/GameText';
import { ItemIcon } from '../ui/ItemIcon';
import { AddonsView, RefineView, SetView, StatsView, Tabs } from '../ui/ItemParts';
import { ItemLink } from '../ui/ItemLink';
import { Panel, ShowingNote } from '../ui/Panel';
import { QuestLink } from '../ui/QuestLink';
import { RecordLink } from '../ui/RecordLink';
import { WhereText } from '../ui/WhereText';
import { parseDetailId } from '../ui/detailId';

/** Detalhe do Item (site/pages/item.php): cabeçalho tipo tooltip, abas e painéis. */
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
  return <ItemView d={q.data} />;
}

function ItemView({ d }: { d: ItemDetail }) {
  const { t, i18n } = useLingui();
  const { ds, locale } = useVersion();
  const n = (v: number) => formatInteger(v, locale);
  const it = d.item;
  const path = [listLabel(i18n, it.list.name, it.list.label), it.majorName, it.subName].filter(Boolean).join(' › ');
  const tabs: { key: string; label: string; content: ReactNode }[] = [];
  if (d.stats) tabs.push({ key: 'stats', label: t`Stats`, content: <StatsView stats={d.stats} locale={locale} /> });
  if (d.addons) tabs.push({ key: 'addons', label: t`Addons`, content: <AddonsView addons={d.addons} locale={locale} /> });
  if (d.refine) tabs.push({ key: 'refine', label: t`Refino`, content: <RefineView refine={d.refine} addonList={d.fields.addonList} /> });
  if (d.sets.length) tabs.push({ key: 'set', label: t`Conjunto`, content: d.sets.map((s) => <SetView key={s.set.id} set={s} current={it.id} />) });

  return (
    <>
      <div className="item-head">
        <div className="card item-tooltip">
          <div className="item-title">
            <ItemIcon dataset={ds} icon={it.icon} alt="" />
            <div>
              <h1 className="item-name-tip" style={{ color: itemNameColor(it.color) }}>
                {it.name}
              </h1>
              <div className="muted">{path}</div>
            </div>
          </div>
          <div role="group" aria-label={t`Ficha do item`}>
        <dl className="sheet-grid">
            {it.reqLevel ? <Field label={t`Nível exigido`}>{it.reqLevel}</Field> : null}
            {d.classes && (
              <Field label={t`Usado por`}>
                <ClassChips classes={d.classes} />
              </Field>
            )}
            {it.grade ? <Field label={t`Grade`}>{it.grade}</Field> : null}
            {it.price !== null && (
              <Field label={t`Preço`}>
                {n(it.price)} / {n(it.shopPrice ?? 0)}
              </Field>
            )}
            {it.pile > 1 && <Field label={t`Pilha`}>{n(it.pile)}</Field>}
            {d.sets.length > 0 && <Field label={t`Conjunto`}>{d.sets.map((s) => s.set.name).join(', ')}</Field>}
            {d.startsQuests.total > 0 && (
              <Field label={t`Inicia quest`}>
                {d.startsQuests.rows.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 && ', '}
                    <QuestLink quest={r.quest} id={r.id} /> <span className="muted">#{r.id}</span>
                    {d.startsQuests.total > 1 && r.prob !== null && r.prob > 0 && r.prob < 1 && (
                      <span className="tag tag-accent">{formatChance(r.prob, locale)}</span>
                    )}
                  </span>
                ))}
                {d.startsQuests.total > d.startsQuests.rows.length && ' …'}
              </Field>
            )}
            <Field label={t`ID`}>{it.id}</Field>
          </dl>
        </div>
          {it.descr && <GameText text={it.descr} label={t`Descrição`} />}
        </div>
        <Tabs label={t`Detalhes do item`} tabs={tabs} />
      </div>

      {d.questRewards.total > 0 && (
        <Panel title={t`Recompensa de quest`} count={n(d.questRewards.total)}>
          <Table head={[t`Quest`, t`Nível`, t`Quantidade`, t`Chance`]} numeric={[1, 2, 3]}>
            {d.questRewards.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <QuestLink quest={r.quest} id={r.quest.id} /> {r.kind !== 'award' && <span className="muted">{questKindLabel(i18n, r.kind)}</span>}
                </td>
                <td className="num">{levelRange(r.quest.lvlMin, r.quest.lvlMax)}</td>
                <td className="num">{r.amount || ''}</td>
                <td className="num">{r.prob !== null ? formatChance(r.prob, locale) : ''}</td>
              </tr>
            ))}
          </Table>
          <ShowingNote shown={d.questRewards.rows.length} total={d.questRewards.total} locale={locale} />
        </Panel>
      )}

      {d.questUses.total > 0 && (
        <Panel title={t`Usado em quests`} count={n(d.questUses.total)}>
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
        </Panel>
      )}

      {d.droppedBy.total > 0 && (
        <Panel title={t`Dropado por`} count={n(d.droppedBy.total)}>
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
        </Panel>
      )}

      {d.harvestedFrom.rows.length > 0 && (
        <Panel title={t`Coletado de`} count={n(d.harvestedFrom.rows.length)}>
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
        </Panel>
      )}

      {d.craftedWith.length > 0 && (
        <Panel title={t`Criado com`} count={plural(d.craftedWith.length, { one: '# receita', other: '# receitas' })}>
          {d.craftedWith.map((c) => (
            <div key={c.recipe.id} className="recipe-block">
              <h3>
                <RecordLink record={c.recipe} /> {c.prob !== null && <span className="tag tag-accent">{formatChance(c.prob, locale)}</span>}
              </h3>
              <div className="item-chip-list">
                {c.materials.map((m, i) => (
                  <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
                ))}
                {c.fee !== null && (
                  <span className="muted">
                    <Fee fee={n(c.fee)} />
                  </span>
                )}
              </div>
              {c.npcs.total > 0 && (
                <p className="npc-list">
                  <Trans>em</Trans>{' '}
                  {c.npcs.rows.map((r) => (
                    <span key={r.npc.id} className="npc-where">
                      <RecordLink record={r.npc} /> <WhereText where={r.where} />
                    </span>
                  ))}
                  {c.npcs.total > c.npcs.rows.length && (
                    <span className="muted">
                      {' '}
                      <More count={c.npcs.total - c.npcs.rows.length} />
                    </span>
                  )}
                </p>
              )}
            </div>
          ))}
        </Panel>
      )}

      {d.usedIn.total > 0 && (
        <Panel title={t`Usado em receitas`} count={n(d.usedIn.total)}>
          <Table head={[t`Receita`, t`Faz`, t`Necessário`]} numeric={[2]}>
            {d.usedIn.rows.map((r) => (
              <tr key={r.recipe.id}>
                <td>
                  <RecordLink record={r.recipe} />
                </td>
                <td>
                  {r.makes.map((m) => (
                    <ItemLink key={m.id} item={m.item} id={m.id} />
                  ))}
                </td>
                <td className="num">{r.needed || ''}</td>
              </tr>
            ))}
          </Table>
          <ShowingNote shown={d.usedIn.rows.length} total={d.usedIn.total} locale={locale} />
        </Panel>
      )}

      {d.soldBy.length > 0 && (
        <Panel title={t`Vendido por`} count={n(d.soldBy.length)}>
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
        </Panel>
      )}

      {(d.decomposesInto.length > 0 || d.obtainedByDecomposing.total > 0) && (
        <Panel title={t`Decomposição`}>
          {d.decomposesInto.length > 0 && (
            <>
              <h3>
                <Trans>Decompõe em</Trans>
              </h3>
              <div className="item-chip-list">
                {d.decomposesInto.map((m, i) => (
                  <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
                ))}
              </div>
            </>
          )}
          {d.obtainedByDecomposing.total > 0 && (
            <>
              <h3>
                <Trans>Obtido ao decompor</Trans> <span className="tag tag-neutral">{n(d.obtainedByDecomposing.total)}</span>
              </h3>
              <div className="item-chip-list">
                {d.obtainedByDecomposing.rows.map((m, i) => (
                  <ItemLink key={i} item={m.item} id={m.id} amount={m.amount} />
                ))}
              </div>
            </>
          )}
        </Panel>
      )}

      {d.toolFor.length > 0 && (
        <Panel title={t`Ferramenta de coleta de`}>
          <ul className="plain-list">
            {d.toolFor.map((r) => (
              <li key={`${r.list}:${r.id}`}>
                <RecordLink record={r} />
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <FieldsTable fields={d.fields} />
    </>
  );
}

function Fee({ fee }: { fee: string }) {
  return <Trans>Taxa {fee}</Trans>;
}

function More({ count }: { count: number }) {
  return <Trans>e mais {count}</Trans>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="sheet-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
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

