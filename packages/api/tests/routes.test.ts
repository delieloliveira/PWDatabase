import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { DatasetReader, HomeCounts } from '../src/datasets/reader.js';
import type { DatasetInfo } from '../src/datasets/registry.js';

const PW155: DatasetInfo = {
  key: 'pw155',
  database: 'pwdb_pw155',
  version: 'pw155',
  lang: 'pt-BR',
  title: 'PW 1.5.5',
  default: true,
};

// A tabela meta do dump real traz caminhos locais de quem importou.
const META = {
  name: 'pw155',
  title: 'PW 1.5.5',
  elements_version: '145',
  elements_cfg: 'PW_1.5.3_v145.cfg',
  elements_file: 'C:\\Users\\Alguem\\PWI\\element\\data\\elements.data',
  elements_size: '52384213',
  imported_at: '2026-12-07 21:27:06Z',
  tasks_version: '124',
  tasks_file: 'C:\\Users\\Alguem\\PWI\\element\\data\\tasks.data',
  npcgen_dir: 'C:\\Users\\Alguem\\npcgen',
};

const COUNTS: HomeCounts = {
  groups: [
    { key: 'weapons', label: 'Weapons', count: 2611 },
    { key: 'ammo', label: 'Ammo', count: 0 },
  ],
  monsters: 3000,
  npcs: 1500,
  resources: 400,
  recipes: 2500,
  maps: 70,
  quests: 9000,
};

function fakeReader(overrides: Partial<DatasetReader> = {}): DatasetReader {
  return { meta: async () => META, homeCounts: async () => COUNTS, ...overrides };
}

let app: FastifyInstance;
async function start(reader: DatasetReader = fakeReader()) {
  app = await buildApp({ datasets: [PW155], reader: () => reader, logger: false });
}

beforeEach(async () => start());
afterEach(async () => app.close());

describe('GET /datasets', () => {
  test('lista sem o nome do banco', async () => {
    const res = await app.inject('/datasets');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([{ key: 'pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true }]);
  });
});

describe('GET /:ds/meta', () => {
  test('só expõe a lista branca, sem caminhos locais', async () => {
    const body = (await app.inject('/pw155/meta')).json();
    expect(body).toEqual({
      title: 'PW 1.5.5',
      elementsVersion: '145',
      elementsCfg: 'PW_1.5.3_v145.cfg',
      tasksVersion: '124',
      importedAt: '2026-12-07T21:27:06Z',
    });
    expect(JSON.stringify(body)).not.toMatch(/Users|\\\\/);
  });

  test('sem tasks_version devolve null', async () => {
    await app.close();
    const { tasks_version: _omit, ...semTasks } = META;
    await start(fakeReader({ meta: async () => semTasks }));
    expect((await app.inject('/pw155/meta')).json().tasksVersion).toBeNull();
  });
});

describe('GET /:ds/home', () => {
  test('devolve as contagens do reader', async () => {
    const res = await app.inject('/pw155/home');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(COUNTS);
  });

  test('Data set desconhecido → 404 com código', async () => {
    const res = await app.inject('/pw999/home');
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ code: 'NOT_FOUND', entity: 'dataset', id: 'pw999' });
  });

  test('erro do banco → 500 sem a mensagem do driver', async () => {
    await app.close();
    await start(
      fakeReader({
        homeCounts: async () => {
          // como o mysql2: mensagem com detalhes do servidor e o código do MySQL
          throw Object.assign(new Error("Access denied for user 'x' (using password: YES)"), { code: 'ER_ACCESS_DENIED_ERROR' });
        },
      })
    );
    const res = await app.inject('/pw155/home');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ code: 'DATABASE_ERROR' });
  });
});

test('OpenAPI publicado em /docs/json', async () => {
  const res = await app.inject('/docs/json');
  expect(res.statusCode).toBe(200);
  expect(Object.keys(res.json().paths)).toEqual(expect.arrayContaining(['/datasets', '/{ds}/meta', '/{ds}/home']));
});

test('rota desconhecida da API responde no contrato de erros', async () => {
  const res = await app.inject('/pw155/nada-aqui');
  expect(res.statusCode).toBe(404);
  expect(res.json()).toEqual({ code: 'NOT_FOUND', entity: 'route', id: '/pw155/nada-aqui' });
});

