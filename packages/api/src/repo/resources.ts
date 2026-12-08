import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { num, positiveInt } from '../domain/record.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, QuestRef, RecordRef, Where } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import { fieldsTable, type FieldsTable } from './fields.js';
import { itemRef } from './item.js';
import { PER_PAGE } from './items.js';
import { locations, type Locations } from './locations.js';
import { whereColumn } from './monsters.js';
import type { DatasetRepo } from './repo.js';
import { likePattern } from './search.js';

export type ResourceQuery = { q?: string; t?: string; all?: boolean; page: number; sort?: string; dir: 'asc' | 'desc' };
export type ResourceRow = {
  id: number;
  name: string;
  level: number;
  icon: number;
  tool: { id: number; item: ItemRef | null } | null;
  yields: { id: number; item: ItemRef | null }[];
  moreYields: number;
  where: Where;
};

/** Lista de recursos (porte de site/pages/mines.php); `q` procura no nome do recurso ou do item que ele rende. */
export async function resourcePage(repo: DatasetRepo, q: ResourceQuery) {
  const mineL = (await repo.listIdx('MINE_ESSENCE')) ?? -1;
  const where: string[] = [];
  const args: unknown[] = [];
  if (!q.all) where.push('EXISTS (SELECT 1 FROM spawn s WHERE s.tid = m.id)', "m.name <> ''");
  if (q.t) {
    where.push('m.type_name = ?');
    args.push(q.t);
  }
  const name = (q.q ?? '').trim();
  if (name !== '') {
    where.push("(m.name LIKE ? OR EXISTS (SELECT 1 FROM xref y JOIN item i ON i.id = y.target WHERE y.rel = 'mine' AND y.src_id = m.id AND i.name LIKE ?))");
    args.push(likePattern(name), likePattern(name));
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM mine m ${w}`, args))?.n ?? 0);
  // mineL vem do banco (inteiro), não do usuário
  const cols: Record<string, SortColumn> = {
    name: sortName('m.name'),
    lv: { sql: 'm.level', blank: 'm.level = 0', numeric: true },
    tool: { sql: '(SELECT i.name FROM item i WHERE i.id = m.tool)', blank: 'm.tool <= 0' },
    yields: {
      sql: `(SELECT i.name FROM xref y JOIN item i ON i.id = y.target WHERE y.src_list = ${Math.trunc(mineL)} AND y.src_id = m.id AND y.rel = 'mine'
                                       GROUP BY y.target, i.name ORDER BY SUM(y.prob) DESC, y.target LIMIT 1)`,
      blank: `NOT EXISTS (SELECT 1 FROM xref y WHERE y.src_list = ${Math.trunc(mineL)} AND y.src_id = m.id AND y.rel = 'mine')`,
    },
    where: whereColumn('m'),
    id: { sql: 'm.id', numeric: true },
  };
  const order = orderBy(cols, q.sort, q.dir, 'm.level = 0, m.level, m.name, m.id', "m.name = '', m.name, m.id", (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; level: number; tool: number }>(
    repo.pool,
    `SELECT m.* FROM mine m ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  const ids = found.map((r) => Number(r.id));
  const yields = new Map<number, number[]>();
  if (ids.length) {
    for (const y of await rows<{ src_id: number; target: number }>(
      repo.pool,
      `SELECT src_id, target, SUM(prob) prob FROM xref WHERE rel = 'mine' AND src_id IN (${inPlaceholders(ids.length)}) GROUP BY src_id, target ORDER BY prob DESC, target`,
      ids
    )) {
      const s = Number(y.src_id);
      if (!yields.has(s)) yields.set(s, []);
      yields.get(s)!.push(Number(y.target));
    }
  }
  const items = await repo.itemsById([...found.map((r) => Number(r.tool)).filter((t) => t > 0), ...[...yields.values()].flat()]);
  const spawns = await repo.spawnSummary(ids);
  return {
    rows: await Promise.all(
      found.map(async (r): Promise<ResourceRow> => {
        const id = Number(r.id);
        const ys = yields.get(id) ?? [];
        const tool = Number(r.tool);
        const top = ys.length ? items.get(ys[0]) : undefined;
        return {
          id,
          name: r.name ?? '',
          level: Number(r.level),
          icon: top ? top.icon : -1,
          tool: tool > 0 ? { id: tool, item: itemRef(items.get(tool)) } : null,
          yields: ys.slice(0, 3).map((t) => ({ id: t, item: itemRef(items.get(t)) })),
          moreYields: Math.max(0, ys.length - 3),
          where: await repo.where(spawns.get(id), 2),
        };
      })
    ),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}

export async function resourceTypes(repo: DatasetRepo) {
  return (
    await rows<{ type_name: string; n: number }>(
      repo.pool,
      "SELECT type_name, COUNT(*) n FROM mine WHERE type_name IS NOT NULL AND type_name <> '' AND type_name NOT LIKE 'N/A%' GROUP BY type_name ORDER BY type_name"
    )
  ).map((r) => ({ name: r.type_name, count: Number(r.n) }));
}

export type ResourceDetail = {
  resource: { id: number; name: string; typeName: string | null; icon: number; list: number };
  where: Where;
  stats: {
    level: number | null;
    requiredLevel: number | null;
    gatherTime: { min: number; max: number } | null;
    perGather: { num: number; prob: number }[];
    exp: number | null;
    spirit: number | null;
    gatherersAtOnce: number | null;
    permanent: boolean | null;
    action: string | null;
  };
  tool: { id: number; item: ItemRef | null } | null;
  yields: { id: number; item: ItemRef | null; prob: number }[];
  summons: { monster: RecordRef; num: number; prob: number | null }[];
  leftBy: { monster: RecordRef; amount: number; prob: number | null }[];
  quests: { total: number; rows: QuestRef[] };
  locations: Locations;
  fields: FieldsTable;
};

/** A página do recurso (porte de site/pages/mine.php), em dados. */
export async function resourceDetail(repo: DatasetRepo, id: number): Promise<ResourceDetail> {
  const mineL = await repo.listIdx('MINE_ESSENCE');
  const rec = mineL === null ? null : await repo.record(mineL, id);
  if (!rec || mineL === null) throw new NotFoundError('resource', String(id));
  const v = rec.values;
  const f = (k: string) => num(v.get(k));
  const sum = await first<{ type_name: string | null }>(repo.pool, 'SELECT type_name FROM mine WHERE id = ?', [id]);
  const monL = await repo.listIdx('MONSTER_ESSENCE');

  const yields = await rows<{ target: number; prob: number }>(
    repo.pool,
    "SELECT target, SUM(prob) prob FROM xref WHERE rel = 'mine' AND src_list = ? AND src_id = ? GROUP BY target ORDER BY prob DESC",
    [mineL, id]
  );
  const tool = positiveInt(v.get('id_equipment_required'));
  const items = await repo.itemsById([...yields.map((r) => Number(r.target)), ...(tool !== null ? [tool] : [])]);

  const perGather: { num: number; prob: number }[] = [];
  for (const i of [1, 2]) if (Math.trunc(f(`num${i}`)) > 0 && f(`probability${i}`) > 0) perGather.push({ num: Math.trunc(f(`num${i}`)), prob: f(`probability${i}`) });

  const spawned: { id: number; num: number; prob: number | null }[] = [];
  for (const [k, val] of v) {
    const m = /^npcgen_(\d+)_id_monster$/.exec(k);
    if (m && val.int && val.value > 0) {
      const p = v.get(`npcgen_${m[1]}_prop`);
      spawned.push({ id: val.value, num: Math.trunc(f(`npcgen_${m[1]}_num`)), prob: p && p.value !== null ? num(p) : null });
    }
  }
  const monNames = await repo.names(monL, spawned.map((s) => s.id));

  // quests: coletar (tasks.data) e as citadas no próprio recurso
  const questIds = (await rows<{ task: number }>(repo.pool, "SELECT task FROM task_ref WHERE kind = 'event_mine' AND ref = ?", [id])).map((r) => Number(r.task));
  for (const [k, val] of v) if (val.int && val.value > 0 && /^tasks_data_\d+_task_(in|out|gather)$/.test(k)) questIds.push(val.value);
  const tasks = await repo.tasksById(questIds);

  const leftBy = await rows<{ id: number; name: string; amount: number | null; prob: number | null }>(
    repo.pool,
    `SELECT x.src_id id, r.name, MAX(x.amount) amount, MAX(x.prob) prob FROM xref x JOIN el_record r ON r.list = x.src_list AND r.id = x.src_id
     WHERE x.rel = 'monster_mine' AND x.target = ? GROUP BY x.src_id, r.name LIMIT 50`,
    [id]
  );
  const timeMax = f('time_max');
  const gatherName = String(v.get('gather_name')?.value ?? '').trim();
  const top = yields.length ? items.get(Number(yields[0].target)) : undefined;
  const spawns = await repo.spawnSummary([id]);
  const permanent = v.get('permenent');

  return {
    resource: { id, name: rec.name, typeName: sum?.type_name && !sum.type_name.startsWith('N/A') ? sum.type_name : null, icon: top ? top.icon : -1, list: mineL },
    where: await repo.where(spawns.get(id), 2),
    stats: {
      level: f('level') || null,
      requiredLevel: f('level_required') || null,
      gatherTime: timeMax ? { min: Math.trunc(f('time_min')), max: Math.trunc(timeMax) } : null,
      perGather,
      exp: f('exp') || null,
      spirit: f('skillpoint') || null,
      gatherersAtOnce: Math.trunc(f('max_gatherer')) > 1 ? Math.trunc(f('max_gatherer')) : null,
      permanent: permanent ? num(permanent) !== 0 : null,
      action: gatherName || null,
    },
    tool: tool === null ? null : { id: tool, item: itemRef(items.get(tool)) },
    yields: yields.map((r) => ({ id: Number(r.target), item: itemRef(items.get(Number(r.target))), prob: Number(r.prob) })),
    summons: await Promise.all(spawned.map(async (s) => ({ monster: await repo.recordRef(monL ?? -1, s.id, monNames.get(s.id) ?? null), num: s.num, prob: s.prob }))),
    leftBy: await Promise.all(
      leftBy.map(async (m) => ({
        monster: await repo.recordRef(monL ?? -1, Number(m.id), m.name),
        amount: Number(m.amount ?? 0),
        prob: m.prob === null ? null : Number(m.prob),
      }))
    ),
    quests: { total: tasks.size, rows: [...tasks.values()].sort((a, b) => a.id - b.id).map((t) => ({ id: t.id, name: t.name, lvlMin: t.lvlMin, lvlMax: t.lvlMax })) },
    locations: await locations(repo, id),
    fields: await fieldsTable(repo, mineL, v),
  };
}
