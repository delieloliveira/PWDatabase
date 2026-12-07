import createClient from 'openapi-fetch';
import type { paths } from './schema';

/** Cliente tipado da API (gerado do OpenAPI com `pnpm gen:api`); `/api` vai para a API pelo proxy. */
export const api = createClient<paths>({ baseUrl: '/api' });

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
