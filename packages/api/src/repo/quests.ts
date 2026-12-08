import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, QuestRef, RecordRef, Where } from '../routes/schemas.js';
import { first, rows } from './db.js';
import { itemRef } from './item.js';
import { PER_PAGE } from './items.js';
import { plainQuestName, type DatasetRepo } from './repo.js';
import { likePattern } from './search.js';

export const QUEST_BANDS = ['1-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-99', '100-105', '106-150'];

export type QuestQuery = { q?: string; lv?: string; all?: boolean; page: number; sort?: string; dir: 'asc' | 'desc' };
export type QuestRow = QuestRef & { exp: number; gold: number; subCount: number; startNpc: RecordRef | null };

const COLS: Record<string, SortColumn> = {
  name: sortName('t.name_plain'),
  lv: { sql: ['t.lvl_min', 't.lvl_max'], blank: 't.lvl_min = 0 AND t.lvl_max = 0', numeric: true },
  start: { sql: 'n.name', blank: "n.name IS NULL OR n.name = ''" },
  exp: { sql: 't.exp', blank: 't.exp = 0', numeric: true },
  gold: { sql: 't.gold', blank: 't.gold = 0', numeric: true },
  id: { sql: 't.id', numeric: true },
};

/** Lista de quests (porte de site/pages/quests.php): só as de topo, salvo all=1. */
export async function questPage(repo: DatasetRepo, q: QuestQuery) {
  // parent >= 0 é sempre verdade, mas mantém o MariaDB no índice list_cover (5 s → 0,2 s)
  const where = [q.all ? 't.parent >= 0' : 't.parent = 0'];
  const args: unknown[] = [];
  const band = /^(\d+)-(\d+)$/.exec(q.lv ?? '');
  if (band) {
    where.push('t.lvl_min BETWEEN ? AND ?');
    args.push(Number(band[1]), Number(band[2]));
  }
  const name = (q.q ?? '').trim();
  if (name !== '') {
    where.push('t.name_plain LIKE ?');
    args.push(likePattern(name));
  }
  const w = `WHERE ${where.join(' AND ')}`;
  const npcL = (await repo.listIdx('NPC_ESSENCE')) ?? -1;
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM task t ${w}`, args))?.n ?? 0);
  const order = orderBy(COLS, q.sort, q.dir, 't.lvl_min = 0, t.lvl_min, t.name_plain, t.id', 't.name_plain, t.id', (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; lvl_min: number; lvl_max: number; exp: number; gold: number; sub_count: number; delv_npc: number; npc: string | null }>(
    repo.pool,
    `SELECT t.id, t.name, t.lvl_min, t.lvl_max, t.exp, t.gold, t.sub_count, t.delv_npc, n.name npc
     FROM task t LEFT JOIN el_record n ON n.list = ? AND n.id = t.delv_npc
     ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [npcL, ...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  return {
    rows: await Promise.all(
      found.map(
        async (r): Promise<QuestRow> => ({
          id: Number(r.id),
          name: plainQuestName(r.name),
          lvlMin: Number(r.lvl_min),
          lvlMax: Number(r.lvl_max),
          exp: Number(r.exp),
          gold: Number(r.gold),
          subCount: Number(r.sub_count),
          startNpc: r.npc === null ? null : await repo.recordRef(npcL, Number(r.delv_npc), r.npc),
        })
      )
    ),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}

type RefRow = { kind: string; ref: number; amount: number | null; prob: number | null; extra: number | null; pool: number | null; rnd: number | null; variant: string | null };
type Mat = { id: number; item: ItemRef | null; amount: number };
type QuestOrId = { id: number; quest: QuestRef | null };
type NpcWhere = { npc: RecordRef; where: Where };

export type QuestDetail = {
  quest: { id: number; name: string; plainName: string; lvlMin: number; lvlMax: number; timeLimit: number; type: number; parent: number };
  chain: QuestRef[];
  overview: {
    givers: NpcWhere[];
    starterItems: ItemRef[];
    takers: NpcWhere[];
    follows: QuestRef[];
    requires: QuestOrId[];
    excludes: QuestOrId[];
    next: QuestOrId[];
    unlocks: { total: number; rows: QuestRef[] };
  };
  objectives: {
    kill: { monster: RecordRef; amount: number; where: Where; collect: { id: number; item: ItemRef | null; amount: number; prob: number | null } | null }[];
    wantItem: Mat[];
    pkItem: Mat[];
    premItem: Mat[];
    given: Mat[];
    contrib: RecordRef[];
  } | null;
  rewards: {
    exp: number;
    sp: number;
    gold: number;
    rep: number;
    groups: { variant: string; tier: number; tierCount: number; pools: { pool: number; random: boolean; rows: (Mat & { prob: number | null })[] }[] }[];
    pqAward: Mat[];
    titles: number[];
  } | null;
  subquests: { quest: QuestRef; subCount: number }[];
  texts: { descr: string | null; okText: string | null; noText: string | null; tribute: string | null };
  talk: { kind: string; windows: { text: string; options: string[] }[] }[];
  props: { key: string; value: string }[];
};

const questRef = (r: { id: number; name: string; lvl_min: number; lvl_max: number }): QuestRef => ({
  id: Number(r.id),
  name: plainQuestName(r.name),
  lvlMin: Number(r.lvl_min),
  lvlMax: Number(r.lvl_max),
});

/** NPC id → nome dos que entregam (task_out) ou recebem (task_in) a quest pelos serviços de quest. */
async function questServiceNpcs(repo: DatasetRepo, rel: 'task_out' | 'task_in', taskId: number): Promise<Map<number, string>> {
  const field = rel === 'task_out' ? 'id_task_out_service' : 'id_task_in_service';
  const out = new Map<number, string>();
  for (const r of await rows<{ npc: number; name: string }>(
    repo.pool,
    `SELECT s.target task, n.src_id npc, r.name FROM xref s
     JOIN xref n ON n.rel = 'npc_service' AND n.field = ? AND n.target = s.src_id
     JOIN el_record r ON r.list = n.src_list AND r.id = n.src_id
     WHERE s.rel = ? AND s.target = ?`,
    [field, rel, taskId]
  )) {
    out.set(Number(r.npc), r.name);
  }
  return out;
}

function parseJson<T>(text: unknown, fallback: T): T {
  if (typeof text !== 'string' || text === '') return fallback;
  try {
    return (JSON.parse(text) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

const textOrNull = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null);

/** A página da quest (porte de site/pages/quest.php), em dados. */
export async function questDetail(repo: DatasetRepo, id: number): Promise<QuestDetail> {
  const t = await first<Record<string, unknown>>(repo.pool, 'SELECT * FROM task WHERE id = ?', [id]);
  if (!t) throw new NotFoundError('quest', String(id));
  const npcL = await repo.listIdx('NPC_ESSENCE');
  const monL = await repo.listIdx('MONSTER_ESSENCE');

  const refs = new Map<string, RefRow[]>();
  for (const r of await rows<RefRow>(repo.pool, 'SELECT kind, ref, amount, prob, extra, pool, rnd, variant FROM task_ref WHERE task = ?', [id])) {
    if (!refs.has(r.kind)) refs.set(r.kind, []);
    refs.get(r.kind)!.push(r);
  }
  const R = (k: string) => refs.get(k) ?? [];

  // cadeia: ancestrais, filhos, quests que levam a esta e que ela desbloqueia
  const chain: QuestRef[] = [];
  for (let p = Number(t.parent), guard = 0; p && guard < 20; guard++) {
    const row = await first<{ id: number; name: string; parent: number; lvl_min: number; lvl_max: number }>(
      repo.pool,
      'SELECT id, name, parent, lvl_min, lvl_max FROM task WHERE id = ?',
      [p]
    );
    if (!row) break;
    chain.unshift(questRef(row));
    p = Number(row.parent);
  }
  const children = await rows<{ id: number; name: string; lvl_min: number; lvl_max: number; sub_count: number }>(
    repo.pool,
    'SELECT id, name, lvl_min, lvl_max, sub_count FROM task WHERE parent = ? ORDER BY ord',
    [id]
  );
  const before = await rows<{ id: number; name: string; lvl_min: number; lvl_max: number }>(
    repo.pool,
    "SELECT DISTINCT t.id, t.name, t.lvl_min, t.lvl_max FROM task_ref r JOIN task t ON t.id = r.task WHERE r.kind = 'next' AND r.ref = ? LIMIT 50",
    [id]
  );
  const unlocks = await rows<{ id: number; name: string; lvl_min: number; lvl_max: number }>(
    repo.pool,
    "SELECT DISTINCT t.id, t.name, t.lvl_min, t.lvl_max FROM task_ref r JOIN task t ON t.id = r.task WHERE r.kind = 'prem_task' AND r.ref = ? LIMIT 100",
    [id]
  );
  const tasks = await repo.tasksById([...R('prem_task'), ...R('mutex_task'), ...R('next')].map((r) => Number(r.ref)));
  const questOrId = (r: RefRow): QuestOrId => {
    const x = tasks.get(Number(r.ref));
    return { id: Number(r.ref), quest: x ? { id: x.id, name: x.name, lvlMin: x.lvlMin, lvlMax: x.lvlMax } : null };
  };

  const itemIds: number[] = [];
  for (const k of ['award', 'award_fail', 'pq_award', 'pq_award_fail', 'prem_item', 'given', 'want_item', 'kill_item', 'pk_item']) for (const r of R(k)) itemIds.push(Number(r.ref));
  for (const r of R('kill')) if (Number(r.extra) > 0) itemIds.push(Number(r.extra));
  const items = await repo.itemsById(itemIds);
  const mat = (r: RefRow): Mat => ({ id: Number(r.ref), item: itemRef(items.get(Number(r.ref))), amount: Number(r.amount ?? 0) });

  const monIds = [...R('kill'), ...R('contrib'), ...R('summon'), ...R('event_monster')].map((r) => Number(r.ref));
  const monNames = await repo.names(monL, monIds);

  const npcNames = await repo.names(npcL, [...R('delv_npc'), ...R('award_npc')].map((r) => Number(r.ref)));
  const merge = (own: number, svc: Map<number, string>) => {
    const out = new Map<number, string>();
    if (own && npcNames.has(own)) out.set(own, npcNames.get(own)!);
    for (const [k, v] of svc) if (!out.has(k)) out.set(k, v);
    return out;
  };
  const givers = merge(Number(t.delv_npc), await questServiceNpcs(repo, 'task_out', id));
  const takers = merge(Number(t.award_npc), await questServiceNpcs(repo, 'task_in', id));
  const spawns = await repo.spawnSummary([...givers.keys(), ...takers.keys(), ...monIds]);
  const npcWhere = async (m: Map<number, string>): Promise<NpcWhere[]> =>
    Promise.all([...m].map(async ([nid, n]) => ({ npc: await repo.recordRef(npcL ?? -1, nid, n), where: await repo.where(spawns.get(nid), 1) })));

  const starters = await rows<{ src_id: number }>(repo.pool, "SELECT DISTINCT src_id FROM xref WHERE rel = 'item_task' AND target = ? LIMIT 40", [id]);
  const starterItems = await repo.itemsById(starters.map((r) => Number(r.src_id)));

  // objetivos
  const hasNeeds = ['prem_item', 'given', 'kill', 'want_item', 'pk_item', 'contrib'].some((k) => R(k).length > 0);
  const objectives: QuestDetail['objectives'] = hasNeeds
    ? {
        kill: await Promise.all(
          R('kill').map(async (r) => {
            const mid = Number(r.ref);
            let collect = null;
            if (Number(r.extra) > 0) {
              const drop = R('kill_item').find((k) => Number(k.ref) === Number(r.extra) && Number(k.extra) === mid);
              collect = {
                id: Number(r.extra),
                item: itemRef(items.get(Number(r.extra))),
                amount: Number(drop?.amount ?? 0),
                prob: drop && drop.prob !== null ? Number(drop.prob) : null,
              };
            }
            return { monster: await repo.recordRef(monL ?? -1, mid, monNames.get(mid) ?? null), amount: Number(r.amount ?? 0), where: await repo.where(spawns.get(mid), 2), collect };
          })
        ),
        wantItem: R('want_item').map(mat),
        pkItem: R('pk_item').map(mat),
        premItem: R('prem_item').map(mat),
        given: R('given').map(mat),
        contrib: await Promise.all(R('contrib').map((r) => repo.recordRef(monL ?? -1, Number(r.ref), monNames.get(Number(r.ref)) ?? null))),
      }
    : null;

  // recompensas: variante → nível → grupo, na ordem em que aparecem
  const byVariant = new Map<string, Map<number, Map<number, RefRow[]>>>();
  for (const r of R('award')) {
    const v = r.variant ?? 'base';
    if (!byVariant.has(v)) byVariant.set(v, new Map());
    const tiers = byVariant.get(v)!;
    const tier = Number(r.extra ?? 0);
    if (!tiers.has(tier)) tiers.set(tier, new Map());
    const pools = tiers.get(tier)!;
    const pool = Number(r.pool ?? 0);
    if (!pools.has(pool)) pools.set(pool, []);
    pools.get(pool)!.push(r);
  }
  const groups: NonNullable<QuestDetail['rewards']>['groups'] = [];
  for (const [variant, tiers] of byVariant) {
    for (const [tier, pools] of tiers) {
      groups.push({
        variant,
        tier,
        tierCount: tiers.size,
        pools: [...pools].map(([pool, rs]) => ({
          pool,
          random: Number(rs[0].rnd) === 1,
          rows: rs.map((r) => ({ ...mat(r), prob: r.prob === null ? null : Number(r.prob) })),
        })),
      });
    }
  }
  const num = (k: string) => Number(t[k] ?? 0);
  const hasRewards = num('gold') || num('exp') || num('sp') || num('rep') || groups.length || R('title').length || R('pq_award').length;

  const talkObj = parseJson<Record<string, { text?: string; options?: { text?: string }[] }[]>>(t.talk, {});
  const props = parseJson<Record<string, unknown>>(t.props, {});

  return {
    quest: {
      id,
      name: String(t.name ?? ''),
      plainName: String(t.name_plain ?? ''),
      lvlMin: num('lvl_min'),
      lvlMax: num('lvl_max'),
      timeLimit: num('time_limit'),
      type: num('type'),
      parent: num('parent'),
    },
    chain,
    overview: {
      givers: await npcWhere(givers),
      starterItems: [...starterItems.values()].map((it) => itemRef(it)!),
      takers: await npcWhere(takers),
      follows: before.map(questRef),
      requires: R('prem_task').map(questOrId),
      excludes: R('mutex_task').map(questOrId),
      next: R('next').map(questOrId),
      unlocks: { total: unlocks.length, rows: unlocks.slice(0, 30).map(questRef) },
    },
    objectives,
    rewards: hasRewards
      ? { exp: num('exp'), sp: num('sp'), gold: num('gold'), rep: num('rep'), groups, pqAward: R('pq_award').map(mat), titles: R('title').map((r) => Number(r.ref)) }
      : null,
    subquests: children.map((c) => ({ quest: questRef(c), subCount: Number(c.sub_count) })),
    texts: { descr: textOrNull(t.descr), okText: textOrNull(t.ok_text), noText: textOrNull(t.no_text), tribute: textOrNull(t.tribute) },
    talk:
      talkObj && typeof talkObj === 'object' && !Array.isArray(talkObj)
        ? Object.entries(talkObj).map(([kind, windows]) => ({
            kind,
            windows: (Array.isArray(windows) ? windows : []).map((w) => ({
              text: String(w?.text ?? ''),
              options: (Array.isArray(w?.options) ? w.options : []).map((o) => String(o?.text ?? '')).filter((x) => x !== ''),
            })),
          }))
        : [],
    props: props && typeof props === 'object' && !Array.isArray(props) ? Object.entries(props).map(([key, v]) => ({ key, value: typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v) })) : [],
  };
}

