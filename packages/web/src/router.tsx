import { Outlet, createRootRouteWithContext, createRoute, notFound, redirect } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { datasetsQuery } from './api/client';
import { defaultVersion, resolveDataset } from './datasets/resolveDataset';
import { activateLocale, localeFromParam } from './i18n/locales';
import { Shell } from './layout/Shell';
import { HomeScreen } from './screens/HomeScreen';
import { ErrorScreen, NoDatasetsScreen } from './screens/ErrorScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { PlaceholderScreen } from './screens/PlaceholderScreen';

export interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: NotFoundScreen,
  errorComponent: ErrorScreen,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: async ({ context }) => {
    const datasets = await context.queryClient.ensureQueryData(datasetsQuery);
    // Sem nenhum Data set não há para onde ir: a tela avisa (redirecionar para '' voltaria para cá).
    if (datasets.length === 0) return;
    throw redirect({ to: '/{-$lang}/$version', params: { version: defaultVersion(datasets) } });
  },
  component: NoDatasetsScreen,
});

/** Layout de uma Versão: valida o idioma do prefixo e a Versão, e escolhe o Data set. */
export const versionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '{-$lang}/$version',
  beforeLoad: async ({ context, params, location }) => {
    const locale = localeFromParam(params.lang);
    if (locale === null) {
      // Idioma indisponível: o mesmo caminho sem o prefixo (pt-BR).
      const rest = location.pathname.replace(/^\/[^/]+/, '') || '/';
      throw redirect({ href: rest + location.searchStr, replace: true });
    }
    await activateLocale(locale);
    const datasets = await context.queryClient.ensureQueryData(datasetsQuery);
    const resolved = resolveDataset(datasets, params.version, locale);
    if (!resolved) throw notFound({ routeId: rootRoute.id });
    return { locale, dataset: resolved.dataset, contentFallback: resolved.contentFallback };
  },
  component: Shell,
});

const homeRoute = createRoute({ getParentRoute: () => versionRoute, path: '/', component: HomeScreen });

const SECTIONS = ['itens', 'monstros', 'npcs', 'recursos', 'receitas', 'quests', 'mapas'] as const;
const sectionRoutes = SECTIONS.filter((path) => path !== 'itens').map((path) =>
  createRoute({ getParentRoute: () => versionRoute, path, component: PlaceholderScreen })
);

// Grupo escolhido na home (?g=weapons); os outros filtros chegam na fase 3.
const ItemsSearchSchema = z.object({ g: z.string().optional().catch(undefined) });
const itemsRoute = createRoute({
  getParentRoute: () => versionRoute,
  path: 'itens',
  validateSearch: (search) => ItemsSearchSchema.parse(search),
  component: PlaceholderScreen,
});

const SearchSchema = z.object({ q: z.string().catch('') });
const searchRoute = createRoute({
  getParentRoute: () => versionRoute,
  path: 'busca',
  validateSearch: (search) => SearchSchema.parse(search),
  component: PlaceholderScreen,
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  versionRoute.addChildren([homeRoute, itemsRoute, ...sectionRoutes, searchRoute]),
]);
