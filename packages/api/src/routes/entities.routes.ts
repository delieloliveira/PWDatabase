import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { monsterDetail, monsterPage, monsterTypes } from '../repo/monsters.js';
import { npcDetail, npcMaps, npcPage } from '../repo/npcs.js';
import { resourceDetail, resourcePage, resourceTypes } from '../repo/resources.js';
import { recipeDetail, recipePage, recipeTypes } from '../repo/recipes.js';
import { FieldsTableSchema } from './detail.schemas.js';
import { DsParams, read, repoFor, type ContentOptions } from './items.routes.js';
import { ErrorSchema, ItemRefSchema, NotFoundSchema, page, PagingQuery, QuestRefSchema, RecordRefSchema, WhereSchema } from './schemas.js';

const int = z.number().int();
const errors = { 404: NotFoundSchema, 400: ErrorSchema, 500: ErrorSchema };
const IdParams = DsParams.extend({ id: z.coerce.number().int().nonnegative() });
const QuestListSchema = z.object({ total: int, rows: z.array(QuestRefSchema) });
/** Filtro booleano na query: "1"/"true" liga. */
const flag = z.preprocess((v) => v === '1' || v === 'true' || v === true, z.boolean()).default(false);
// texto longo demais é recusado (400), e não ignorado: ignorar devolveria a lista inteira
const text = z.string().max(200).optional();

export const LocationsSchema = z.object({
  total: int,
  anyMap: z.boolean(),
  maps: z.array(
    z.object({
      path: z.string(),
      name: z.string(),
      points: z.array(z.object({ x: int, y: int, extX: z.number(), extZ: z.number() })),
      rows: z.array(
        z.object({
          x: int,
          y: int,
          h: int,
          num: int,
          refresh: int,
          ctrl: int,
          ctrlName: z.string().nullable(),
          activeAtStart: z.boolean().nullable(),
          initGen: z.boolean(),
          area: z.object({ x: int, z: int }).nullable(),
        })
      ),
      more: int,
      bounds: z.tuple([int, int, int, int]),
      image: z.string().nullable(),
    })
  ),
});

const TypeCountSchema = z.array(z.object({ name: z.string(), count: int }));

const MonsterRowSchema = z.object({
  id: int,
  name: z.string(),
  aggressive: z.boolean(),
  level: int,
  life: z.number(),
  exp: z.number(),
  typeName: z.string().nullable(),
  where: WhereSchema,
});

const MonsterDetailSchema = z.object({
  monster: z.object({ id: int, name: z.string(), typeName: z.string().nullable(), list: int }),
  where: WhereSchema,
  stats: z.array(
    z.object({
      key: z.string(),
      value: z.number().optional(),
      variance: z.number().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
      walk: z.number().optional(),
      run: z.number().optional(),
      aggressive: z.boolean().optional(),
      elements: z.array(z.object({ element: z.enum(['metal', 'wood', 'water', 'fire', 'earth']), value: z.number() })).optional(),
    })
  ),
  links: z.object({
    petEgg: z.object({ id: int, item: ItemRefSchema.nullable() }).nullable(),
    leavesResource: z.object({ resource: RecordRefSchema, count: int }).nullable(),
    summons: z.object({ monster: RecordRefSchema, count: int }).nullable(),
    usedByNpcs: z.array(RecordRefSchema),
  }),
  drops: z.object({
    rows: z.array(z.object({ id: int, item: ItemRefSchema.nullable(), prob: z.number() })),
    dropTimes: int,
    perRoll: z.array(z.object({ n: int, prob: z.number() })),
  }),
  skills: z.array(
    z.object({
      id: int,
      name: z.string().nullable(),
      level: z.number().nullable(),
      when: z.enum(['always', 'normal', 'death', 'hp']),
      hpBelow: int.nullable(),
      prob: z.number().nullable(),
    })
  ),
  quests: QuestListSchema,
  locations: LocationsSchema,
  fields: FieldsTableSchema,
});

