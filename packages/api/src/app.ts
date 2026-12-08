import Fastify, { type FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { jsonSchemaTransform, serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import type { DatasetReader } from './datasets/reader.js';
import type { DatasetInfo } from './datasets/registry.js';
import { DatabaseError, NotFoundError, datasetRoutes } from './routes/datasets.routes.js';
import { itemsRoutes } from './routes/items.routes.js';
import { searchRoutes } from './routes/search.routes.js';
import { entitiesRoutes } from './routes/entities.routes.js';
import { questsMapsRoutes } from './routes/quests-maps.routes.js';
import type { DatasetRepo } from './repo/repo.js';

export interface BuildAppOptions {
  datasets: DatasetInfo[];
  reader: (key: string) => DatasetReader;
  /** Repositório de conteúdo do Data set (itens, busca, registros…). */
  repo?: (key: string) => DatasetRepo;
  /** Log do Fastify; padrão: ligado. */
  logger?: boolean;
  /** Identifica o build da API no ETag (um deploy invalida o cache dos navegadores). Padrão: o instante em que o processo subiu. */
  buildId?: string;
}

/** If-None-Match com comparação fraca (RFC 9110): aceita W/"…", listas separadas por vírgula e "*". */
function matchesEtag(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  return header.split(',').some((t) => {
    const v = t.trim();
    return v === '*' || v.replace(/^W\//, '') === etag;
  });
}

export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? true });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Nenhuma mensagem interna chega ao visitante: erros viram códigos.
  app.setErrorHandler((err, request, reply) => {
    if (err instanceof NotFoundError) {
      return reply.code(404).send({ code: 'NOT_FOUND', entity: err.entity, id: err.id });
    }
    if (err instanceof DatabaseError) {
      request.log.error({ err: err.cause }, 'falha no banco');
      return reply.code(500).send({ code: 'DATABASE_ERROR' });
    }
    if ((err as { validation?: unknown }).validation) {
      return reply.code(400).send({ code: 'BAD_REQUEST' });
    }
    request.log.error({ err }, 'erro inesperado');
    return reply.code(500).send({ code: 'INTERNAL_ERROR' });
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'PW Database API',
        description: 'API pública e somente leitura com o conteúdo do cliente de Perfect World.',
        version: '0.1.0',
      },
      servers: [{ url: '/api', description: 'Pelo site (nginx em produção, Vite em desenvolvimento)' }],
    },
    transform: jsonSchemaTransform,
  });
  // Cache HTTP: os dados só mudam a cada importação. ETag = Data set + data da importação; erros não vão para o cache.
  // ETag = Data set + data da importação + build da API. Reimportar exige reiniciar a API (os caches do repo e
  // este Map guardam o estado da importação), e reiniciar já troca o build.
  const build = (opts.buildId ?? Date.now().toString(36)).replace(/[^\w.-]/g, '');
  const etags = new Map<string, Promise<string>>();
  const known = new Set(opts.datasets.map((d) => d.key));
  const etagFor = (ds: string) => {
    let p = etags.get(ds);
    if (!p) {
      p = opts.reader(ds).meta().then((m) => `"${ds}:${String(m.imported_at ?? '').replace(/[^\w]/g, '')}:${build}"`);
      p.catch(() => etags.delete(ds));
      etags.set(ds, p);
    }
    return p;
  };
  const allEtag = `"datasets:${build}"`;
  app.addHook('preHandler', async (request, reply) => {
    if (request.method !== 'GET' || request.url.startsWith('/docs')) return;
    const ds = (request.params as { ds?: string } | undefined)?.ds;
    let etag: string | null = null;
    if (ds !== undefined && known.has(ds)) etag = await etagFor(ds).catch(() => null);
    else if (request.routeOptions.url === '/datasets') etag = allEtag;
    if (etag === null) return;
    reply.header('Cache-Control', 'public, max-age=300').header('ETag', etag);
    if (matchesEtag(request.headers['if-none-match'], etag)) return reply.code(304).send();
  });
  app.addHook('onSend', async (request, reply, payload) => {
    if (reply.statusCode >= 400) {
      reply.removeHeader('ETag');
      reply.header('Cache-Control', 'no-store');
    }
    return payload;
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({ code: 'NOT_FOUND', entity: 'route', id: request.url.split('?')[0] })
  );
  await app.register(swaggerUi, { routePrefix: '/docs' });
  await app.register(datasetRoutes, { datasets: opts.datasets, reader: opts.reader });
  if (opts.repo) {
    const content = { datasets: opts.datasets, repo: opts.repo };
    await app.register(itemsRoutes, content);
    await app.register(searchRoutes, content);
    await app.register(entitiesRoutes, content);
    await app.register(questsMapsRoutes, content);
  }
  return app;
}
