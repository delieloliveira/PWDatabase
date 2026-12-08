import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import type { ItemDetail } from '../api/client';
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

/** Abas acessíveis (setas esquerda/direita, Home e End), como o rádio + CSS do PHP. */
export function Tabs({ label, tabs }: { label: string; tabs: { key: string; label: string; content: ReactNode }[] }) {
  const base = useId();
  const [active, setActive] = useState(0);
  if (tabs.length === 0) return null;
  const current = Math.min(active, tabs.length - 1);
  const move = (e: KeyboardEvent) => {
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const i = (next + tabs.length) % tabs.length;
    setActive(i);
    document.getElementById(`${base}-tab-${i}`)?.focus();
  };
  return (
    <section className="card panel-card item-tabs">
      <div role="tablist" aria-label={label} className="seg" onKeyDown={move}>
        {tabs.map((t, i) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`${base}-tab-${i}`}
            aria-selected={i === current}
            aria-controls={`${base}-panel`}
            tabIndex={i === current ? 0 : -1}
            className={`seg-opt${i === current ? ' is-active' : ''}`}
            onClick={() => setActive(i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${current}`} className="tab-panel">
        {tabs[current].content}
      </div>
    </section>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <table className="table compact">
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

/** Stats base, requisitos e soquetes (stats_html do PHP). */
export function StatsView({ stats, locale }: { stats: Stats; locale: Locale }) {
  const { i18n } = useLingui();
  const range = (lo: number, hi: number) => (lo === hi ? num(lo, locale) : `${num(lo, locale)}–${num(hi, locale)}`);
  const value = (s: Stats['stats'][number]): ReactNode => {
    switch (s.key) {
      case 'type':
        return s.mode ? statLabel(i18n, s.mode) : '';
      case 'attackRate':
        return (
          <>
            {num(s.value ?? 0, locale, 2, 2)}{' '}
            <span className="muted">
              <Trans>ataques/s</Trans>
            </span>
          </>
        );
      case 'weakRange':
      case 'attackRange':
        return num(s.value ?? 0, locale, 2);
      case 'physicalAttack':
      case 'magicAttack':
        if (s.bonus) return `+${range(s.low ?? 0, s.high ?? 0)}`;
        return `${num(s.low ?? 0, locale)}–${s.highMin !== undefined ? `${num(s.highMin, locale)}~${num(s.high ?? 0, locale)}` : num(s.high ?? 0, locale)}`;
      case 'durability':
        return range(s.low ?? 0, s.high ?? 0);
      default:
        return `+${range(s.low ?? 0, s.high ?? 0)}`;
    }
  };
  return (
    <>
      {stats.stats.length > 0 && <Rows rows={stats.stats.map((s) => [statLabel(i18n, s.key), value(s)])} />}
      {stats.requirements.length > 0 && (
        <>
          <h2 className="stats-heading">
            <Trans>Requisitos</Trans>
          </h2>
          <Rows rows={stats.requirements.map((r) => [requirementLabel(i18n, r.key), num(r.value, locale)])} />
        </>
      )}
      {stats.sockets.length > 0 && (
        <>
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
        </>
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
          <h3>
            {addonGroupLabel(i18n, g.kind)}{' '}
            {g.uniqueProb ? (
              <span className="tag tag-accent">
                <ChanceOf chance={formatChance(g.uniqueProb, locale)} />
              </span>
            ) : null}
          </h3>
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

/** Um Conjunto: peças (a atual destacada) e o bônus por quantidade de peças. */
export function SetView({ set, current }: { set: SetInfo; current?: number }) {
  return (
    <div className="set-view">
      <p>
        <RecordLink record={set.set} />
      </p>
      <h3>
        <Trans>Peças</Trans> <span className="tag tag-neutral">{set.pieces.length}</span>
      </h3>
      <div className="item-chip-list">
        {set.pieces.map((p) => (
          <span key={p.id} className={p.id === current ? 'is-current' : undefined}>
            <ItemLink item={p.item} id={p.id} />
          </span>
        ))}
      </div>
      {set.bonus.length > 0 && (
        <>
          <h3>
            <Trans>Bônus do conjunto</Trans>
          </h3>
          <Rows
            rows={set.bonus.map((b) => [
              `${b.pieces}`,
              b.addons.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && <br />}
                  {set.addonList === null ? (a.text ?? `#${a.id}`) : <RecordLink record={{ list: set.addonList, listName: 'EQUIPMENT_ADDON', id: a.id, name: a.text, kind: 'record' }} />}
                </span>
              )),
            ])}
          />
        </>
      )}
    </div>
  );
}
