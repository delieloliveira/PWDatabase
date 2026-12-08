import { useId, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useLingui } from '@lingui/react/macro';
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
type DetailPath = '/{-$lang}/$version/itens/$id' | '/{-$lang}/$version/receitas/$id';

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
export function CardHead({ id, title, tags }: { id: string; title: string; tags: string[] }) {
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
export function Source({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="item-source" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
}