const NpcRowSchema = z.object({ id: int, name: z.string(), typeName: z.string().nullable(), where: WhereSchema });

const NpcDetailSchema = z.object({
  npc: z.object({ id: int, name: z.string(), typeName: z.string().nullable(), list: int }),
  where: WhereSchema,
  basedOn: RecordRefSchema.nullable(),
  hello: z.string().nullable(),
  services: z.array(
    z.object({
      field: z.string(),
      core: z.string(),
      id: int,
      service: RecordRefSchema.nullable(),
      pages: z.array(
        z.object({
          n: int,
          title: z.string().nullable(),
          entries: z.array(
            z.object({
              id: int,
              item: ItemRefSchema.nullable().optional(),
              recipe: RecordRefSchema.optional(),
              makes: z.array(z.object({ id: int, item: ItemRefSchema.nullable() })).optional(),
            })
          ),
        })
      ),
      skills: z.array(z.object({ id: int, name: z.string().nullable() })),
    })
  ),
  quests: z.object({ starts: QuestListSchema, completes: QuestListSchema }),
  locations: LocationsSchema,
  fields: FieldsTableSchema,
});

const ItemWithId = z.object({ id: int, item: ItemRefSchema.nullable() });

const ResourceRowSchema = z.object({
  id: int,
  name: z.string(),
  level: int,
  icon: int,
  tool: ItemWithId.nullable(),
  yields: z.array(ItemWithId),
  moreYields: int,
  where: WhereSchema,
});

const ResourceDetailSchema = z.object({
  resource: z.object({ id: int, name: z.string(), typeName: z.string().nullable(), icon: int, list: int }),
  where: WhereSchema,
  stats: z.object({
    level: z.number().nullable(),
    requiredLevel: z.number().nullable(),
    gatherTime: z.object({ min: int, max: int }).nullable(),
    perGather: z.array(z.object({ num: int, prob: z.number() })),
    exp: z.number().nullable(),
    spirit: z.number().nullable(),
    gatherersAtOnce: int.nullable(),
    permanent: z.boolean().nullable(),
    action: z.string().nullable(),
  }),
  tool: ItemWithId.nullable(),
  yields: z.array(ItemWithId.extend({ prob: z.number() })),
  summons: z.array(z.object({ monster: RecordRefSchema, num: int, prob: z.number().nullable() })),
  leftBy: z.array(z.object({ monster: RecordRefSchema, amount: int, prob: z.number().nullable() })),
  quests: QuestListSchema,
  locations: LocationsSchema,
  fields: FieldsTableSchema,
});

const RecipeRowSchema = z.object({
  id: int,
  name: z.string(),
  makes: z.array(ItemWithId),
  moreMakes: int,
  num: int,
  majorName: z.string().nullable(),
  subName: z.string().nullable(),
  level: int,
  skill: z.object({ id: int, name: z.string().nullable(), level: int }).nullable(),
  price: z.number(),
});

const RecipeDetailSchema = z.object({
  recipe: z.object({ id: int, name: z.string(), majorName: z.string().nullable(), subName: z.string().nullable(), icon: int, list: int }),
  stats: z.object({
    recipeLevel: z.number().nullable(),
    skill: z.object({ id: int, name: z.string().nullable(), level: int }).nullable(),
    makesPerCraft: int.nullable(),
    fee: z.number().nullable(),
    failChance: z.number().nullable(),
    craftTime: z.number().nullable(),
    exp: z.number().nullable(),
    spirit: z.number().nullable(),
    upgradeRate: z.number().nullable(),
  }),
  makes: z.array(ItemWithId.extend({ amount: int, prob: z.number().nullable() })),
  upgrades: z.array(ItemWithId),
  materials: z.array(ItemWithId.extend({ amount: int })),
  services: z.array(RecordRefSchema),
  npcs: z.object({ total: int, rows: z.array(z.object({ npc: RecordRefSchema, where: WhereSchema })) }),
  fields: FieldsTableSchema,
});

