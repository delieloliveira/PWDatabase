import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useRouteContext } from '@tanstack/react-router';
import { Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { homeQuery, type HomeCounts } from '../api/client';
import { groupLabel } from '../i18n/domain';
import { formatInteger } from '../ui/format';

type SectionPath = 'monstros' | 'npcs' | 'recursos' | 'receitas' | 'mapas' | 'quests';

/** Página inicial: um cartão por Grupo e por seção, com as contagens (site/pages/home.php); a busca fica na navbar. */
export function HomeScreen() {
  const { t, i18n } = useLingui();
  const { dataset, locale } = useRouteContext({ from: '/{-$lang}/$version' });
  const { lang, version } = useParams({ from: '/{-$lang}/$version' });
  const home = useQuery(homeQuery(dataset.key));

  const title = dataset.title;
  useEffect(() => {
    document.title = t`${title} · PW Database`;
  }, [title, t]);

  if (home.isError) {
    return (
      <p className="notice-card" role="alert">
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
    );
  }
  const h: HomeCounts | undefined = home.data;
  const n = (value: number) => formatInteger(value, locale);

  const sections: { path: SectionPath; title: string; meta: string; show: boolean }[] = h
    ? [
        { path: 'monstros', title: t`Monstros`, meta: plural(h.monsters, { 0: `0 monstros`, one: `${n(h.monsters)} monstro`, other: `${n(h.monsters)} monstros` }), show: true },
        { path: 'npcs', title: t`NPCs`, meta: plural(h.npcs, { 0: `0 NPCs`, one: `${n(h.npcs)} NPC`, other: `${n(h.npcs)} NPCs` }), show: true },
        { path: 'recursos', title: t`Recursos`, meta: plural(h.resources, { 0: `0 recursos`, one: `${n(h.resources)} recurso`, other: `${n(h.resources)} recursos` }), show: true },
        { path: 'receitas', title: t`Receitas`, meta: plural(h.recipes, { 0: `0 receitas`, one: `${n(h.recipes)} receita`, other: `${n(h.recipes)} receitas` }), show: true },
        { path: 'mapas', title: t`Mapas`, meta: plural(h.maps, { 0: `0 mapas`, one: `${n(h.maps)} mapa`, other: `${n(h.maps)} mapas` }), show: true },
        { path: 'quests', title: t`Quests`, meta: plural(h.quests, { 0: `0 quests`, one: `${n(h.quests)} quest`, other: `${n(h.quests)} quests` }), show: h.quests > 0 },
      ]
    : [];

  return (
    <>
      {/* título e busca estão na navbar; o h1 continua para quem usa leitor de tela */}
      <h1 className="sr-only">{dataset.title}</h1>
      <section className="home-cards" aria-busy={home.isPending}>
        {h?.groups
          .filter((g) => g.count > 0)
          .map((g) => (
            <Link
              key={g.key}
              to="/{-$lang}/$version/itens"
              params={{ lang, version }}
              search={{ g: g.key }}
              className="card home-card"
            >
              <span className="card-title">{groupLabel(i18n, g.key, g.label)}</span>
              <span className="card-meta">
                {plural(g.count, { 0: `0 itens`, one: `${n(g.count)} item`, other: `${n(g.count)} itens` })}
              </span>
            </Link>
          ))}
        {sections
          .filter((s) => s.show)
          .map((s) => (
            <Link key={s.path} to={`/{-$lang}/$version/${s.path}`} params={{ lang, version }} className="card home-card">
              <span className="card-title">{s.title}</span>
              <span className="card-meta">{s.meta}</span>
            </Link>
          ))}
      </section>
    </>
  );
}
