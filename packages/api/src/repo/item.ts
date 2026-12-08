import { addonLayout } from '../domain/addons.js';
import { classesOfMask } from '../domain/classes.js';
import { sumDrops } from '../domain/drops.js';
import { num, positiveInt, type FieldValue } from '../domain/record.js';
import { itemStats } from '../domain/stats.js';
import type { z } from 'zod';
import { AddonsSchema, ItemDetailSchema, SetSchema } from '../routes/detail.schemas.js';
import { suiteLayout } from '../domain/suite.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, QuestRef, RecordRef } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import { fieldsTable } from './fields.js';
import { plainQuestName, type DatasetRepo, type ItemRow } from './repo.js';

const LIMIT = 300;

type XrefRow = { rel: string; src_list: number; src_id: number; field: string | null; amount: number | null; prob: number | null; target: number };

export type AddonsWithText = z.infer<typeof AddonsSchema>;
export type SetInfo = z.infer<typeof SetSchema>;
export type ItemDetail = z.infer<typeof ItemDetailSchema>;
type Mat = { id: number; item: ItemRef | null; amount: number };
type QuestUseKind = ItemDetail['questUses']['rows'][number]['kind'];
type QuestRewardKind = ItemDetail['questRewards']['rows'][number]['kind'];

const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const uniq = (ids: number[]) => [...new Set(ids)];
export const itemRef = (it: ItemRow | undefined): ItemRef | null => (it ? { id: it.id, name: it.name, icon: it.icon, color: it.color } : null);

/** Addons com os textos do cliente; a descrição da própria pedra vale por slot; chance 0 vira null. */
export async function addonsWithText(repo: DatasetRepo, v: Map<string, FieldValue>, withRefine: boolean): Promise<AddonsWithText | null> {
  const layout = addonLayout(v, withRefine);
  if (!layout) return null;
  const texts = await repo.addonTexts(layout.ids);
  return {
    addonList: await repo.listIdx('EQUIPMENT_ADDON'),
    counts: layout.counts,
    groups: layout.groups.map((g) => ({
      kind: g.kind,
      uniqueProb: g.uniqueProb,
      entries: g.entries.map((e) => ({ id: e.id, text: texts.get(e.id) ?? null, prob: e.prob !== null && e.prob > 0 ? e.prob : null })),
    })),
    singles: layout.singles.map((s) => ({ field: s.field, slot: s.slot, id: s.id, text: s.descText ?? texts.get(s.id) ?? null })),
  };
}

/** Peças e bônus de um Conjunto (registro de SUITE_ESSENCE). */
export async function setInfo(repo: DatasetRepo, set: RecordRef, v: Map<string, FieldValue>): Promise<SetInfo | null> {
  const layout = suiteLayout(v);
  if (!layout) return null;
  const items = await repo.itemsById(layout.pieces);
  const texts = await repo.addonTexts(layout.bonus.flatMap((b) => b.addonIds));
  return {
    set,
    addonList: await repo.listIdx('EQUIPMENT_ADDON'),
    pieces: layout.pieces.map((id) => ({ id, item: itemRef(items.get(id)) })),
    bonus: layout.bonus.map((b) => ({ pieces: b.pieces, addons: b.addonIds.map((id) => ({ id, text: texts.get(id) ?? null })) })),
  };
}

/** NPCs cujo serviço `field` aponta para os serviços dados: serviço → (npc id → nome). */
async function npcsForServices(repo: DatasetRepo, field: string, serviceIds: number[]): Promise<Map<number, Map<number, string>>> {
  const out = new Map<number, Map<number, string>>();
  const want = uniq(serviceIds);
  if (want.length === 0) return out;
  for (const r of await rows<{ target: number; src_id: number; name: string }>(
    repo.pool,
    `SELECT x.target, x.src_id, r.name FROM xref x JOIN el_record r ON r.list = x.src_list AND r.id = x.src_id
     WHERE x.rel = 'npc_service' AND x.field = ? AND x.target IN (${inPlaceholders(want.length)})`,
    [field, ...want]
  )) {
    const t = Number(r.target);
    if (!out.has(t)) out.set(t, new Map());
    out.get(t)!.set(Number(r.src_id), r.name);
  }
  return out;
}

