import { queryOptions } from '@tanstack/react-query';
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
    queryFn: () => unwrap(api.GET('/{ds}/items', { params: { path: { ds }, query: { page: 1, dir: 'asc', ...q } } })),
  });

export const itemQuery = (ds: string, id: number) =>
  queryOptions({ queryKey: ['item', ds, id], queryFn: () => unwrap(api.GET('/{ds}/items/{id}', { params: { path: { ds, id } } })) });

export const searchQuery = (ds: string, q: { q: string; page?: number; sort?: string; dir?: 'asc' | 'desc' }) =>
  queryOptions({
    queryKey: ['search', ds, q],
    queryFn: () => unwrap(api.GET('/{ds}/search', { params: { path: { ds }, query: { page: 1, dir: 'asc', ...q } } })),
  });

export const recordQuery = (ds: string, list: number, id: number) =>
  queryOptions({
    queryKey: ['record', ds, list, id],
    queryFn: () => unwrap(api.GET('/{ds}/records/{list}/{id}', { params: { path: { ds, list, id } } })),
  });
