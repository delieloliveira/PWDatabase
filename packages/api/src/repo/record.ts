import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, RecordRef } from '../routes/schemas.js';
import { first, rows } from './db.js';
import { fieldsTable, type FieldsTable } from './fields.js';
import { addonsWithText, itemRef, setInfo, type AddonsWithText, type SetInfo } from './item.js';
import type { DatasetRepo } from './repo.js';

export type Relation = 'drop' | 'mine' | 'recipe_out' | 'recipe_in' | 'sell' | 'decompose';
export type RecordPage =
  | { redirect: { kind: 'item' | 'monster' | 'npc' | 'recipe' | 'resource'; id: number } }
  | {
      record: RecordRef & { listLabel: string };
      addonText: { type: number; text: string | null } | null;
      addons: AddonsWithText | null;
      set: SetInfo | null;
      relations: { rel: Relation; rows: { id: number; item: ItemRef | null; amount: number; prob: number | null }[] }[];
      fields: FieldsTable;
    };

const OWN_PAGE: Record<string, 'monster' | 'npc' | 'recipe' | 'resource'> = {
  MONSTER_ESSENCE: 'monster',
  NPC_ESSENCE: 'npc',
  RECIPE_ESSENCE: 'recipe',
  MINE_ESSENCE: 'resource',
};

/** Qualquer registro do elements.data mostrado de forma genérica (porte de site/pages/rec.php). */
export async function recordPage(repo: DatasetRepo, l: number, id: number): Promise<RecordPage> {
  const info = (await repo.lists()).get(l);
  if (!info) throw new NotFoundError('list', String(l));
  if (info.isItem && (await first(repo.pool, 'SELECT 1 FROM item WHERE id = ?', [id]))) return { redirect: { kind: 'item', id } };
  if (OWN_PAGE[info.name]) return { redirect: { kind: OWN_PAGE[info.name], id } };

  const rec = await repo.record(l, id);
  if (!rec) throw new NotFoundError('record', `${l}/${id}`);

  let addonText: { type: number; text: string | null } | null = null;
  if (info.name === 'EQUIPMENT_ADDON' && (await repo.caps()).addonTable) {
    const a = await first<{ type: number; text: string | null }>(repo.pool, 'SELECT type, text FROM addon WHERE id = ?', [id]);
    if (a) addonText = { type: Number(a.type), text: a.text };
  }

  const out = await rows<{ rel: Relation; target: number; amount: number | null; prob: number | null }>(
    repo.pool,
    `SELECT rel, target, field, amount, prob FROM xref WHERE src_list = ? AND src_id = ?
     AND rel IN ('drop', 'mine', 'recipe_out', 'recipe_in', 'sell', 'decompose') ORDER BY rel, prob DESC`,
    [l, id]
  );
  const items = await repo.itemsById(out.map((r) => Number(r.target)));
  const byRel = new Map<Relation, { id: number; item: ItemRef | null; amount: number; prob: number | null }[]>();
  for (const r of out) {
    if (!byRel.has(r.rel)) byRel.set(r.rel, []);
    byRel.get(r.rel)!.push({
      id: Number(r.target),
      item: itemRef(items.get(Number(r.target))),
      amount: Number(r.amount ?? 0),
      prob: r.prob === null ? null : Number(r.prob),
    });
  }

  const ref = await repo.recordRef(l, id, rec.name);
  const isSuite = info.name === 'SUITE_ESSENCE';
  return {
    record: { ...ref, listLabel: info.label },
    addonText,
    addons: info.name === 'EQUIPMENT_ADDON' || isSuite ? null : await addonsWithText(repo, rec.values, true),
    set: isSuite ? await setInfo(repo, ref, rec.values) : null,
    relations: [...byRel].map(([rel, rs]) => ({ rel, rows: rs })),
    fields: await fieldsTable(repo, l, rec.values),
  };
}
