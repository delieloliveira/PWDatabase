import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { mapDetail, mapList } from '../repo/maps.js';
import { questDetail, questPage } from '../repo/quests.js';
import { DsParams, read, repoFor, type ContentOptions } from './items.routes.js';
import { ErrorSchema, ItemRefSchema, NotFoundSchema, page, PagingQuery, QuestRefSchema, RecordRefSchema, WhereSchema } from './schemas.js';

const int = z.number().int();
const errors = { 404: NotFoundSchema, 400: ErrorSchema, 500: ErrorSchema };
const flag = z.preprocess((v) => v === '1' || v === 'true' || v === true, z.boolean()).default(false);
// texto longo demais é recusado (400), e não ignorado: ignorar devolveria a lista inteira
const text = z.string().max(200).optional();
const Mat = z.object({ id: int, item: ItemRefSchema.nullable(), amount: int });
const QuestOrId = z.object({ id: int, quest: QuestRefSchema.nullable() });
const NpcWhere = z.object({ npc: RecordRefSchema, where: WhereSchema });

const QuestRowSchema = QuestRefSchema.extend({ exp: z.number(), gold: z.number(), subCount: int, startNpc: RecordRefSchema.nullable() });

const QuestDetailSchema = z.object({
  quest: z.object({ id: int, name: z.string(), plainName: z.string(), lvlMin: int, lvlMax: int, timeLimit: z.number(), type: int, parent: int }),
  chain: z.array(QuestRefSchema),
  overview: z.object({
    givers: z.array(NpcWhere),
    starterItems: z.array(ItemRefSchema),
    takers: z.array(NpcWhere),
    follows: z.array(QuestRefSchema),
    requires: z.array(QuestOrId),
    excludes: z.array(QuestOrId),
    next: z.array(QuestOrId),
    unlocks: z.object({ total: int, rows: z.array(QuestRefSchema) }),
  }),
  objectives: z
    .object({
      kill: z.array(
        z.object({
          monster: RecordRefSchema,
          amount: int,
          where: WhereSchema,
          collect: z.object({ id: int, item: ItemRefSchema.nullable(), amount: int, prob: z.number().nullable() }).nullable(),
        })
      ),
      wantItem: z.array(Mat),
      pkItem: z.array(Mat),
      premItem: z.array(Mat),
      given: z.array(Mat),
      contrib: z.array(RecordRefSchema),
    })
    .nullable(),
  rewards: z
    .object({
      exp: z.number(),
      sp: z.number(),
      gold: z.number(),
      rep: z.number(),
      groups: z.array(
        z.object({
          variant: z.string(),
          tier: int,
          tierCount: int,
          pools: z.array(z.object({ pool: int, random: z.boolean(), rows: z.array(Mat.extend({ prob: z.number().nullable() })) })),
        })
      ),
      pqAward: z.array(Mat),
      titles: z.array(int),
    })
    .nullable(),
  subquests: z.array(z.object({ quest: QuestRefSchema, subCount: int })),
  texts: z.object({ descr: z.string().nullable(), okText: z.string().nullable(), noText: z.string().nullable(), tribute: z.string().nullable() }),
  talk: z.array(z.object({ kind: z.string(), windows: z.array(z.object({ text: z.string(), options: z.array(z.string()) })) })),
  props: z.array(z.object({ key: z.string(), value: z.string() })),
});

const MapRowSchema = z.object({ path: z.string(), name: z.string(), monsters: int, npcs: int, resources: int, spawns: int });

const MapDetailSchema = z.object({
  map: z.object({ path: z.string(), name: z.string(), spawns: int, rows: int, cols: int, image: z.string().nullable() }),
  tab: z.enum(['mon', 'npc', 'res']),
  counts: z.object({ mon: int, npc: int, res: int }),
  rows: z.array(
    z.object({
      record: RecordRefSchema,
      level: z.number().nullable(),
      points: int,
      num: int,
      at: z.object({ x: int, y: int, h: int }).nullable(),
    })
  ),
  points: z.array(z.object({ x: int, y: int, extX: z.number(), extZ: z.number() })),
  totalPoints: int,
  bounds: z.tuple([int, int, int, int]),
});

export async function questsMapsRoutes(fastify: FastifyInstance, opts: ContentOptions) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const repo = repoFor(opts);

  app.get(
    '/:ds/quests',
    {
      schema: {
        tags: ['Quests'],
        summary: 'Quests (só as de topo, salvo all=1) com filtros de nome e faixa de nível',
        params: DsParams,
        querystring: z.object({ q: text, lv: text, all: flag, ...PagingQuery }),
        response: { 200: page(QuestRowSchema), ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => questPage(r, req.query));
    }
  );

  app.get(
    '/:ds/quests/:id',
    {
      schema: {
        tags: ['Quests'],
        summary: 'Quest: cadeia, overview, objetivos, recompensas, subquests, textos, diálogos e configurações',
        params: DsParams.extend({ id: z.coerce.number().int().nonnegative() }),
        response: { 200: QuestDetailSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => questDetail(r, req.params.id));
    }
  );

  app.get(
    '/:ds/maps',
    { schema: { tags: ['Mapas'], summary: 'Mapas com contagens de monstros, NPCs e recursos', params: DsParams, response: { 200: z.array(MapRowSchema), ...errors } } },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => mapList(r));
    }
  );

  app.get(
    '/:ds/maps/:path',
    {
      schema: {
        tags: ['Mapas'],
        summary: 'Mapa: aba (mon, npc, res), tabela e até 2.500 pontos para o minimapa',
        params: DsParams.extend({ path: z.string().max(64) }),
        querystring: z.object({ tab: text }),
        response: { 200: MapDetailSchema, ...errors },
      },
    },
    async (req) => {
      const r = repo(req.params.ds);
      return read(() => mapDetail(r, req.params.path, req.query.tab));
    }
  );
}