/** O detalhe completo de um Item (porte de site/pages/item.php), em dados. */
export async function itemDetail(repo: DatasetRepo, id: number): Promise<ItemDetail> {
  const it = await first<Record<string, unknown>>(repo.pool, 'SELECT * FROM item WHERE id = ?', [id]);
  if (!it) throw new NotFoundError('item', String(id));
  const lists = await repo.lists();
  const li = Number(it.list);
  const rec = await repo.record(li, id);
  const v = rec?.values ?? new Map<string, FieldValue>();
  const L = {
    monster: await repo.listIdx('MONSTER_ESSENCE'),
    mine: await repo.listIdx('MINE_ESSENCE'),
    recipe: await repo.listIdx('RECIPE_ESSENCE'),
    sell: await repo.listIdx('NPC_SELL_SERVICE'),
    npc: await repo.listIdx('NPC_ESSENCE'),
    suite: await repo.listIdx('SUITE_ESSENCE'),
    addon: await repo.listIdx('EQUIPMENT_ADDON'),
  };

  const types = new Map<string, string>();
  for (const t of await rows<{ kind: string; name: string }>(
    repo.pool,
    "SELECT kind, name FROM type_name WHERE list = ? AND ((kind = 'major' AND id = ?) OR (kind = 'sub' AND id = ?))",
    [li, it.major ?? -1, it.sub ?? -1]
  )) {
    types.set(t.kind, t.name);
  }

  const rels = ['drop', 'mine', 'mine_tool', 'recipe_out', 'recipe_in', 'recipe_upgrade', 'sell', 'decompose'];
  const x = new Map<string, XrefRow[]>(rels.map((r) => [r, []]));
  for (const r of await rows<XrefRow>(
    repo.pool,
    `SELECT rel, src_list, src_id, field, amount, prob, target FROM xref WHERE target = ? AND rel IN (${inPlaceholders(rels.length)})`,
    [id, ...rels]
  )) {
    x.get(r.rel)!.push(r);
  }
  const X = (rel: string) => x.get(rel)!;

  // receitas que fazem este item, com materiais e NPCs; e as que o usam
  const makeRecipes = uniq(X('recipe_out').map((r) => Number(r.src_id)));
  const usedIn = uniq([...X('recipe_in'), ...X('recipe_upgrade')].map((r) => Number(r.src_id)));
  const allRecipes = uniq([...makeRecipes, ...usedIn]);
  const recipeRecs = await repo.records(L.recipe, allRecipes);
  const recipeIn = new Map<number, XrefRow[]>();
  const recipeOut = new Map<number, XrefRow[]>();
  if (allRecipes.length && L.recipe !== null) {
    for (const r of await rows<XrefRow>(
      repo.pool,
      `SELECT rel, target, src_id, amount, prob FROM xref WHERE src_list = ? AND src_id IN (${inPlaceholders(allRecipes.length)})
       AND rel IN ('recipe_in', 'recipe_out', 'recipe_upgrade')`,
      [L.recipe, ...allRecipes]
    )) {
      const m = r.rel === 'recipe_out' ? recipeOut : recipeIn;
      const sid = Number(r.src_id);
      if (!m.has(sid)) m.set(sid, []);
      m.get(sid)!.push(r);
    }
  }
  const recipeNpcs = new Map<number, Map<number, string>>();
  if (makeRecipes.length) {
    const svc = new Map<number, number[]>();
    for (const r of await rows<{ target: number; src_id: number }>(
      repo.pool,
      `SELECT target, src_id FROM xref WHERE rel = 'make_recipe' AND target IN (${inPlaceholders(makeRecipes.length)})`,
      makeRecipes
    )) {
      const t = Number(r.target);
      if (!svc.has(t)) svc.set(t, []);
      svc.get(t)!.push(Number(r.src_id));
    }
    const bySvc = await npcsForServices(repo, 'id_make_service', [...svc.values()].flat());
    for (const [rid, sids] of svc) {
      for (const sid of sids) {
        for (const [nid, name] of bySvc.get(sid) ?? []) {
          if (!recipeNpcs.has(rid)) recipeNpcs.set(rid, new Map());
          recipeNpcs.get(rid)!.set(nid, name);
        }
      }
    }
  }

  // lojas
  const sellSvc = uniq(X('sell').map((r) => Number(r.src_id)));
  const sellNames = await repo.names(L.sell, sellSvc);
  const sellNpcs = await npcsForServices(repo, 'id_sell_service', sellSvc);

  // decomposição (os dois sentidos)
  const decompInto = await rows<{ target: number; amount: number }>(
    repo.pool,
    "SELECT target, amount FROM xref WHERE rel = 'decompose' AND src_list = ? AND src_id = ?",
    [li, id]
  );

  const need: number[] = [];
  for (const rs of recipeIn.values()) for (const r of rs) need.push(Number(r.target));
  for (const rs of recipeOut.values()) for (const r of rs) need.push(Number(r.target));
  for (const r of X('decompose')) need.push(Number(r.src_id));
  for (const r of decompInto) need.push(Number(r.target));
  const items = await repo.itemsById(need);

  // quests que dão ou pedem este item
  const questRows = await rows<{ task: number; kind: string; amount: number | null; prob: number | null; rnd: number | null; extra: number | null; name: string; lvl_min: number; lvl_max: number }>(
    repo.pool,
    `SELECT r.task, r.kind, r.amount, r.prob, r.rnd, r.extra, t.name, t.lvl_min, t.lvl_max
     FROM task_ref r JOIN task t ON t.id = r.task
     WHERE r.ref = ? AND r.kind IN ('award', 'pq_award', 'award_fail', 'want_item', 'prem_item', 'given', 'kill_item', 'pk_item')
     ORDER BY t.lvl_min, t.id LIMIT 3000`,
    [id]
  );
  const rewards = new Map<string, (typeof questRows)[number]>();
  const uses = new Map<string, (typeof questRows)[number]>();
  for (const r of questRows) {
    const key = `${r.task}|${r.kind}|${r.amount}|${r.extra}`;
    const m = ['award', 'pq_award', 'award_fail'].includes(r.kind) ? rewards : uses;
    if (!m.has(key)) m.set(key, r);
  }
  const questRef = (r: (typeof questRows)[number]): QuestRef => ({
    id: Number(r.task),
    name: plainQuestName(r.name),
    lvlMin: Number(r.lvl_min),
    lvlMax: Number(r.lvl_max),
  });
  const killExtras = [...uses.values()].filter((r) => r.kind === 'kill_item').map((r) => Number(r.extra));
  const questMonsters = await repo.names(L.monster, killExtras);

  // um monstro pode ter o item em vários slots de drop: as chances somam
  const drops = sumDrops(X('drop').map((r) => ({ srcList: Number(r.src_list), srcId: Number(r.src_id), prob: Number(r.prob ?? 0) })));
  const dropTop = drops.slice(0, LIMIT);
  const monsters = await repo.records(L.monster, dropTop.map((r) => r.srcId));
  const mineRows = [...X('mine'), ...X('mine_tool')];
  const mines = await repo.records(L.mine, mineRows.map((r) => Number(r.src_id)));
  const npcIdsHere = [...[...recipeNpcs.values()].flatMap((m) => [...m.keys()]), ...[...sellNpcs.values()].flatMap((m) => [...m.keys()])];
  const spawns = await repo.spawnSummary([...dropTop.map((r) => r.srcId), ...mineRows.map((r) => Number(r.src_id)), ...npcIdsHere]);

  // conjuntos e quests iniciadas
  const sets: SetInfo[] = [];
  for (const s of await rows<{ src_list: number; src_id: number }>(repo.pool, "SELECT DISTINCT src_list, src_id FROM xref WHERE rel = 'suite' AND target = ?", [id])) {
    const sr = await repo.record(Number(s.src_list), Number(s.src_id));
    if (!sr) continue;
    const info = await setInfo(repo, await repo.recordRef(Number(s.src_list), Number(s.src_id), sr.name), sr.values);
    if (info) sets.push(info);
  }
  const starts = new Map<number, number | null>();
  for (const r of await rows<{ target: number; prob: number | null }>(
    repo.pool,
    "SELECT target, prob FROM xref WHERE rel = 'item_task' AND src_list = ? AND src_id = ?",
    [li, id]
  )) {
    if (!starts.has(Number(r.target))) starts.set(Number(r.target), n(r.prob));
  }
  const startTasks = await repo.tasksById([...starts.keys()].slice(0, 40));

  // stats, addons e refino
  let subType: { attackSpeed: number; attackShortRange: number } | null = null;
  const subId = positiveInt(v.get('id_sub_type'));
  const subList = await repo.listIdx('WEAPON_SUB_TYPE');
  if (subId !== null && subList !== null) {
    const s = await repo.record(subList, subId);
    if (s) subType = { attackSpeed: num(s.values.get('attack_speed')), attackShortRange: num(s.values.get('attack_short_range')) };
  }
  const stats = itemStats(v, subType);
  let refine: ItemDetail['refine'] = null;
  const refineId = positiveInt(v.get('levelup_addon'));
  if (refineId !== null && (await repo.caps()).refineColumn) {
    const r = await first<{ text: string | null; refine: string | null }>(repo.pool, 'SELECT text, refine FROM addon WHERE id = ?', [refineId]);
    const levels = r?.refine ? (JSON.parse(r.refine) as string[]) : null;
    if (levels && levels.length) refine = { addon: { id: refineId, text: r!.text }, levels };
  }

  const where = (tid: number, max: number) => repo.where(spawns.get(tid), max);
  const ref = (list: number | null, rid: number, name: string | null | undefined) => repo.recordRef(list ?? -1, rid, name ?? null);
  const mat = (r: { target?: number; src_id?: number; amount: number | null }, key: 'target' | 'src_id'): Mat => {
    const mid = Number(r[key]);
    return { id: mid, item: itemRef(items.get(mid)), amount: Number(r.amount ?? 0) };
  };
  const classMask = v.get('character_combo_id');
  const listInfo = lists.get(li);

  return {
    item: {
      id,
      name: String(it.name ?? ''),
      icon: Number(it.icon),
      color: Number(it.color),
      list: { idx: li, name: listInfo?.name ?? '', label: listInfo?.label ?? '' },
      group: it.grp === null || it.grp === undefined ? null : String(it.grp),
      major: n(it.major),
      majorName: types.get('major') ?? null,
      sub: n(it.sub),
      subName: types.get('sub') ?? null,
      reqLevel: n(it.req_level),
      grade: n(it.grade),
      price: n(it.price),
      shopPrice: n(it.shop_price),
      pile: Number(it.pile ?? 0),
      descr: (it.descr as string | null) || null,
    },
    classes: classMask && classMask.value !== null ? classesOfMask(Math.trunc(num(classMask)), (await repo.classIds()).map((c) => c.id)) : null,
    sets,
    startsQuests: {
      total: starts.size,
      rows: [...starts].slice(0, 40).map(([qid, prob]) => {
        const t = startTasks.get(qid);
        return { id: qid, quest: t ? { id: t.id, name: t.name, lvlMin: t.lvlMin, lvlMax: t.lvlMax } : null, prob };
      }),
    },
    stats: stats.stats.length || stats.requirements.length || stats.sockets.length ? stats : null,
    addons: await addonsWithText(repo, v, false),
    refine,
    questRewards: {
      total: rewards.size,
      rows: [...rewards.values()].slice(0, LIMIT).map((r) => ({
        quest: questRef(r),
        kind: r.kind as QuestRewardKind,
        amount: Number(r.amount ?? 0),
        prob: Number(r.rnd) === 1 && r.prob !== null ? Number(r.prob) : null,
      })),
    },
    questUses: {
      total: uses.size,
      rows: await Promise.all(
        [...uses.values()].slice(0, LIMIT).map(async (r) => ({
          quest: questRef(r),
          kind: r.kind as QuestUseKind,
          amount: Number(r.amount ?? 0),
          monster: r.kind === 'kill_item' && Number(r.extra) > 0 ? await ref(L.monster, Number(r.extra), questMonsters.get(Number(r.extra))) : null,
          prob: n(r.prob),
        }))
      ),
    },
    droppedBy: {
      total: drops.length,
      rows: await Promise.all(
        dropTop.map(async (r) => {
          const m = monsters.get(r.srcId);
          const level = m?.values.get('level');
          return {
            monster: await ref(r.srcList, r.srcId, m?.name),
            level: level && level.value !== null ? num(level) : null,
            prob: r.prob,
            where: await where(r.srcId, 2),
          };
        })
      ),
    },
    harvestedFrom: {
      rows: await Promise.all(
        X('mine').map(async (r) => {
          const m = mines.get(Number(r.src_id));
          const level = m?.values.get('level');
          return {
            resource: await ref(Number(r.src_list), Number(r.src_id), m?.name),
            level: level && level.value !== null ? num(level) : null,
            prob: n(r.prob),
            where: await where(Number(r.src_id), 2),
          };
        })
      ),
    },
    craftedWith: await Promise.all(
      makeRecipes.map(async (rid) => {
        const rr = recipeRecs.get(rid);
        const out = (recipeOut.get(rid) ?? []).find((o) => Number(o.target) === id && o.prob !== null && Number(o.prob) < 1);
        const npcs = [...(recipeNpcs.get(rid) ?? new Map<number, string>())];
        const fee = rr ? num(rr.values.get('price')) : 0;
        return {
          recipe: await ref(L.recipe, rid, rr?.name),
          prob: out ? Number(out.prob) : null,
          materials: (recipeIn.get(rid) ?? []).map((m) => mat(m, 'target')),
          fee: fee ? Math.trunc(fee) : null,
          npcs: {
            total: npcs.length,
            rows: await Promise.all(npcs.slice(0, 12).map(async ([nid, name]) => ({ npc: await ref(L.npc, nid, name), where: await where(nid, 1) }))),
          },
        };
      })
    ),
    usedIn: {
      total: usedIn.length,
      rows: await Promise.all(
        usedIn.slice(0, LIMIT).map(async (rid) => ({
          recipe: await ref(L.recipe, rid, recipeRecs.get(rid)?.name),
          makes: (recipeOut.get(rid) ?? []).map((o) => ({ id: Number(o.target), item: itemRef(items.get(Number(o.target))) })),
          needed: (recipeIn.get(rid) ?? []).filter((m) => Number(m.target) === id).reduce((s, m) => s + Number(m.amount ?? 0), 0),
        }))
      ),
    },
    soldBy: await Promise.all(
      sellSvc.map(async (sid) => ({
        shop: await ref(L.sell, sid, sellNames.get(sid)),
        npcs: await Promise.all(
          [...(sellNpcs.get(sid) ?? new Map<number, string>())].slice(0, 20).map(async ([nid, name]) => ({ npc: await ref(L.npc, nid, name), where: await where(nid, 1) }))
        ),
      }))
    ),
    decomposesInto: decompInto.map((r) => mat(r, 'target')),
    obtainedByDecomposing: { total: X('decompose').length, rows: X('decompose').slice(0, 200).map((r) => mat(r, 'src_id')) },
    toolFor: await Promise.all(X('mine_tool').map((r) => ref(Number(r.src_list), Number(r.src_id), mines.get(Number(r.src_id))?.name))),
    fields: rec ? await fieldsTable(repo, li, v) : { listName: listInfo?.name ?? '', total: 0, addonList: L.addon, rows: [] },
  };
}
