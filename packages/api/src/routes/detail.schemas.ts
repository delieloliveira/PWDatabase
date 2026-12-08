import { z } from 'zod';
import { AddonRefSchema, ItemRefSchema, QuestRefSchema, RecordRefSchema, WhereSchema } from './schemas.js';

const int = z.number().int();
const prob = z.number().nullable();

export const FieldsTableSchema = z.object({
  listName: z.string(),
  total: int,
  /** Índice da lista EQUIPMENT_ADDON, para ligar os addons à página do registro. */
  addonList: int.nullable(),
  rows: z.array(
    z.object({
      field: z.string(),
      kind: z.enum(['classMask', 'addon', 'item', 'number', 'text']),
      value: z.union([z.string(), z.number()]),
      classes: z.object({ all: z.boolean(), ids: z.array(int) }).optional(),
      addon: AddonRefSchema.optional(),
      item: ItemRefSchema.optional(),
    })
  ),
});

export const AddonsSchema = z.object({
  addonList: int.nullable(),
  counts: z.array(z.object({ n: int, prob: z.number() })),
  groups: z.array(
    z.object({
      kind: z.enum(['drop', 'craft', 'dropOrCraft', 'unique', 'addons']),
      uniqueProb: prob,
      entries: z.array(z.object({ id: int, text: z.string().nullable(), prob })),
    })
  ),
  singles: z.array(
    z.object({ field: z.string(), slot: z.enum(['weapon', 'armor', 'decoration', 'refine']).nullable(), id: int, text: z.string().nullable() })
  ),
});

export const SetSchema = z.object({
  set: RecordRefSchema,
  addonList: int.nullable(),
  pieces: z.array(z.object({ id: int, item: ItemRefSchema.nullable() })),
  bonus: z.array(z.object({ pieces: int, addons: z.array(AddonRefSchema) })),
});

const StatSchema = z.object({
  key: z.enum([
    'type', 'attackRate', 'weakRange', 'attackRange', 'physicalAttack', 'magicAttack', 'physicalDefense',
    'resistMetal', 'resistWood', 'resistWater', 'resistFire', 'resistEarth', 'hp', 'mp', 'evasion', 'durability',
  ]),
  mode: z.enum(['ranged', 'melee']).nullable().optional(),
  value: z.number().optional(),
  low: z.number().optional(),
  high: z.number().optional(),
  highMin: z.number().optional(),
  bonus: z.boolean().optional(),
});

export const ItemStatsSchema = z.object({
  stats: z.array(StatSchema),
  requirements: z.array(z.object({ key: z.enum(['strength', 'dexterity', 'magic', 'vitality', 'reputation']), value: int })),
  sockets: z.array(z.object({ when: z.enum(['craft', 'drop']), options: z.array(z.object({ sockets: int, prob: z.number() })) })),
});

const MatSchema = z.object({ id: int, item: ItemRefSchema.nullable(), amount: int });
const NpcWhere = z.object({ npc: RecordRefSchema, where: WhereSchema });

export const ItemDetailSchema = z.object({
  item: ItemRefSchema.extend({
    list: z.object({ idx: int, name: z.string(), label: z.string() }),
    /** Grupo do item (chave de /items?g=) e ids de tipo e subtipo, para o caminho com links. */
    group: z.string().nullable(),
    major: int.nullable(),
    majorName: z.string().nullable(),
    sub: int.nullable(),
    subName: z.string().nullable(),
    reqLevel: int.nullable(),
    grade: int.nullable(),
    price: int.nullable(),
    shopPrice: int.nullable(),
    pile: int,
    descr: z.string().nullable(),
  }),
  classes: z.object({ all: z.boolean(), ids: z.array(int) }).nullable(),
  sets: z.array(SetSchema),
  startsQuests: z.object({ total: int, rows: z.array(z.object({ id: int, quest: QuestRefSchema.nullable(), prob })) }),
  stats: ItemStatsSchema.nullable(),
  addons: AddonsSchema.nullable(),
  refine: z.object({ addon: AddonRefSchema, levels: z.array(z.string()) }).nullable(),
  questRewards: z.object({
    total: int,
    rows: z.array(z.object({ quest: QuestRefSchema, kind: z.enum(['award', 'pq_award', 'award_fail']), amount: int, prob })),
  }),
  questUses: z.object({
    total: int,
    rows: z.array(
      z.object({
        quest: QuestRefSchema,
        kind: z.enum(['want_item', 'prem_item', 'given', 'kill_item', 'pk_item']),
        amount: int,
        monster: RecordRefSchema.nullable(),
        prob,
      })
    ),
  }),
  droppedBy: z.object({ total: int, rows: z.array(z.object({ monster: RecordRefSchema, level: z.number().nullable(), prob: z.number(), where: WhereSchema })) }),
  harvestedFrom: z.object({ rows: z.array(z.object({ resource: RecordRefSchema, level: z.number().nullable(), prob, where: WhereSchema })) }),
  craftedWith: z.array(
    z.object({ recipe: RecordRefSchema, prob, materials: z.array(MatSchema), fee: int.nullable(), npcs: z.object({ total: int, rows: z.array(NpcWhere) }) })
  ),
  usedIn: z.object({
    total: int,
    rows: z.array(z.object({ recipe: RecordRefSchema, makes: z.array(z.object({ id: int, item: ItemRefSchema.nullable() })), needed: int })),
  }),
  soldBy: z.array(z.object({ shop: RecordRefSchema, npcs: z.array(NpcWhere) })),
  decomposesInto: z.array(MatSchema),
  obtainedByDecomposing: z.object({ total: int, rows: z.array(MatSchema) }),
  toolFor: z.array(RecordRefSchema),
  fields: FieldsTableSchema,
});
