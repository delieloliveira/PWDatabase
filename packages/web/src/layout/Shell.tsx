import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useParams, useRouteContext } from '@tanstack/react-router';
import { useLingui } from '@lingui/react/macro';
import { Trans } from '@lingui/react/macro';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { datasetsQuery } from '../api/client';
import { BrandMark } from './BrandMark';
import { Footer } from './Footer';

type SectionPath = 'itens' | 'monstros' | 'npcs' | 'recursos' | 'receitas' | 'quests' | 'mapas';

const SECTIONS: { path: SectionPath; label: MessageDescriptor }[] = [
  { path: 'itens', label: msg`Itens` },
  { path: 'monstros', label: msg`Monstros` },
  { path: 'npcs', label: msg`NPCs` },
  { path: 'recursos', label: msg`Recursos` },
  { path: 'receitas', label: msg`Receitas` },
  { path: 'quests', label: msg`Quests` },
  { path: 'mapas', label: msg`Mapas` },
];

/** Layout de uma Versão: sidebar com seções e seletor de Versão, busca no topo, conteúdo e rodapé. */
export function Shell() {
  const { t, i18n } = useLingui();
  const { dataset, locale, contentFallback } = useRouteContext({ from: '/{-$lang}/$version' });
  const { lang, version } = useParams({ from: '/{-$lang}/$version' });
  const datasets = useQuery(datasetsQuery);
  const navigate = useNavigate();

  // Uma opção por Versão; o idioma do conteúdo acompanha o da interface.
  const versions = [...new Map((datasets.data ?? []).map((d) => [d.version, d.title])).entries()];
  const searchLabel = t`Buscar itens, monstros, NPCs, quests ou ID`;

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/{-$lang}/$version" params={{ lang, version }} className="brand-link">
          <BrandMark />
        </Link>
        <nav aria-label={t`Seções`} className="sidebar-nav">
          {SECTIONS.map((section) => (
            <Link
              key={section.path}
              to={`/{-$lang}/$version/${section.path}`}
              params={{ lang, version }}
              className="nav-item"
              activeProps={{ className: 'nav-item is-active', 'aria-current': 'page' }}
            >
              {i18n._(section.label)}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="field">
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
      </aside>
      <div className="content">
        <form
          role="search"
          aria-label={t`Buscar no site`}
          className="search-form site-search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
            void navigate({ to: '/{-$lang}/$version/busca', params: { lang, version }, search: { q } });
          }}
        >
          <input type="search" name="q" className="input" placeholder={searchLabel} aria-label={searchLabel} />
        </form>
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
