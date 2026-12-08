import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { num, positiveInt } from '../domain/record.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, RecordRef, Where } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import { fieldsTable, type FieldsTable } from './fields.js';
import { itemRef } from './item.js';
import { PER_PAGE } from './items.js';
import { skillNames } from './monsters.js';
import type { DatasetRepo } from './repo.js';
import { likePattern } from './search.js';

export type RecipeQuery = { q?: string; maj?: string; sub?: string; all?: boolean; page: number; sort?: string; dir: 'asc' | 'desc' };
export type RecipeRow = {
  id: number;
  name: string;
  makes: { id: number; item: ItemRef | null }[];
  moreMakes: number;
  num: number;
  majorName: string | null;
  subName: string | null;
  level: number;
  skill: { id: number; name: string | null; level: number } | null;
  price: number;
};

/** Lista de receitas (porte de site/pages/recipes.php); por padrão só as que algum NPC oferece. */
export async function recipePage(repo: DatasetRepo, q: RecipeQuery) {
  const recL = Math.trunc((await repo.listIdx('RECIPE_ESSENCE')) ?? -1);
  const where: string[] = [];
  const args: unknown[] = [];
  if (!q.all) where.push("EXISTS (SELECT 1 FROM xref m WHERE m.rel = 'make_recipe' AND m.target = r.id)");
  if (q.maj) {
    where.push('r.major_name = ?');
    args.push(q.maj);
  }
  if (q.sub) {
    where.push('r.sub_name = ?');
    args.push(q.sub);
  }
  const name = (q.q ?? '').trim();
  if (name !== '') {
    where.push("(r.name LIKE ? OR EXISTS (SELECT 1 FROM xref o JOIN item i ON i.id = o.target WHERE o.rel = 'recipe_out' AND o.src_id = r.id AND i.name LIKE ?))");
    args.push(likePattern(name), likePattern(name));
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM recipe r ${w}`, args))?.n ?? 0);
  const cols: Record<string, SortColumn> = {
    makes: {
      sql: `(SELECT i.name FROM xref o JOIN item i ON i.id = o.target WHERE o.src_list = ${recL} AND o.src_id = r.id AND o.rel = 'recipe_out'
                                    ORDER BY o.field LIMIT 1)`,
      blank: `NOT EXISTS (SELECT 1 FROM xref o WHERE o.src_list = ${recL} AND o.src_id = r.id AND o.rel = 'recipe_out')`,
    },
    name: sortName('r.name'),
    type: { sql: ['r.major_name', 'r.sub_name'], blank: "COALESCE(r.major_name, '') = '' AND COALESCE(r.sub_name, '') = ''" },
    lv: { sql: 'r.level', blank: 'r.level = 0', numeric: true },
    skill: { sql: ['(SELECT k.name FROM skill k WHERE k.id = r.skill)', 'r.skill_level'], blank: 'r.skill <= 0' },
    fee: { sql: 'r.price', blank: 'r.price = 0', numeric: true },
    id: { sql: 'r.id', numeric: true },
  };
  const order = orderBy(cols, q.sort, q.dir, 'r.major_name, r.sub_name, r.level, r.name, r.id', 'r.name, r.id', (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; num: number; major_name: string | null; sub_name: string | null; level: number; skill: number; skill_level: number; price: number }>(
    repo.pool,
    `SELECT r.* FROM recipe r ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  const ids = found.map((r) => Number(r.id));
  const outs = new Map<number, number[]>();
  if (ids.length) {
    for (const o of await rows<{ src_id: number; target: number }>(
      repo.pool,
      `SELECT src_id, target, amount FROM xref WHERE rel = 'recipe_out' AND src_id IN (${inPlaceholders(ids.length)}) ORDER BY src_id, field`,
      ids
    )) {
      const s = Number(o.src_id);
      if (!outs.has(s)) outs.set(s, []);
      outs.get(s)!.push(Number(o.target));
    }
  }
  const items = await repo.itemsById([...outs.values()].flat());
  const skills = await skillNames(repo, found.map((r) => Number(r.skill)).filter((s) => s > 0));
  return {
    rows: found.map((r): RecipeRow => {
      const id = Number(r.id);
      const os = outs.get(id) ?? [];
      const skill = Number(r.skill);
      return {
        id,
        name: r.name ?? '',
        makes: os.slice(0, 2).map((t) => ({ id: t, item: itemRef(items.get(t)) })),
        moreMakes: Math.max(0, os.length - 2),
        num: Number(r.num),
        majorName: r.major_name || null,
        subName: r.sub_name || null,
        level: Number(r.level),
        skill: skill > 0 ? { id: skill, name: skills.get(skill) ?? null, level: Number(r.skill_level) } : null,
        price: Number(r.price),
      };
    }),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}

/** Tipos de receita (major) e, com `maj`, os subtipos dele, para os filtros. */
export async function recipeTypes(repo: DatasetRepo, maj?: string) {
  const majors = (
    await rows<{ major_name: string; n: number }>(
      repo.pool,
      "SELECT major_name, COUNT(*) n FROM recipe WHERE major_name IS NOT NULL AND major_name <> '' GROUP BY major_name ORDER BY major_name"
    )
  ).map((r) => ({ name: r.major_name, count: Number(r.n) }));
  const subs = maj
    ? (
        await rows<{ sub_name: string; n: number }>(
          repo.pool,
          "SELECT sub_name, COUNT(*) n FROM recipe WHERE major_name = ? AND sub_name IS NOT NULL AND sub_name <> '' GROUP BY sub_name ORDER BY sub_name",
          [maj]
        )
      ).map((r) => ({ name: r.sub_name, count: Number(r.n) }))
    : [];
  return { majors, subs };
}

export type RecipeDetail = {
  recipe: { id: number; name: string; majorName: string | null; subName: string | null; icon: number; list: number };
  stats: {
    recipeLevel: number | null;
    skill: { id: number; name: string | null; level: number } | null;
    makesPerCraft: number | null;
    fee: number | null;
    failChance: number | null;
    craftTime: number | null;
    exp: number | null;
    spirit: number | null;
    upgradeRate: number | null;
  };
  makes: { id: number; item: ItemRef | null; amount: number; prob: number | null }[];
  upgrades: { id: number; item: ItemRef | null }[];
  materials: { id: number; item: ItemRef | null; amount: number }[];
  services: RecordRef[];
  npcs: { total: number; rows: { npc: RecordRef; where: Where }[] };
  fields: FieldsTable;
};

/** A página da receita (porte de site/pages/recipe.php), em dados. */
export async function recipeDetail(repo: DatasetRepo, id: number): Promise<RecipeDetail> {
  const recL = await repo.listIdx('RECIPE_ESSENCE');
  const rec = recL === null ? null : await repo.record(recL, id);
  if (!rec || recL === null) throw new NotFoundError('recipe', String(id));
  const v = rec.values;
  const f = (k: string) => num(v.get(k));
  const sum = await first<{ major_name: string | null; sub_name: string | null }>(repo.pool, 'SELECT major_name, sub_name FROM recipe WHERE id = ?', [id]);

  const x = new Map<string, { target: number; amount: number | null; prob: number | null }[]>([
    ['recipe_out', []],
    ['recipe_in', []],
    ['recipe_upgrade', []],
  ]);
  for (const r of await rows<{ rel: string; target: number; amount: number | null; prob: number | null }>(
    repo.pool,
    "SELECT rel, target, amount, prob FROM xref WHERE src_list = ? AND src_id = ? AND rel IN ('recipe_out', 'recipe_in', 'recipe_upgrade')",
    [recL, id]
  )) {
    x.get(r.rel)!.push(r);
  }
  const all = [...x.values()].flat();
  const items = await repo.itemsById(all.map((r) => Number(r.target)));

  // NPCs que criam: receita → serviço de criação → NPCs que usam o serviço
  const svcIds = (await rows<{ src_id: number }>(repo.pool, "SELECT DISTINCT src_id FROM xref WHERE rel = 'make_recipe' AND target = ?", [id])).map((r) => Number(r.src_id));
  const npcs = new Map<number, string>();
  if (svcIds.length) {
    for (const r of await rows<{ target: number; src_id: number; name: string }>(
      repo.pool,
      `SELECT x.target, x.src_id, r.name FROM xref x JOIN el_record r ON r.list = x.src_list AND r.id = x.src_id
       WHERE x.rel = 'npc_service' AND x.field = 'id_make_service' AND x.target IN (${inPlaceholders(svcIds.length)})`,
      svcIds
    )) {
      if (!npcs.has(Number(r.src_id))) npcs.set(Number(r.src_id), r.name);
    }
  }
  const npcL = await repo.listIdx('NPC_ESSENCE');
  const makeL = await repo.listIdx('NPC_MAKE_SERVICE');
  const svcNames = await repo.names(makeL, svcIds);
  const npcList = [...npcs].slice(0, 60);
  const spawns = await repo.spawnSummary(npcList.map(([nid]) => nid));

  const skill = positiveInt(v.get('id_skill'));
  const skillName = skill === null ? null : ((await skillNames(repo, [skill])).get(skill) ?? null);
  const outs = x.get('recipe_out')!;
  const first0 = outs.length ? items.get(Number(outs[0].target)) : undefined;
  const upgrade = x.get('recipe_upgrade')!;

  return {
    recipe: { id, name: rec.name, majorName: sum?.major_name || null, subName: sum?.sub_name || null, icon: first0 ? first0.icon : -1, list: recL },
    stats: {
      recipeLevel: f('recipe_level') || null,
      skill: skill === null ? null : { id: skill, name: skillName, level: Math.trunc(f('skill_level')) },
      makesPerCraft: f('num_to_make') > 1 ? Math.trunc(f('num_to_make')) : null,
      fee: f('price') ? Math.trunc(f('price')) : null,
      failChance: f('fail_probability') > 0 ? f('fail_probability') : null,
      craftTime: f('duration') > 0 ? f('duration') : null,
      exp: f('exp') || null,
      spirit: f('skillpoint') || null,
      upgradeRate: upgrade.length && f('upgrade_rate') > 0 ? f('upgrade_rate') : null,
    },
    makes: outs.map((r) => ({ id: Number(r.target), item: itemRef(items.get(Number(r.target))), amount: Number(r.amount ?? 0), prob: r.prob === null ? null : Number(r.prob) })),
    upgrades: upgrade.map((r) => ({ id: Number(r.target), item: itemRef(items.get(Number(r.target))) })),
    materials: x.get('recipe_in')!.map((r) => ({ id: Number(r.target), item: itemRef(items.get(Number(r.target))), amount: Number(r.amount ?? 0) })),
    services: makeL === null ? [] : await Promise.all([...svcNames].map(([sid, n]) => repo.recordRef(makeL, sid, n))),
    npcs: {
      total: npcs.size,
      rows: await Promise.all(npcList.map(async ([nid, n]) => ({ npc: await repo.recordRef(npcL ?? -1, nid, n), where: await repo.where(spawns.get(nid), 1) }))),
    },
    fields: await fieldsTable(repo, recL, v),
  };
}
