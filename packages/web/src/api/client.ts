import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import createClient from 'openapi-fetch';
import type { paths } from './schema';

/** Cliente tipado da API (gerado do OpenAPI com `pnpm gen:api`); `/api` vai para a API pelo proxy. */
// O fetch é resolvido a cada chamada (e não guardado na criação), para quem o substitui depois (MSW nos testes).
export const api = createClient<paths>({
  baseUrl: `${window.location.origin}/api`,
  fetch: (request) => globalThis.fetch(request),
});

type Ok<P extends keyof paths> = paths[P]['get']['responses'][200]['content']['application/json'];

export type DatasetInfo = Ok<'/datasets'>[number];
export type DatasetMeta = Ok<'/{ds}/meta'>;
export type HomeCounts = Ok<'/{ds}/home'>;

/** Erro de API com o código que ela devolveu (`NOT_FOUND`, `DATABASE_ERROR`…), para a tela traduzir. */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** Devolve os dados ou lança ApiError com o código da API (ou `NETWORK_ERROR`). */
export async function unwrap<T>(request: Promise<{ data?: T; error?: unknown }>): Promise<T> {
  let result: { data?: T; error?: unknown };
  try {
    result = await request;
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }
  if (result.data !== undefined) return result.data;
  const code = (result.error as { code?: unknown } | undefined)?.code;
  throw new ApiError(typeof code === 'string' ? code : 'UNKNOWN_ERROR');
}

export const datasetsQuery = queryOptions({
  queryKey: ['datasets'],
  queryFn: () => unwrap(api.GET('/datasets')),
  staleTime: Infinity,
});

export const metaQuery = (ds: string) =>
  queryOptions({ queryKey: ['meta', ds], queryFn: () => unwrap(api.GET('/{ds}/meta', { params: { path: { ds } } })) });

export const homeQuery = (ds: string) =>
  queryOptions({ queryKey: ['home', ds], queryFn: () => unwrap(api.GET('/{ds}/home', { params: { path: { ds } } })) });

export type ItemTree = Ok<'/{ds}/items/tree'>;
export type ItemsPage = Ok<'/{ds}/items'>;
export type ItemDetail = Ok<'/{ds}/items/{id}'>;
export type SearchResult = Ok<'/{ds}/search'>;
export type RecordPage = Ok<'/{ds}/records/{list}/{id}'>;
export type ItemRef = { id: number; name: string; icon: number; color: number };
export type RecordRef = ItemDetail['toolFor'][number];
export type QuestRef = ItemDetail['questRewards']['rows'][number]['quest'];
export type Where = ItemDetail['droppedBy']['rows'][number]['where'];
export type FieldsTable = ItemDetail['fields'];

export type ItemsQuery = { g: string; l?: number; maj?: number; sub?: number; page?: number; sort?: string; dir?: 'asc' | 'desc' };

export const classesQuery = (ds: string) =>
  queryOptions({ queryKey: ['classes', ds], queryFn: () => unwrap(api.GET('/{ds}/classes', { params: { path: { ds } } })), staleTime: Infinity });

export const treeQuery = (ds: string, g: string) =>
  queryOptions({ queryKey: ['tree', ds, g], queryFn: () => unwrap(api.GET('/{ds}/items/tree', { params: { path: { ds }, query: { g } } })) });

