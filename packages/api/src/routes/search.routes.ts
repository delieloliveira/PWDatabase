import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { recordPage } from '../repo/record.js';
import { search } from '../repo/search.js';
import { AddonsSchema, FieldsTableSchema, SetSchema } from './detail.schemas.js';
import { DsParams, read, repoFor, type ContentOptions } from './items.routes.js';
import { ErrorSchema, ItemRefSchema, NotFoundSchema, page, PagingQuery, QuestRefSchema, RecordRefSchema } from './schemas.js';

const int = z.number().int();
const RecordRowSchema = RecordRefSchema.extend({ listLabel: z.string() });

const SearchSchema = z.union([
  z.object({ redirect: z.object({ kind: z.enum(['item', 'quest']), id: int }) }),
  z.object({
    items: page(
      ItemRefSchema.extend({ list: int, listName: z.string(), listLabel: z.string(), grade: int.nullable(), reqLevel: int.nullable() })
    ),
    quests: z.object({ rows: z.array(QuestRefSchema.extend({ step: z.boolean() })), more: z.boolean() }),
    records: z.object({ rows: z.array(RecordRowSchema), more: z.boolean() }),
  }),
]);

const RecordPageSchema = z.union([
  z.object({ redirect: z.object({ kind: z.enum(['item', 'monster', 'npc', 'recipe', 'resource']), id: int }) }),
  z.object({
    record: RecordRowSchema,
    addonText: z.object({ type: int, text: z.string().nullable() }).nullable(),
    addons: AddonsSchema.nullable(),
    set: SetSchema.nullable(),
    relations: z.array(
      z.object({
        rel: z.enum(['drop', 'mine', 'recipe_out', 'recipe_in', 'sell', 'decompose']),
        rows: z.array(z.object({ id: int, item: ItemRefSchema.nullable(), amount: int, prob: z.number().nullable() })),
      })
    ),
    fields: FieldsTableSchema,
  }),
]);

const errors = { 404: NotFoundSchema, 400: ErrorSchema, 500: ErrorSchema };

export async function searchRoutes(fastify: FastifyInstance, opts: ContentOptions) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const repo = repoFor(opts);

  app.get(
    '/:ds/search',
    {
      schema: {
        tags: ['Busca'],
        summary: 'Busca por nome ou ID: itens (paginados), quests e outros registros; ID exato redireciona',
        params: DsParams,
        querystring: z.object({ q: z.string().max(200).catch('').default(''), ...PagingQuery }),
        response: { 200: SearchSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => search(r, req.query));
    }
  );

  app.get(
    '/:ds/records/:list/:id',
    {
      schema: {
        tags: ['Registros'],
        summary: 'Qualquer registro do elements.data; listas com página própria redirecionam',
        params: DsParams.extend({ list: z.coerce.number().int().nonnegative(), id: z.coerce.number().int().nonnegative() }),
        response: { 200: RecordPageSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => recordPage(r, req.params.list, req.params.id));
    }
  );
}