export async function entitiesRoutes(fastify: FastifyInstance, opts: ContentOptions) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const repo = repoFor(opts);

  app.get(
    '/:ds/monsters',
    {
      schema: {
        tags: ['Monstros'],
        summary: 'Monstros com filtros (nome, faixa de nível, tipo; só os que estão em algum mapa, salvo all=1)',
        params: DsParams,
        querystring: z.object({ q: text, lv: text, t: text, all: flag, ...PagingQuery }),
        response: { 200: page(MonsterRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => monsterPage(r, req.query));
    }
  );

  app.get(
    '/:ds/monsters/:id',
    {
      schema: {
        tags: ['Monstros'],
        summary: 'Monstro: ficha, drops, skills, quests, localizações e campos',
        params: IdParams,
        response: { 200: MonsterDetailSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => monsterDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/filters/monster-types',
    { schema: { tags: ['Monstros'], summary: 'Tipos de monstro para o filtro', params: DsParams, response: { 200: TypeCountSchema, ...errors } } },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => monsterTypes(r));
    }
  );

  app.get(
    '/:ds/npcs',
    {
      schema: {
        tags: ['NPCs'],
        summary: 'NPCs com filtros (nome, mapa; só os com nome e em algum mapa, salvo all=1)',
        params: DsParams,
        querystring: z.object({ q: text, m: text, all: flag, ...PagingQuery }),
        response: { 200: page(NpcRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => npcPage(r, req.query));
    }
  );

  app.get(
    '/:ds/npcs/:id',
    {
      schema: {
        tags: ['NPCs'],
        summary: 'NPC: saudação, serviços (lojas, criação, habilidades), quests, localizações e campos',
        params: IdParams,
        response: { 200: NpcDetailSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => npcDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/filters/maps',
    {
      schema: {
        tags: ['NPCs'],
        summary: 'Mapas para filtros (o mundo primeiro)',
        params: DsParams,
        response: { 200: z.array(z.object({ path: z.string(), name: z.string() })), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => npcMaps(r));
    }
  );

  app.get(
    '/:ds/resources',
    {
      schema: {
        tags: ['Recursos'],
        summary: 'Recursos com filtros (nome do recurso ou do item que rende, tipo; só os com nome e em algum mapa, salvo all=1)',
        params: DsParams,
        querystring: z.object({ q: text, t: text, all: flag, ...PagingQuery }),
        response: { 200: page(ResourceRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => resourcePage(r, req.query));
    }
  );

  app.get(
    '/:ds/resources/:id',
    { schema: { tags: ['Recursos'], summary: 'Recurso: ficha, rende, invocações, quests, localizações e campos', params: IdParams, response: { 200: ResourceDetailSchema, ...errors } } },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => resourceDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/filters/resource-types',
    { schema: { tags: ['Recursos'], summary: 'Tipos de recurso para o filtro', params: DsParams, response: { 200: TypeCountSchema, ...errors } } },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => resourceTypes(r));
    }
  );

  app.get(
    '/:ds/recipes',
    {
      schema: {
        tags: ['Receitas'],
        summary: 'Receitas com filtros (nome da receita ou do item, tipo, subtipo; só as oferecidas por algum NPC, salvo all=1)',
        params: DsParams,
        querystring: z.object({ q: text, maj: text, sub: text, all: flag, ...PagingQuery }),
        response: { 200: page(RecipeRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => recipePage(r, req.query));
    }
  );

  app.get(
    '/:ds/recipes/:id',
    { schema: { tags: ['Receitas'], summary: 'Receita: ficha, faz, materiais, upgrade e NPCs que criam', params: IdParams, response: { 200: RecipeDetailSchema, ...errors } } },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => recipeDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/filters/recipe-types',
    {
      schema: {
        tags: ['Receitas'],
        summary: 'Tipos de receita e, com maj, os subtipos dele',
        params: DsParams,
        querystring: z.object({ maj: text }),
        response: { 200: z.object({ majors: TypeCountSchema, subs: TypeCountSchema }), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => recipeTypes(r, req.query.maj));
    }
  );
}
