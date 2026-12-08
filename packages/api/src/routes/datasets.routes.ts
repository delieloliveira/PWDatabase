import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { DatasetReader } from '../datasets/reader.js';
import type { DatasetInfo } from '../datasets/registry.js';

const DatasetSchema = z.object({
  key: z.string(),
  version: z.string(),
  lang: z.string(),
  title: z.string(),
  default: z.boolean(),
});

const MetaSchema = z.object({
  title: z.string(),
  elementsVersion: z.string().nullable(),
  elementsCfg: z.string().nullable(),
  tasksVersion: z.string().nullable(),
  importedAt: z.string().nullable(),
});

const HomeSchema = z.object({
  groups: z.array(z.object({ key: z.string(), label: z.string(), count: z.number().int() })),
  monsters: z.number().int(),
  npcs: z.number().int(),
  resources: z.number().int(),
  recipes: z.number().int(),
  maps: z.number().int(),
  quests: z.number().int(),
});

const NotFoundSchema = z.object({ code: z.literal('NOT_FOUND'), entity: z.string(), id: z.string() });
/** 500: falha do banco ou erro do nosso código. */
const ServerErrorSchema = z.object({ code: z.enum(['DATABASE_ERROR', 'INTERNAL_ERROR']) });
const DsParams = z.object({ ds: z.string() });

/** '2026-12-07 21:27:06Z' (como o importador grava) → '2026-12-07T21:27:06Z'. */
function toIso(value: string | undefined): string | null {
  if (!value) return null;
  return value.replace(' ', 'T');
}

export class DatabaseError extends Error {}

export class NotFoundError extends Error {
  constructor(
    readonly entity: string,
    readonly id: string
  ) {
    super(`${entity} ${id} não encontrado`);
  }
}

/**
 * Erro vindo do mysql2 (consulta ou conexão), e não do nosso código: tem sqlState, um código de erro do MySQL ou
 * de rede, é fatal, ou é uma das mensagens que o pool cria sem código ("Pool is closed.", "Queue limit reached.").
 */
export function isDatabaseError(err: unknown): boolean {
  const e = err as { sqlState?: unknown; code?: unknown; fatal?: unknown; message?: unknown } | null;
  if (!e || typeof e !== 'object') return false;
  if (typeof e.sqlState === 'string' || e.fatal === true) return true;
  if (typeof e.code === 'string' && /^(ER_|ECONN|PROTOCOL_|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|ENOTFOUND|EPIPE|EAI_AGAIN)/.test(e.code)) return true;
  return typeof e.message === 'string' && /^(Pool is closed|Queue limit reached)/.test(e.message);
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

export async function datasetRoutes(
  fastify: FastifyInstance,
  opts: { datasets: DatasetInfo[]; reader: (key: string) => DatasetReader }
) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const byKey = new Map(opts.datasets.map((d) => [d.key, d]));

  /** O Data set da rota; desconhecido vira 404 NOT_FOUND pelo tratador do app. */
  function datasetOf(ds: string): DatasetInfo {
    const dataset = byKey.get(ds);
    if (!dataset) throw new NotFoundError('dataset', ds);
    return dataset;
  }

  app.get(
    '/datasets',
    {
      schema: {
        tags: ['Data sets'],
        summary: 'Data sets disponíveis (Versão + idioma)',
        response: { 200: z.array(DatasetSchema) },
      },
    },
    async () => opts.datasets.map(({ database: _database, ...d }) => d)
  );

  app.get(
    '/:ds/meta',
    {
      schema: {
        tags: ['Data sets'],
        summary: 'Versões dos arquivos e data da importação (rodapé)',
        params: DsParams,
        response: { 200: MetaSchema, 404: NotFoundSchema, 500: ServerErrorSchema },
      },
    },
    async (request) => {
      const dataset = datasetOf(request.params.ds);
      const meta = await read(() => opts.reader(dataset.key).meta());
      return {
        title: dataset.title,
        elementsVersion: meta.elements_version || null,
        elementsCfg: meta.elements_cfg || null,
        tasksVersion: meta.tasks_version || null,
        importedAt: toIso(meta.imported_at),
      };
    }
  );

  app.get(
    '/:ds/home',
    {
      schema: {
        tags: ['Data sets'],
        summary: 'Contagens dos cartões da home',
        params: DsParams,
        response: { 200: HomeSchema, 404: NotFoundSchema, 500: ServerErrorSchema },
      },
    },
    async (request) => {
      const dataset = datasetOf(request.params.ds);
      return read(() => opts.reader(dataset.key).homeCounts());
    }
  );
}
