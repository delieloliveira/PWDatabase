import { Outlet, createRootRouteWithContext, createRoute, notFound, redirect } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { datasetsQuery } from './api/client';
import { defaultVersion, resolveDataset } from './datasets/resolveDataset';
import { activateLocale, localeFromParam } from './i18n/locales';
import { Shell } from './layout/Shell';
import { HomeScreen } from './screens/HomeScreen';
import { ItemsScreen } from './screens/ItemsScreen';
import { ItemScreen } from './screens/ItemScreen';
import { RecordScreen } from './screens/RecordScreen';
import { SearchScreen } from './screens/SearchScreen';
import { MonstersScreen, NpcsScreen, RecipesScreen, ResourcesScreen } from './screens/EntityLists';
import { MonsterScreen, NpcScreen, RecipeScreen, ResourceScreen } from './screens/EntityDetails';
import { MapScreen, MapsScreen, QuestScreen, QuestsScreen } from './screens/QuestsMaps';
import { ErrorScreen, NoDatasetsScreen } from './screens/ErrorScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';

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


// Páginas de detalhe que chegam nas fases 4 e 5: por enquanto "Em construção".
const detailRoutes = [
  createRoute({ getParentRoute: () => versionRoute, path: 'monstros/$id', component: MonsterScreen }),
  createRoute({ getParentRoute: () => versionRoute, path: 'npcs/$id', component: NpcScreen }),
  createRoute({ getParentRoute: () => versionRoute, path: 'recursos/$id', component: ResourceScreen }),
  createRoute({ getParentRoute: () => versionRoute, path: 'receitas/$id', component: RecipeScreen }),
  createRoute({ getParentRoute: () => versionRoute, path: 'quests/$id', component: QuestScreen }),
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'mapas/$path',
    validateSearch: (search) => z.object({ aba: z.enum(['mon', 'npc', 'res']).optional().catch(undefined) }).parse(search),
    component: MapScreen,
  }),
  createRoute({ getParentRoute: () => versionRoute, path: 'mapas', component: MapsScreen }),
] as const;

const optionalInt = z.coerce.number().int().optional().catch(undefined);
/** Paginação e ordenação de qualquer lista: tudo na URL; página 1 e ordem padrão ficam fora dela. */
const Paging = {
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  sort: z.string().max(32).optional().catch(undefined),
  dir: z.enum(['asc', 'desc']).optional().catch(undefined),
};

const ItemsSearchSchema = z.object({ g: z.string().optional().catch(undefined), l: optionalInt, maj: optionalInt, sub: optionalInt, ...Paging });
const itemsRoute = createRoute({
  getParentRoute: () => versionRoute,
  path: 'itens',
  validateSearch: (search) => ItemsSearchSchema.parse(search),
  component: ItemsScreen,
});
const text = z.union([z.string(), z.number()]).transform(String).optional().catch(undefined);
const flag = z.union([z.boolean(), z.literal('1'), z.literal(1)]).transform(Boolean).optional().catch(undefined);
const entityRoutes = [
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'monstros',
    validateSearch: (search) => z.object({ q: text, lv: text, t: text, all: flag, ...Paging }).parse(search),
    component: MonstersScreen,
  }),
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'npcs',
    validateSearch: (search) => z.object({ q: text, m: text, all: flag, ...Paging }).parse(search),
    component: NpcsScreen,
  }),
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'recursos',
    validateSearch: (search) => z.object({ q: text, t: text, all: flag, ...Paging }).parse(search),
    component: ResourcesScreen,
  }),
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'receitas',
    validateSearch: (search) => z.object({ q: text, maj: text, sub: text, all: flag, ...Paging }).parse(search),
    component: RecipesScreen,
  }),
  createRoute({
    getParentRoute: () => versionRoute,
    path: 'quests',
    validateSearch: (search) => z.object({ q: text, lv: text, all: flag, ...Paging }).parse(search),
    component: QuestsScreen,
  }),
] as const;
const itemRoute = createRoute({ getParentRoute: () => versionRoute, path: 'itens/$id', component: ItemScreen });
const recordRoute = createRoute({ getParentRoute: () => versionRoute, path: 'registros/$list/$id', component: RecordScreen });

// o roteador lê ?q=12 como número: vira texto de novo
const SearchSchema = z.object({ q: z.union([z.string(), z.number()]).transform(String).catch(''), ...Paging });
const searchRoute = createRoute({
  getParentRoute: () => versionRoute,
  path: 'busca',
  validateSearch: (search) => SearchSchema.parse(search),
  component: SearchScreen,
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  versionRoute.addChildren([homeRoute, itemsRoute, itemRoute, recordRoute, ...entityRoutes, ...detailRoutes, searchRoute]),
]);
