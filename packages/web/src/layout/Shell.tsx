import { useEffect, useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useParams, useRouteContext } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { datasetsQuery } from '../api/client';
import { BrandMark } from './BrandMark';
import { Footer } from './Footer';

type SectionPath = 'itens' | 'monstros' | 'npcs' | 'recursos' | 'receitas' | 'quests' | 'mapas';

/** Ícones em traço das abas (24×24, desenhados no template "Nav 2 · Duas camadas"). */
const ICONS: Record<SectionPath, ReactNode> = {
  itens: <path d="M14 4l6 6-9 9H5v-6z" />,
  monstros: (
    <>
      <path d="M5 9a7 7 0 0 1 14 0v6l-3 4H8l-3-4z" />
      <path d="M9 11h.01M15 11h.01" />
    </>
  ),
  npcs: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  recursos: <path d="M12 3l7 9-7 9-7-9z" />,
  receitas: (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6" />
    </>
  ),
  quests: <path d="M5 21V4h11l-2 4 2 4H5" />,
  mapas: (
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
};

const SECTIONS: { path: SectionPath; label: MessageDescriptor }[] = [
  { path: 'itens', label: msg`Itens` },
  { path: 'monstros', label: msg`Monstros` },
  { path: 'npcs', label: msg`NPCs` },
  { path: 'recursos', label: msg`Recursos` },
  { path: 'receitas', label: msg`Receitas` },
  { path: 'quests', label: msg`Quests` },
  { path: 'mapas', label: msg`Mapas` },
];

/** "/" em qualquer lugar que não seja um campo de texto leva o foco para a busca do topo. */
function useSlashToSearch(input: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [input]);
}

/** Layout de uma Versão: cabeçalho em duas camadas (marca, busca e Versão; abas das seções), conteúdo e rodapé. */
export function Shell() {
  const { t, i18n } = useLingui();
  const { dataset, locale, contentFallback } = useRouteContext({ from: '/{-$lang}/$version' });
  const { lang, version } = useParams({ from: '/{-$lang}/$version' });
  const datasets = useQuery(datasetsQuery);
  const navigate = useNavigate();
  const search = useRef<HTMLInputElement>(null);
  useSlashToSearch(search);

  // Uma opção por Versão; o idioma do conteúdo acompanha o da interface.
  const versions = [...new Map((datasets.data ?? []).map((d) => [d.version, d.title])).entries()];
  const searchLabel = t`Buscar itens, monstros, NPCs, quests ou ID`;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-row">
            <Link to="/{-$lang}/$version" params={{ lang, version }} className="brand-link">
              <BrandMark />
            </Link>
            <form
              role="search"
              aria-label={t`Buscar no site`}
              className="topbar-search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
                void navigate({ to: '/{-$lang}/$version/busca', params: { lang, version }, search: { q } });
              }}
            >
              <input ref={search} type="search" name="q" className="input" placeholder={searchLabel} aria-label={searchLabel} />
              <kbd aria-hidden="true">/</kbd>
            </form>
            <div className="topbar-version">
              <label htmlFor="version-select">
                <Trans>Versão</Trans>
              </label>
              <select
                id="version-select"
                className="input"
                value={version}
                onChange={(e) => void navigate({ to: '/{-$lang}/$version', params: { lang, version: e.target.value } })}
              >
                {versions.map(([v, title]) => (
                  <option key={v} value={v}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <nav aria-label={t`Principal`} className="topbar-tabs">
            <ul>
              {SECTIONS.map((section) => (
                <li key={section.path}>
                  <Link
                    to={`/{-$lang}/$version/${section.path}`}
                    params={{ lang, version }}
                    className="tab"
                    activeProps={{ className: 'tab is-active', 'aria-current': 'page' }}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="tab-icon">
                      {ICONS[section.path]}
                    </svg>
                    {i18n._(section.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <div className="content">
        {contentFallback && (
          <p className="notice-card" role="status">
            <Trans>Conteúdo do jogo disponível só em português.</Trans>
          </p>
        )}
        <main>
          <Outlet />
        </main>
        <Footer dataset={dataset.key} locale={locale} />
      </div>
    </div>
  );
}
