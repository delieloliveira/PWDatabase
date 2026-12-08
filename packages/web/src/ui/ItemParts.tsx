import type { ReactNode } from 'react';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import type { ItemDetail, ItemRef } from '../api/client';
import { useVersion } from '../layout/useVersion';
import { formatChance } from '../game/format';
import type { Locale } from '../i18n/locales';
import { addonGroupLabel, humanizeField, requirementLabel, statLabel } from '../i18n/vocab';
import { ItemLink } from './ItemLink';
import { RecordLink } from './RecordLink';

type Stats = NonNullable<ItemDetail['stats']>;
type Addons = NonNullable<ItemDetail['addons']>;
type SetInfo = ItemDetail['sets'][number];

const num = (v: number, locale: Locale, max = 0, min = 0) =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max }).format(v);

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <table className="kv">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th scope="row" className="muted">
              {k}
            </th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Valor de uma stat como o tooltip do jogo (stats_html do PHP). */
function StatValue({ stat: s, locale }: { stat: Stats['stats'][number]; locale: Locale }) {
  const { i18n } = useLingui();
  const range = (lo: number, hi: number) => (lo === hi ? num(lo, locale) : `${num(lo, locale)}–${num(hi, locale)}`);
  switch (s.key) {
    case 'type':
      return <>{s.mode ? statLabel(i18n, s.mode) : ''}</>;
    case 'attackRate':
      return (
        <>
          {num(s.value ?? 0, locale, 2, 2)}{' '}
          <span className="muted unit">
            <Trans>ataques/s</Trans>
          </span>
        </>
      );
    case 'weakRange':
    case 'attackRange':
      return <>{num(s.value ?? 0, locale, 2)}</>;
    case 'physicalAttack':
    case 'magicAttack':
      if (s.bonus) return <>{`+${range(s.low ?? 0, s.high ?? 0)}`}</>;
      return <>{`${num(s.low ?? 0, locale)}–${s.highMin !== undefined ? `${num(s.highMin, locale)}~${num(s.high ?? 0, locale)}` : num(s.high ?? 0, locale)}`}</>;
    case 'durability':
      return <>{range(s.low ?? 0, s.high ?? 0)}</>;
    default:
      return <>{`+${range(s.low ?? 0, s.high ?? 0)}`}</>;
  }
}

/** Stats base ("Atributos"), requisitos e soquetes, cada um com subtítulo (stats_html do PHP). */
export function StatsSections({ stats, locale }: { stats: Stats; locale: Locale }) {
  const { i18n } = useLingui();
  return (
    <>
      {stats.stats.length > 0 && (
        <div className="stats-block">
          <h3>
            <Trans>Atributos</Trans>
          </h3>
          <Rows rows={stats.stats.map((s) => [statLabel(i18n, s.key), <StatValue key={s.key} stat={s} locale={locale} />])} />
        </div>
      )}
      {stats.requirements.length > 0 && (
        <div className="stats-block">
          <h3>
            <Trans>Requisitos</Trans>
          </h3>
          <Rows rows={stats.requirements.map((r) => [requirementLabel(i18n, r.key), num(r.value, locale)])} />
        </div>
      )}
      {stats.sockets.length > 0 && (
        <div className="stats-block">
          <h3>
            <Trans>Soquetes</Trans>
          </h3>
          <Rows
            rows={stats.sockets.map((s) => [
              addonGroupLabel(i18n, s.when === 'craft' ? 'craft' : 'drop'),
              s.options.map((o, i) => (
                <span key={o.sockets}>
                  {i > 0 && ', '}
                  <Plural value={o.sockets} _0="sem soquete" one="# soquete" other="# soquetes" />{' '}
                  <span className="tag tag-accent">{formatChance(o.prob, locale)}</span>
                </span>
              )),
            ])}
          />
        </div>
      )}
    </>
  );
}

