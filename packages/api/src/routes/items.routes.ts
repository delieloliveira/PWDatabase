import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { itemPage, itemTree } from '../repo/items.js';
import { itemDetail } from '../repo/item.js';
import { ItemDetailSchema } from './detail.schemas.js';
import type { DatasetRepo } from '../repo/repo.js';
import type { DatasetInfo } from '../datasets/registry.js';
import { DatabaseError, NotFoundError } from './datasets.routes.js';
import { ErrorSchema, NotFoundSchema, page, PagingQuery } from './schemas.js';

export type ContentOptions = { datasets: DatasetInfo[]; repo: (key: string) => DatasetRepo };

/** Inteiro opcional da query: valor que não é inteiro conta como ausente. */
export const optionalInt = z.coerce.number().int().optional().catch(undefined);

export const DsParams = z.object({ ds: z.string() });

/** O repositório do Data set da rota; desconhecido vira 404 dataset. */
export function repoFor(opts: ContentOptions) {
  const keys = new Set(opts.datasets.map((d) => d.key));
  return (ds: string) => {
    if (!keys.has(ds)) throw new NotFoundError('dataset', ds);
    return opts.repo(ds);
  };
}

/** Erro vindo do mysql2 (consulta ou conexão), e não do nosso código. */
function isDatabaseError(err: unknown): boolean {
  const e = err as { sqlState?: unknown; code?: unknown } | null;
  return !!e && (typeof e.sqlState === 'string' || (typeof e.code === 'string' && /^(ER_|ECONN|PROTOCOL_|ETIMEDOUT|EHOSTUNREACH|ENOTFOUND)/.test(e.code)));
}

/** Falhas do banco viram DATABASE_ERROR; NotFoundError e erros do nosso código (INTERNAL_ERROR) passam adiante. */
export async function read<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isDatabaseError(err)) throw new DatabaseError('database', { cause: err });
    throw err;
  }
}

export const ItemListRowSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  icon: z.number().int(),
  color: z.number().int(),
  list: z.number().int(),
  listName: z.string(),
  listLabel: z.string(),
  sub: z.number().int().nullable(),
  subName: z.string().nullable(),
  grade: z.number().int().nullable(),
  reqLevel: z.number().int().nullable(),
});

const TreeSchema = z.object({
  group: z.object({ key: z.string(), label: z.string() }),
  lists: z.array(
    z.object({
      idx: z.number().int(),
      name: z.string(),
      label: z.string(),
      count: z.number().int(),
      majors: z.array(
        z.object({
          id: z.number().int(),
          name: z.string().nullable(),
          count: z.number().int(),
          subs: z.array(z.object({ id: z.number().int(), name: z.string().nullable(), count: z.number().int() })),
        })
      ),
    })
  ),
});

const errors = { 404: NotFoundSchema, 500: ErrorSchema };

export async function itemsRoutes(fastify: FastifyInstance, opts: ContentOptions) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const repo = repoFor(opts);

  app.get(
    '/:ds/items/tree',
    {
      schema: {
        tags: ['Itens'],
        summary: 'Árvore do Grupo: lista → tipo → subtipo, com contagens',
        params: DsParams,
        querystring: z.object({ g: z.string() }),
        response: { 200: TreeSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => itemTree(r, req.query.g));
    }
  );

  app.get(
    '/:ds/items',
    {
      schema: {
        tags: ['Itens'],
        summary: 'Itens de um Grupo, com filtros, ordenação e paginação (50 por página)',
        params: DsParams,
        querystring: z.object({ g: z.string(), l: optionalInt, maj: optionalInt, sub: optionalInt, ...PagingQuery }),
        response: { 200: page(ItemListRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => itemPage(r, req.query));
    }
  );

  app.get(
    '/:ds/items/:id',
    {
      schema: {
        tags: ['Itens'],
        summary: 'Detalhe completo de um Item (stats, addons, drops, receitas, lojas, quests, campos)',
        params: DsParams.extend({ id: z.coerce.number().int().nonnegative() }),
        response: { 200: ItemDetailSchema, 400: ErrorSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => itemDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/classes',
    {
      schema: {
        tags: ['Data sets'],
        summary: 'Classes do Data set (bit da máscara de classes), com o nome do cfg',
        params: DsParams,
        response: { 200: z.array(z.object({ id: z.number().int(), dbName: z.string() })), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => r.classIds());
    }
  );
}
