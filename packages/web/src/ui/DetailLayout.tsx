import { useId, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { useVersion } from '../layout/useVersion';
import { formatInteger } from './format';

/** Peças comuns das páginas de detalhe no layout do redesign (item, receita). */

export type Crumb = { label: string; link: ReactNode | null };

/** "Itens › Arma › Acha": cada degrau com link leva à lista filtrada; o último é a página atual. */
export function Breadcrumb({ steps }: { steps: Crumb[] }) {
  const { t } = useLingui();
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
            ) : (
              (s.link ?? <span>{s.label}</span>)
            )}
          </span>
        );
      })}
    </nav>
  );
}

export type SectionLink = { hash: string; label: string; count?: number };
type DetailPath = '/{-$lang}/$version/itens/$id' | '/{-$lang}/$version/receitas/$id' | '/{-$lang}/$version/monstros/$id' | '/{-$lang}/$version/npcs/$id' | '/{-$lang}/$version/quests/$id';

/** Atalhos para as seções da página; "Dados brutos" (#dados) fica recolhido, e o atalho também abre. */
export function SectionNav({ to, id, links }: { to: DetailPath; id: number; links: SectionLink[] }) {
  const { t } = useLingui();
  const { params, locale } = useVersion();
  const p = { ...params, id: String(id) };
  const openRaw = () => {
    const raw = document.getElementById('dados');
    if (raw instanceof HTMLDetailsElement) raw.open = true;
  };
  return (
    <nav aria-label={t`Seções da página`} className="section-nav">
      {links.map((l) => (
        <Link key={l.hash} to={to} params={p} hash={l.hash} className="section-link" onClick={l.hash === 'dados' ? openRaw : undefined}>
          {l.label}
          {l.count !== undefined && <span className="tag tag-accent">{formatInteger(l.count, locale)}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Cabeçalho de seção com o título e uma tag por tipo de conteúdo. */
export function CardHead({ id, title, tags }: { id: string; title: ReactNode; tags: string[] }) {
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

/** Um bloco com subtítulo: região nomeada dentro da seção. */
export function Source({ title, children }: { title: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="item-source" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
}

/** Herói de uma página de detalhe: ícone (ou letra), nome, meta com tags e os fatos (dl). */
export function DetailHero({ icon, name, meta, facts, factsLabel, children }: {
  icon: ReactNode;
  name: ReactNode;
  meta: ReactNode;
  facts: [string, ReactNode][];
  factsLabel: string;
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className="card item-hero" aria-labelledby={titleId}>
      <div className="hero-id">
        <div className="hero-icon">{icon}</div>
        <div className="hero-title">
          <h1 id={titleId}>{name}</h1>
          <div className="hero-meta">{meta}</div>
        </div>
      </div>
      {children}
      {facts.length > 0 && (
        <dl className="hero-facts" aria-label={factsLabel}>
          {facts.map(([k, v]) => (
            <div key={k} className="sheet-field">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** Cartão recolhido (como "Todos os campos"): título com contagem, nota e o botão Mostrar/Ocultar. */
export function Collapsible({ id, title, count, note, children }: { id: string; title: ReactNode; count?: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="card panel-card raw-fields">
      <details id={id}>
        <summary className="raw-summary">
          <span className="raw-title">
            <h2 className="panel-title">
              {title} {count !== undefined && <span className="tag tag-neutral">{count}</span>}
            </h2>
            {note && <span className="muted">{note}</span>}
          </span>
          {/* o summary já diz se está aberto; o rótulo do botão é só visual */}
          <span className="raw-toggle" aria-hidden="true">
            <span className="when-closed">
              <Trans>Mostrar</Trans>
            </span>
            <span className="when-open">
              <Trans>Ocultar</Trans>
            </span>
          </span>
        </summary>
        {children}
      </details>
    </section>
  );
}