/** Addons como o tooltip do jogo agrupa (addons_html do PHP). */
export function AddonsView({ addons, locale }: { addons: Addons; locale: Locale }) {
  const { i18n } = useLingui();
  const link = (id: number, text: string | null) =>
    addons.addonList === null ? (
      <span>{text ?? `#${id}`}</span>
    ) : (
      <RecordLink record={{ list: addons.addonList, listName: 'EQUIPMENT_ADDON', id, name: text, kind: 'record' }} />
    );
  return (
    <>
      {addons.counts.length > 0 && (
        <p className="muted">
          <Trans>Quantidade de addons:</Trans>{' '}
          {addons.counts.map((c, i) => (
            <span key={c.n}>
              {i > 0 && ', '}
              {c.n} <span className="tag tag-accent">{formatChance(c.prob, locale)}</span>
            </span>
          ))}
        </p>
      )}
      {addons.groups.map((g) => (
        <div key={g.kind}>
          <h4>
            {addonGroupLabel(i18n, g.kind)}{' '}
            {g.uniqueProb ? (
              <span className="tag tag-accent">
                <ChanceOf chance={formatChance(g.uniqueProb, locale)} />
              </span>
            ) : null}
          </h4>
          <Rows rows={g.entries.map((e, i) => [String(i + 1), <>{link(e.id, e.text)} {e.prob !== null && <span className="tag tag-accent">{formatChance(e.prob, locale)}</span>}</>])} />
        </div>
      ))}
      {addons.singles.length > 0 && (
        <Rows rows={addons.singles.map((s) => [s.slot ? addonGroupLabel(i18n, s.slot) : humanizeField(s.field), link(s.id, s.text)])} />
      )}
    </>
  );
}

function ChanceOf({ chance }: { chance: string }) {
  return <Trans>{chance} de chance</Trans>;
}

/** Bônus por nível de refino. */
export function RefineView({ refine, addonList }: { refine: NonNullable<ItemDetail['refine']>; addonList: number | null }) {
  return (
    <>
      <p className="muted">
        <Trans>Bônus em cada nível de refino</Trans>
        {addonList !== null && (
          <>
            {' ('}
            <RecordLink record={{ list: addonList, listName: 'EQUIPMENT_ADDON', id: refine.addon.id, name: refine.addon.text, kind: 'record' }} />
            {')'}
          </>
        )}
      </p>
      <Rows rows={refine.levels.map((text, i) => [`+${i + 1}`, text])} />
    </>
  );
}

type MatEntry = { id: number; item: ItemRef | null; amount?: number; extra?: ReactNode };

/** Lista de itens em cartões (ícone, nome e quantidade), como os materiais de uma receita. */
export function MatList({ label, items, current }: { label: string; items: MatEntry[]; current?: number }) {
  const { locale } = useVersion();
  return (
    <ul className="materials" aria-label={label}>
      {items.map((m, i) => (
        <li key={i} aria-current={m.id === current ? 'true' : undefined} className={m.id === current ? 'is-current' : undefined}>
          <ItemLink item={m.item} id={m.id} />
          {m.amount ? <span className="mat-qty">×{num(m.amount, locale)}</span> : null}
          {m.extra}
        </li>
      ))}
    </ul>
  );
}

/** Um Conjunto: peças (a atual destacada) e o bônus por quantidade de peças. */
export function SetView({ set, current }: { set: SetInfo; current?: number }) {
  const { t } = useLingui();
  return (
    <div className="set-view">
      <p>
        <RecordLink record={set.set} />
      </p>
      <h4>
        <Trans>Peças</Trans> <span className="tag tag-neutral">{set.pieces.length}</span>
      </h4>
      <MatList label={t`Peças`} items={set.pieces} current={current} />
      {set.bonus.length > 0 && (
        <>
          <h4>
            <Trans>Bônus do conjunto</Trans>
          </h4>
          <ul className="set-bonus" aria-label={t`Bônus do conjunto`}>
            {set.bonus.map((b) => (
              <li key={b.pieces}>
                <span className="tag tag-neutral">{plural(b.pieces, { one: '# peça', other: '# peças' })}</span>
                <span className="set-bonus-addons">
                  {b.addons.map((a) => (
                    <span key={a.id}>
                      {set.addonList === null ? (a.text ?? `#${a.id}`) : <RecordLink record={{ list: set.addonList, listName: 'EQUIPMENT_ADDON', id: a.id, name: a.text, kind: 'record' }} />}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
