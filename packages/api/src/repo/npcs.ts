import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { positiveInt, type FieldValue } from '../domain/record.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, RecordRef, Where } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import { fieldsTable, type FieldsTable } from './fields.js';
import { itemRef } from './item.js';
import { PER_PAGE } from './items.js';
import { locations, type Locations } from './locations.js';
import { skillNames, whereColumn } from './monsters.js';
import { npcQuests, type QuestList } from './questSections.js';
import type { DatasetRepo } from './repo.js';
import { likePattern } from './search.js';

const COLS: Record<string, SortColumn> = {
  name: sortName('n.name'),
  type: { sql: 'n.type_name', blank: "n.type_name IS NULL OR n.type_name = ''" },
  where: whereColumn('n'),
  id: { sql: 'n.id', numeric: true },
};

export type NpcQuery = { q?: string; m?: string; all?: boolean; page: number; sort?: string; dir: 'asc' | 'desc' };
export type NpcRow = { id: number; name: string; typeName: string | null; where: Where };

/** Lista de NPCs (porte de site/pages/npcs.php): por padrão só os com nome e que estão em algum mapa. */
export async function npcPage(repo: DatasetRepo, q: NpcQuery) {
  const where: string[] = [];
  const args: unknown[] = [];
  const maps = await repo.mapInfo();
  if (q.m && maps.has(q.m)) {
    where.push('EXISTS (SELECT 1 FROM spawn s WHERE s.tid = n.id AND s.map = ?)');
    args.push(q.m);
  } else if (!q.all) where.push('EXISTS (SELECT 1 FROM spawn s WHERE s.tid = n.id)');
  if (!q.all) where.push("n.name <> ''");
  const name = (q.q ?? '').trim();
  if (name !== '') {
    where.push('n.name LIKE ?');
    args.push(likePattern(name));
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM npc n ${w}`, args))?.n ?? 0);
  const order = orderBy(COLS, q.sort, q.dir, 'n.name, n.id', "n.name = '', n.name, n.id", (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; type_name: string | null }>(
    repo.pool,
    `SELECT n.* FROM npc n ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  const spawns = await repo.spawnSummary(found.map((r) => Number(r.id)));
  return {
    rows: await Promise.all(
      found.map(
        async (r): Promise<NpcRow> => ({
          id: Number(r.id),
          name: r.name ?? '',
          typeName: r.type_name || null,
          where: await repo.where(spawns.get(Number(r.id)), 2),
        })
      )
    ),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}

/** Mapas para o filtro de NPCs: o mundo primeiro, depois por nome. */
export async function npcMaps(repo: DatasetRepo) {
  return [...(await repo.mapInfo()).values()]
    .map((m) => ({ path: m.path, name: m.name || m.path }))
    .sort((a, b) => Number(a.path !== 'world') - Number(b.path !== 'world') || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export type ServicePageEntry = { id: number; item?: ItemRef | null; recipe?: RecordRef; makes?: { id: number; item: ItemRef | null }[] };
export type NpcService = {
  field: string;
  /** Nome do serviço tirado do campo (sell, make, task_out…); o web traduz. */
  core: string;
  id: number;
  service: RecordRef | null;
  pages: { n: number; title: string | null; entries: ServicePageEntry[] }[];
  skills: { id: number; name: string | null }[];
};
export type NpcDetail = {
  npc: { id: number; name: string; typeName: string | null; list: number };
  where: Where;
  basedOn: RecordRef | null;
  hello: string | null;
  services: NpcService[];
  quests: { starts: QuestList; completes: QuestList };
  locations: Locations;
  fields: FieldsTable;
};

/** Páginas de mercadorias de um serviço: pages_N_page_title + pages_N_goods_M_id (lojas) ou pages_N_id_goods_M (criação). */
function servicePages(values: Map<string, FieldValue>): { n: number; title: string | null; ids: number[] }[] {
  const pages = new Map<number, { title: string | null; ids: number[] }>();
  const page = (n: number) => {
    if (!pages.has(n)) pages.set(n, { title: null, ids: [] });
    return pages.get(n)!;
  };
  for (const [k, v] of values) {
    let m = /^pages_(\d+)_page_title$/.exec(k);
    if (m) {
      page(Number(m[1])).title = v.value === null ? null : String(v.value);
      continue;
    }
    if (v.int && v.value > 0 && ((m = /^pages_(\d+)_goods_(\d+)_id$/.exec(k)) || (m = /^pages_(\d+)_id_goods_(\d+)$/.exec(k)))) page(Number(m[1])).ids.push(v.value);
  }
  return [...pages].filter(([, p]) => p.ids.length > 0).map(([n, p]) => ({ n, title: p.title || null, ids: p.ids }));
}

/**
 * Serviços do NPC (§4 da spec): campo `*service*` sem `combined` → lista `NPC_<CORE>_SERVICE`, senão a primeira
 * lista `*_SERVICE` que tem o id.
 */
async function npcServices(repo: DatasetRepo, v: Map<string, FieldValue>): Promise<NpcService[]> {
  const lists = await repo.lists();
  const serviceLists = new Map<string, number>();
  for (const l of lists.values()) if (l.name.endsWith('_SERVICE')) serviceLists.set(l.name, l.idx);
  const recipeL = await repo.listIdx('RECIPE_ESSENCE');
  const out: NpcService[] = [];
  for (const [field, val] of v) {
    if (!val.int || val.value <= 0 || !/service/i.test(field) || /combined/i.test(field)) continue;
    const core = field.replace(/^id_/, '').replace(/_services?$/, '');
    let listIdx = serviceLists.get(`NPC_${core.toUpperCase()}_SERVICE`) ?? null;
    if (listIdx === null && serviceLists.size > 0) {
      const ids = [...serviceLists.values()];
      const hit = await first<{ list: number }>(repo.pool, `SELECT list FROM el_record WHERE id = ? AND list IN (${inPlaceholders(ids.length)}) LIMIT 1`, [val.value, ...ids]);
      listIdx = hit ? Number(hit.list) : null;
    }
    const svc = listIdx === null ? null : await repo.record(listIdx, val.value);
    const sv = svc?.values ?? new Map<string, FieldValue>();
    const pages = servicePages(sv);
    const listName = listIdx === null ? '' : (lists.get(listIdx)?.name ?? '');
    const isMake = pages.length > 0 && /MAKE|PRODUCE/.test(listName);
    const allIds = pages.flatMap((p) => p.ids);

    let entries: (id: number) => ServicePageEntry;
    if (isMake) {
      const outs = new Map<number, number[]>();
      if (allIds.length) {
        for (const r of await rows<{ src_id: number; target: number }>(
          repo.pool,
          `SELECT src_id, target, prob FROM xref WHERE rel = 'recipe_out' AND src_id IN (${inPlaceholders(allIds.length)})`,
          allIds
        )) {
          const s = Number(r.src_id);
          if (!outs.has(s)) outs.set(s, []);
          outs.get(s)!.push(Number(r.target));
        }
      }
      const items = await repo.itemsById([...outs.values()].flat());
      const recipeRefs = await repo.recordRefs(recipeL, allIds);
      entries = (id) => ({
        id,
        recipe: recipeRefs.get(id),
        makes: (outs.get(id) ?? []).map((t) => ({ id: t, item: itemRef(items.get(t)) })),
      });
    } else {
      const items = await repo.itemsById(allIds);
      entries = (id) => ({ id, item: itemRef(items.get(id)) });
    }

    const skillIds: number[] = [];
    for (const [k, x] of sv) if (x.int && x.value > 0 && /^id_skills_\d+$/.test(k)) skillIds.push(x.value);
    const names = await skillNames(repo, skillIds);
    out.push({
      field,
      core,
      id: val.value,
      service: listIdx === null ? null : await repo.recordRef(listIdx, val.value, svc?.name ?? null),
      pages: pages.map((p) => ({ n: p.n, title: p.title, entries: p.ids.map(entries) })),
      skills: skillIds.map((id) => ({ id, name: names.get(id) ?? null })),
    });
  }
  return out;
}

/** A página do NPC (porte de site/pages/npc.php), em dados. */
export async function npcDetail(repo: DatasetRepo, id: number): Promise<NpcDetail> {
  const npcL = await repo.listIdx('NPC_ESSENCE');
  const rec = npcL === null ? null : await repo.record(npcL, id);
  if (!rec || npcL === null) throw new NotFoundError('npc', String(id));
  const v = rec.values;
  const sum = await first<{ type_name: string | null }>(repo.pool, 'SELECT type_name FROM npc WHERE id = ?', [id]);
  const monL = await repo.listIdx('MONSTER_ESSENCE');
  const src = positiveInt(v.get('id_src_monster'));
  const hello = v.get('hello_msg');
  const spawns = await repo.spawnSummary([id]);
  return {
    npc: { id, name: rec.name, typeName: sum?.type_name || null, list: npcL },
    where: await repo.where(spawns.get(id), 2),
    basedOn: src === null || monL === null ? null : await repo.recordRef(monL, src, (await repo.names(monL, [src])).get(src) ?? null),
    hello: hello && hello.value !== null && String(hello.value) !== '' ? String(hello.value) : null,
    services: await npcServices(repo, v),
    quests: await npcQuests(repo, id, v),
    locations: await locations(repo, id),
    fields: await fieldsTable(repo, npcL, v),
  };
}