describe('cache HTTP', () => {
  test('rotas de um Data set: Cache-Control público de 5 min e ETag pela data da importação', async () => {
    const res = await app.inject('/pw155/home');
    expect(res.headers['cache-control']).toBe('public, max-age=300');
    // sem espaço (RFC 9110), com a data da importação e o build da API
    expect(res.headers.etag).toMatch(/^"pw155:20261207212706Z:[\w.-]+"$/);
  });
  test('If-None-Match igual → 304 sem corpo e sem consultar o banco', async () => {
    let calls = 0;
    await app.close();
    await start(
      fakeReader({
        homeCounts: async () => {
          calls++;
          return COUNTS;
        },
      })
    );
    const etag = (await app.inject('/pw155/home')).headers.etag as string;
    calls = 0;
    const res = await app.inject({ url: '/pw155/home', headers: { 'if-none-match': etag } });
    expect(res.statusCode).toBe(304);
    expect(res.body).toBe('');
    expect(calls).toBe(0);
  });
  test('ETag de outro Data set ou de outra importação não vale', async () => {
    const res = await app.inject({ url: '/pw155/home', headers: { 'if-none-match': '"pw155:2025-01-01 00:00:00Z"' } });
    expect(res.statusCode).toBe(200);
  });
  test('erros não vão para o cache', async () => {
    const res = await app.inject('/pw999/home');
    expect(res.headers['cache-control']).toBe('no-store');
  });
  test('outro build da API (deploy) → outro ETag, mesmo sem reimportar', async () => {
    await app.close();
    app = await buildApp({ datasets: [PW155], reader: () => fakeReader(), logger: false, buildId: 'a' });
    const a = (await app.inject('/pw155/home')).headers.etag;
    const d1 = (await app.inject('/datasets')).headers.etag;
    await app.close();
    app = await buildApp({ datasets: [PW155], reader: () => fakeReader(), logger: false, buildId: 'b' });
    expect((await app.inject('/pw155/home')).headers.etag).not.toBe(a);
    expect((await app.inject('/datasets')).headers.etag).not.toBe(d1);
  });
  test('If-None-Match fraco (W/, como o nginx com gzip) e em lista também vale', async () => {
    const etag = (await app.inject('/pw155/home')).headers.etag as string;
    for (const h of [`W/${etag}`, `"x", ${etag}`, '*']) {
      const res = await app.inject({ url: '/pw155/home', headers: { 'if-none-match': h } });
      expect(res.statusCode).toBe(304);
    }
  });
  test('/datasets também tem cache', async () => {
    const res = await app.inject('/datasets');
    expect(res.headers['cache-control']).toBe('public, max-age=300');
  });
});

test('erro de programação não é rotulado como erro do banco', async () => {
  await app.close();
  app = await buildApp({ datasets: [PW155], reader: () => fakeReader(), repo: () => ({}) as never, logger: false });
  const res = await app.inject('/pw155/items/tree?g=weapons');
  expect(res.statusCode).toBe(500);
  expect(res.json()).toEqual({ code: 'INTERNAL_ERROR' });
});

describe('erro do banco × erro do código em /home e /meta', () => {
  const fails = (err: unknown) => fakeReader({ homeCounts: async () => Promise.reject(err) });
  test.each([
    ['sqlState', Object.assign(new Error('x'), { sqlState: '42S02' })],
    ['EPIPE', Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })],
    ['EAI_AGAIN', Object.assign(new Error('dns'), { code: 'EAI_AGAIN' })],
    ['ENETUNREACH', Object.assign(new Error('net'), { code: 'ENETUNREACH' })],
    ['fatal do mysql2', Object.assign(new Error('Connection lost'), { fatal: true })],
    ['pool fechado (sem code)', new Error('Pool is closed.')],
    ['fila do pool cheia (sem code)', new Error('Queue limit reached.')],
  ])('%s → DATABASE_ERROR', async (_n, err) => {
    await app.close();
    await start(fails(err));
    const res = await app.inject('/pw155/home');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ code: 'DATABASE_ERROR' });
  });
  test('erro de programação → INTERNAL_ERROR', async () => {
    await app.close();
    await start(fails(new TypeError("Cannot read properties of undefined (reading 'n')")));
    const res = await app.inject('/pw155/home');
    expect(res.json()).toEqual({ code: 'INTERNAL_ERROR' });
  });
});

describe('erro do banco nas rotas de conteúdo (read)', () => {
  /** Repo em que toda chamada falha com `err`, também em acessos encadeados (repo.pool.query(...)). */
  const failingRepo = (err: unknown): never => {
    const fn = () => Promise.reject(err);
    const handler: ProxyHandler<typeof fn> = {
      get: (_t, prop) => (prop === 'then' ? undefined : new Proxy(fn, handler)),
      apply: () => Promise.reject(err),
    };
    return new Proxy(fn, handler) as never;
  };
  test.each([
    ['EPIPE', Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })],
    ['EAI_AGAIN', Object.assign(new Error('dns'), { code: 'EAI_AGAIN' })],
    ['ENETUNREACH', Object.assign(new Error('net'), { code: 'ENETUNREACH' })],
    ['fatal do mysql2', Object.assign(new Error('Connection lost'), { fatal: true })],
    ['pool fechado (sem code)', new Error('Pool is closed.')],
    ['fila do pool cheia (sem code)', new Error('Queue limit reached.')],
  ])('%s → DATABASE_ERROR', async (_n, err) => {
    await app.close();
    app = await buildApp({ datasets: [PW155], reader: () => fakeReader(), repo: () => failingRepo(err), logger: false });
    const res = await app.inject('/pw155/items/tree?g=weapons');
    expect(res.json()).toEqual({ code: 'DATABASE_ERROR' });
  });
});
