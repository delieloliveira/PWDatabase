import { z } from 'zod';

// Formas de dados que a API devolve e o web consome (pelo OpenAPI). Só dados: nenhum texto de interface.

export const ItemRefSchema = z.object({ id: z.number().int(), name: z.string(), icon: z.number().int(), color: z.number().int() });
export type ItemRef = z.infer<typeof ItemRefSchema>;

export const RecordKindSchema = z.enum(['item', 'monster', 'npc', 'recipe', 'resource', 'record']);
export const RecordRefSchema = z.object({
  list: z.number().int(),
  listName: z.string(),
  id: z.number().int(),
  name: z.string().nullable(),
  kind: RecordKindSchema,
});
export type RecordRef = z.infer<typeof RecordRefSchema>;

export const QuestRefSchema = z.object({ id: z.number().int(), name: z.string(), lvlMin: z.number().int(), lvlMax: z.number().int() });
export type QuestRef = z.infer<typeof QuestRefSchema>;

export const AddonRefSchema = z.object({ id: z.number().int(), text: z.string().nullable() });
export type AddonRef = z.infer<typeof AddonRefSchema>;

export const WhereSchema = z.object({
  maps: z.array(
    z.object({
      path: z.string(),
      name: z.string(),
      points: z.number().int(),
      at: z.object({ x: z.number().int(), y: z.number().int(), h: z.number().int() }).nullable(),
    })
  ),
  more: z.number().int(),
});
export type Where = z.infer<typeof WhereSchema>;

export const page = <T extends z.ZodTypeAny>(row: T) =>
  z.object({ rows: z.array(row), total: z.number().int(), page: z.number().int(), perPage: z.number().int() });

export const NotFoundSchema = z.object({ code: z.literal('NOT_FOUND'), entity: z.string(), id: z.string() });
export const ErrorSchema = z.object({ code: z.string() });

/** Parâmetros comuns das listas paginadas e ordenáveis. */
export const PagingQuery = {
  page: z.coerce.number().int().min(1).max(100_000).catch(1).default(1),
  sort: z.string().max(32).optional(),
  dir: z.enum(['asc', 'desc']).catch('asc').default('asc'),
};
