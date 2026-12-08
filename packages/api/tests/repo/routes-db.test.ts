import { afterAll, beforeAll, expect, test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { mysqlDatasetReader } from '../../src/datasets/reader.js';
import { devPool, withDb } from './devdb.js';

withDb('rotas de conteúdo no banco de desenvolvimento', () => {
  const pool = devPool();
  let app: FastifyInstance;
  beforeAll(async () => {
    const repo = new DatasetRepo(pool);
    app = await buildApp({
      datasets: [{ key: 'pw155', database: 'pwdb_pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true }],
      reader: () => mysqlDatasetReader(pool),
      repo: () => repo,
      logger: false,
    });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  test('GET /pw155/items?g=weapons', async () => {
    const res = await app.inject('/pw155/items?g=weapons');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ total: 2611, page: 1, perPage: 50 });
  });
  test('parâmetros inválidos caem no padrão (page=abc, dir=xyz)', async () => {
    const res = await app.inject('/pw155/items?g=weapons&page=abc&dir=xyz&l=zz');
    expect(res.statusCode).toBe(200);
    expect(res.json().page).toBe(1);
  });
  test('GET /pw155/items/tree?g=weapons', async () => {
    const res = await app.inject('/pw155/items/tree?g=weapons');
    expect(res.json().group).toEqual({ key: 'weapons', label: 'Weapons' });
  });
  test('grupo inválido → 404 group', async () => {
    const res = await app.inject('/pw155/items?g=nada');
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ code: 'NOT_FOUND', entity: 'group', id: 'nada' });
  });
  test('Data set desconhecido → 404 dataset', async () =>
    expect((await app.inject('/pw999/items?g=weapons')).json().entity).toBe('dataset'));
});

withDb('rota do detalhe do item', () => {
  const pool = devPool();
  let app: FastifyInstance;
  beforeAll(async () => {
    const repo = new DatasetRepo(pool);
    app = await buildApp({
      datasets: [{ key: 'pw155', database: 'pwdb_pw155', version: 'pw155', lang: 'pt-BR', title: 'PW 1.5.5', default: true }],
      reader: () => mysqlDatasetReader(pool),
      repo: () => repo,
      logger: false,
    });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });
  test('GET /pw155/items/28506 passa pelo schema de resposta', async () => {
    const res = await app.inject('/pw155/items/28506');
    expect(res.statusCode).toBe(200);
    expect(res.json().sets[0].set.name).toBe('Poeira Catastrófica');
  });
  test('detalhe expõe grupo, tipo e subtipo (o schema não descarta)', async () => {
    const item = (await app.inject('/pw155/items/16082')).json().item;
    expect(item).toMatchObject({ group: 'weapons', major: 5, majorName: 'Acha', subName: 'Lança' });
    expect(typeof item.sub).toBe('number');
  });
  test('item inexistente → 404 item', async () =>
    expect((await app.inject('/pw155/items/99999999')).json()).toEqual({ code: 'NOT_FOUND', entity: 'item', id: '99999999' }));
  test('id não numérico → 400', async () => expect((await app.inject('/pw155/items/abc')).statusCode).toBe(400));
  test('GET /pw155/search?q=12 → redirecionamento para o item', async () =>
    expect((await app.inject('/pw155/search?q=12')).json()).toEqual({ redirect: { kind: 'item', id: 12 } }));
  test('GET /pw155/search?q=Espada → itens, quests e registros', async () => {
    const body = (await app.inject('/pw155/search?q=Espada')).json();
    expect(body.items.total).toBe(297);
    expect(body.quests.rows.length).toBe(100);
  });
  test('GET /pw155/records/40/2241 → loja com relações', async () =>
    expect((await app.inject('/pw155/records/40/2241')).json().relations[0].rel).toBe('sell'));
  test('GET /pw155/records/3/12 → redirecionamento para o item', async () =>
    expect((await app.inject('/pw155/records/3/12')).json()).toEqual({ redirect: { kind: 'item', id: 12 } }));
  test('GET /pw155/monsters?lv=30-39&sort=hp&dir=desc', async () => {
    const res = await app.inject('/pw155/monsters?lv=30-39&sort=hp&dir=desc');
    expect(res.statusCode).toBe(200);
    expect(res.json().total).toBe(153);
  });
  test('GET /pw155/monsters/986 passa pelo schema', async () => {
    const res = await app.inject('/pw155/monsters/986');
    expect(res.statusCode).toBe(200);
    expect(res.json().skills.some((s: { when: string }) => s.when === 'hp')).toBe(true);
  });
  test('GET /pw155/monsters/99999999 → 404 monster', async () =>
    expect((await app.inject('/pw155/monsters/99999999')).json().entity).toBe('monster'));
  test('GET /pw155/filters/monster-types', async () => expect((await app.inject('/pw155/filters/monster-types')).statusCode).toBe(200));
  test('GET /pw155/npcs?m=world', async () => {
    const res = await app.inject('/pw155/npcs?m=world&sort=type&dir=desc&page=2');
    expect(res.statusCode).toBe(200);
    expect(res.json().total).toBe(2164);
  });
  test('GET /pw155/npcs/2161 passa pelo schema', async () => {
    const res = await app.inject('/pw155/npcs/2161');
    expect(res.statusCode).toBe(200);
    expect(res.json().services.find((s: { core: string }) => s.core === 'make').pages.length).toBe(8);
  });
  test('GET /pw155/filters/maps', async () => expect((await app.inject('/pw155/filters/maps')).json()[0].path).toBe('world'));
  test('GET /pw155/resources e /resources/40090', async () => {
    expect((await app.inject('/pw155/resources?q=Ferro&all=1')).json().total).toBe(19);
    const d = await app.inject('/pw155/resources/40090');
    expect(d.statusCode).toBe(200);
    expect(d.json().yields.length).toBe(12);
  });
  test('GET /pw155/recipes e /recipes/4983', async () => {
    expect((await app.inject('/pw155/recipes?maj=Novos%20Itens')).json().total).toBe(836);
    const d = await app.inject('/pw155/recipes/4983');
    expect(d.statusCode).toBe(200);
    expect(d.json().upgrades.length).toBe(1);
  });
  test('filtros de recursos e receitas', async () => {
    expect((await app.inject('/pw155/filters/resource-types')).statusCode).toBe(200);
    expect((await app.inject('/pw155/filters/recipe-types?maj=Novos%20Itens')).json().subs.length).toBeGreaterThan(0);
  });
  test('GET /pw155/quests e /quests/1467', async () => {
    expect((await app.inject('/pw155/quests?lv=30-39&sort=exp&dir=desc')).json().total).toBe(643);
    const d = await app.inject('/pw155/quests/1467');
    expect(d.statusCode).toBe(200);
    expect(d.json().rewards.groups[0].pools.length).toBe(4);
    expect((await app.inject('/pw155/quests/99999999')).json().entity).toBe('quest');
  });
  test('GET /pw155/maps e /maps/world?tab=npc', async () => {
    expect((await app.inject('/pw155/maps')).json()[0].path).toBe('world');
    const d = await app.inject('/pw155/maps/world?tab=npc');
    expect(d.statusCode).toBe(200);
    expect(d.json().points.length).toBe(2500);
    expect((await app.inject('/pw155/maps/nada')).json().entity).toBe('map');
  });
  test('aba com nome herdado de Object.prototype cai em mon, sem 500', async () => {
    for (const tab of ['constructor', 'toString', '__proto__']) {
      const res = await app.inject(`/pw155/maps/a44?tab=${tab}`);
      expect(res.statusCode).toBe(200);
      expect(res.json().tab).toBe('mon');
    }
  });
  test('texto de filtro com mais de 200 caracteres → 400, não a lista inteira', async () => {
    const long = 'a'.repeat(201);
    for (const url of [`/pw155/search?q=${long}`, `/pw155/monsters?q=${long}`, `/pw155/resources?q=${long}`]) {
      const res = await app.inject(url);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ code: 'BAD_REQUEST' });
    }
  });
  test('GET /pw155/classes: as 12 classes do Data set com o nome do banco', async () => {
    const res = await app.inject('/pw155/classes');
    expect(res.json()).toHaveLength(12);
    expect(res.json()[0]).toEqual({ id: 0, dbName: 'Guerreiro' });
  });
});
