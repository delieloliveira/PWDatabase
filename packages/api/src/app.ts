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