export const itemsQuery = (ds: string, q: ItemsQuery) =>
  queryOptions({
    queryKey: ['items', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/items', { params: { path: { ds }, query: { page: 1, dir: 'asc', ...q } } })),
  });

export const itemQuery = (ds: string, id: number) =>
  queryOptions({ queryKey: ['item', ds, id], queryFn: () => unwrap(api.GET('/{ds}/items/{id}', { params: { path: { ds, id } } })) });

export const searchQuery = (ds: string, q: { q: string; page?: number; sort?: string; dir?: 'asc' | 'desc' }) =>
  queryOptions({
    queryKey: ['search', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/search', { params: { path: { ds }, query: { page: 1, dir: 'asc', ...q } } })),
  });

export const recordQuery = (ds: string, list: number, id: number) =>
  queryOptions({
    queryKey: ['record', ds, list, id],
    queryFn: () => unwrap(api.GET('/{ds}/records/{list}/{id}', { params: { path: { ds, list, id } } })),
  });

export type MonsterPage = Ok<'/{ds}/monsters'>;
export type NpcPage = Ok<'/{ds}/npcs'>;
export type ResourcePage = Ok<'/{ds}/resources'>;
export type RecipePage = Ok<'/{ds}/recipes'>;

type Paging = { page?: number; sort?: string; dir?: 'asc' | 'desc' };
const paging = (q: Paging) => ({ page: q.page ?? 1, dir: q.dir ?? 'asc', ...(q.sort ? { sort: q.sort } : {}) });
const detail = <T>(key: string, ds: string, id: number, fn: () => Promise<T>) => queryOptions({ queryKey: [key, ds, id], queryFn: fn });

export const monstersQuery = (ds: string, q: Paging & { q?: string; lv?: string; t?: string; all?: boolean }) =>
  queryOptions({
    queryKey: ['monsters', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/monsters', { params: { path: { ds }, query: { ...paging(q), q: q.q, lv: q.lv, t: q.t, all: q.all } } })),
  });
export const monsterQuery = (ds: string, id: number) =>
  detail('monster', ds, id, () => fetchMonsterDetail(ds, id));
export const monsterTypesQuery = (ds: string) =>
  queryOptions({ queryKey: ['monster-types', ds], queryFn: () => unwrap(api.GET('/{ds}/filters/monster-types', { params: { path: { ds } } })), staleTime: Infinity });

export const npcsQuery = (ds: string, q: Paging & { q?: string; m?: string; all?: boolean }) =>
  queryOptions({
    queryKey: ['npcs', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/npcs', { params: { path: { ds }, query: { ...paging(q), q: q.q, m: q.m, all: q.all } } })),
  });
export const npcQuery = (ds: string, id: number) => detail('npc', ds, id, () => fetchNpcDetail(ds, id));
export const mapsQuery = (ds: string) =>
  queryOptions({ queryKey: ['maps', ds], queryFn: () => unwrap(api.GET('/{ds}/filters/maps', { params: { path: { ds } } })), staleTime: Infinity });

export const resourcesQuery = (ds: string, q: Paging & { q?: string; t?: string; all?: boolean }) =>
  queryOptions({
    queryKey: ['resources', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/resources', { params: { path: { ds }, query: { ...paging(q), q: q.q, t: q.t, all: q.all } } })),
  });
export const resourceQuery = (ds: string, id: number) =>
  detail('resource', ds, id, () => fetchResourceDetail(ds, id));
export const resourceTypesQuery = (ds: string) =>
  queryOptions({ queryKey: ['resource-types', ds], queryFn: () => unwrap(api.GET('/{ds}/filters/resource-types', { params: { path: { ds } } })), staleTime: Infinity });

export const recipesQuery = (ds: string, q: Paging & { q?: string; maj?: string; sub?: string; all?: boolean }) =>
  queryOptions({
    queryKey: ['recipes', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/recipes', { params: { path: { ds }, query: { ...paging(q), q: q.q, maj: q.maj, sub: q.sub, all: q.all } } })),
  });
export const recipeQuery = (ds: string, id: number) =>
  detail('recipe', ds, id, () => fetchRecipeDetail(ds, id));
export const recipeTypesQuery = (ds: string, maj?: string) =>
  queryOptions({
    queryKey: ['recipe-types', ds, maj ?? ''],
    queryFn: () => unwrap(api.GET('/{ds}/filters/recipe-types', { params: { path: { ds }, query: { maj } } })),
    staleTime: Infinity,
  });

const fetchMonsterDetail = (ds: string, id: number) => unwrap(api.GET('/{ds}/monsters/{id}', { params: { path: { ds, id } } }));
/** O detalhe como a tela recebe (inferido da chamada, não do schema). */
export type MonsterDetail = Awaited<ReturnType<typeof fetchMonsterDetail>>;

const fetchNpcDetail = (ds: string, id: number) => unwrap(api.GET('/{ds}/npcs/{id}', { params: { path: { ds, id } } }));
/** O detalhe como a tela recebe (inferido da chamada, não do schema). */
export type NpcDetail = Awaited<ReturnType<typeof fetchNpcDetail>>;

const fetchResourceDetail = (ds: string, id: number) => unwrap(api.GET('/{ds}/resources/{id}', { params: { path: { ds, id } } }));
/** O detalhe como a tela recebe (inferido da chamada, não do schema). */
export type ResourceDetail = Awaited<ReturnType<typeof fetchResourceDetail>>;

const fetchRecipeDetail = (ds: string, id: number) => unwrap(api.GET('/{ds}/recipes/{id}', { params: { path: { ds, id } } }));
/** O detalhe como a tela recebe (inferido da chamada, não do schema). */
export type RecipeDetail = Awaited<ReturnType<typeof fetchRecipeDetail>>;
export type Locations = MonsterDetail['locations'];

export const questsQuery = (ds: string, q: Paging & { q?: string; lv?: string; all?: boolean }) =>
  queryOptions({
    queryKey: ['quests', ds, q],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/{ds}/quests', { params: { path: { ds }, query: { ...paging(q), q: q.q, lv: q.lv, all: q.all } } })),
  });
const fetchQuestDetail = (ds: string, id: number) => unwrap(api.GET('/{ds}/quests/{id}', { params: { path: { ds, id } } }));
export type QuestDetail = Awaited<ReturnType<typeof fetchQuestDetail>>;
export const questQuery = (ds: string, id: number) => queryOptions({ queryKey: ['quest', ds, id], queryFn: () => fetchQuestDetail(ds, id) });

export const mapsListQuery = (ds: string) =>
  queryOptions({ queryKey: ['maps-list', ds], queryFn: () => unwrap(api.GET('/{ds}/maps', { params: { path: { ds } } })) });
const fetchMapDetail = (ds: string, path: string, tab?: string) =>
  unwrap(api.GET('/{ds}/maps/{path}', { params: { path: { ds, path }, query: { tab } } }));
export type MapDetail = Awaited<ReturnType<typeof fetchMapDetail>>;
export const mapQuery = (ds: string, path: string, tab?: string) =>
  queryOptions({ queryKey: ['map', ds, path, tab ?? 'mon'],
    // ao trocar de página, filtro ou aba, a tela anterior fica até a nova chegar
    placeholderData: keepPreviousData, queryFn: () => fetchMapDetail(ds, path, tab) });
