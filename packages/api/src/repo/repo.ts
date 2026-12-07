import type { Pool } from 'mysql2/promise';
import { classIdsFromConfig } from '../domain/classes.js';
import { combineRecord, parseRecordData, type FieldValue } from '../domain/record.js';
import type { ItemRef, QuestRef, RecordRef } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import { buildWhere, type WhereRow } from './where.js';

export type ListInfo = {
  idx: number;
  name: string;
  label: string;
  rowCount: number;
  isItem: boolean;
  grp: string | null;
  fields: string[];
  types: string[];
};

export type MapInfo = { path: string; name: string; rows: number; cols: number; spawns: number; image: string | null };
export type ItemRow = ItemRef & { list: number; grade: number | null; reqLevel: number | null };
export type TaskRow = QuestRef & { parent: number; root: number };
export type RecordValues = { id: number; name: string; values: Map<string, FieldValue> };

const KIND_BY_LIST: Record<string, RecordRef['kind']> = {
  MONSTER_ESSENCE: 'monster',
  NPC_ESSENCE: 'npc',
  RECIPE_ESSENCE: 'recipe',
  MINE_ESSENCE: 'resource',
};

/** Nome de quest sem os códigos de cor (alguns ficam ilegíveis no tema), como quest_link do PHP. */
export function plainQuestName(name: string | null): string {
  return (name ?? '').replace(/\^[0-9a-fA-F]{6}/g, '').trim();
}

/** Guarda a promessa no cache, mas a descarta se ela falhar (uma falha passageira não fica para sempre). */
function cached<T>(get: () => Promise<T> | undefined, set: (p: Promise<T> | undefined) => void, load: () => Promise<T>): Promise<T> {
  const hit = get();
  if (hit) return hit;
  const p = load();
  set(p);
  p.catch(() => {
    if (get() === p) set(undefined);
  });
  return p;
}

const uniq = (ids: number[]) => [...new Set(ids.filter((n) => Number.isInteger(n)))];

/**
 * Leitura de um Data set (porte dos helpers de site/inc/app.php e spawns.php). Listas, nomes de mapas e
 * capacidades do banco são lidos uma vez e guardados.
 */
export class DatasetRepo {
  private listsCache?: Promise<Map<number, ListInfo>>;
  private capsCache?: Promise<{ natural: boolean; addonTable: boolean; refineColumn: boolean }>;

  constructor(readonly pool: Pool) {}

  lists(): Promise<Map<number, ListInfo>> {
    return cached(() => this.listsCache, (p) => (this.listsCache = p), () => rows<{
      idx: number;
      name: string;
      label: string;
      row_count: number;
      is_item: number;
      grp: string | null;
      fields: string;
      types: string;
    }>(this.pool, 'SELECT idx, name, label, row_count, is_item, grp, fields, types FROM el_list ORDER BY idx').then(
      (list) =>
        new Map(
          list.map((l) => [
            Number(l.idx),
            {
              idx: Number(l.idx),
              name: l.name,
              label: l.label,
              rowCount: Number(l.row_count),
              isItem: Number(l.is_item) === 1,
              grp: l.grp,
              fields: JSON.parse(l.fields) as string[],
              types: JSON.parse(l.types) as string[],
            },
          ])
        )
    ));
  }

  async listIdx(name: string): Promise<number | null> {
    for (const l of (await this.lists()).values()) if (l.name === name) return l.idx;
    return null;
  }

  caps() {
    return cached(() => this.capsCache, (p) => (this.capsCache = p), async () => {
      // só a função inexistente (MariaDB < 10.7, erro 1305) desliga a ordem natural; erro de conexão sobe
      const natural = await first(this.pool, "SELECT natural_sort_key('a') n").then(
        () => true,
        (err: { errno?: number; code?: string }) => {
          if (err.errno === 1305 || err.code === 'ER_SP_DOES_NOT_EXIST') return false;
          throw err;
        }
      );
      const addonTable = (await rows(this.pool, "SHOW TABLES LIKE 'addon'")).length > 0;
      const refineColumn = addonTable && (await rows(this.pool, "SHOW COLUMNS FROM addon LIKE 'refine'")).length > 0;
      return { natural, addonTable, refineColumn };
    });
  }

  async record(list: number, id: number): Promise<RecordValues | null> {
    const r = await first<{ id: number; name: string; data: string }>(
      this.pool,
      'SELECT id, name, data FROM el_record WHERE list = ? AND id = ? ORDER BY pos LIMIT 1',
      [list, id]
    );
    if (!r) return null;
    const info = (await this.lists()).get(list);
    return { id: Number(r.id), name: r.name, values: combineRecord(info?.fields ?? [], parseRecordData(r.data)) };
  }

  /** id → registro, para vários ids de uma lista (o primeiro pela posição, como o PHP). */
  async records(list: number | null, ids: number[]): Promise<Map<number, RecordValues>> {
    const out = new Map<number, RecordValues>();
    const want = uniq(ids);
    if (list === null || want.length === 0) return out;
    const info = (await this.lists()).get(list);
    const found = await rows<{ id: number; name: string; data: string }>(
      this.pool,
      `SELECT id, name, data FROM el_record WHERE list = ? AND id IN (${inPlaceholders(want.length)}) ORDER BY pos`,
      [list, ...want]
    );
    for (const r of found) {
      const id = Number(r.id);
      if (!out.has(id)) out.set(id, { id, name: r.name, values: combineRecord(info?.fields ?? [], parseRecordData(r.data)) });
    }
    return out;
  }

  /** id → nome, para vários ids de uma lista. */
  async names(list: number | null, ids: number[]): Promise<Map<number, string>> {
    const out = new Map<number, string>();
    const want = uniq(ids);
    if (list === null || want.length === 0) return out;
    for (const r of await rows<{ id: number; name: string }>(
      this.pool,
      `SELECT id, name FROM el_record WHERE list = ? AND id IN (${inPlaceholders(want.length)})`,
      [list, ...want]
    )) {
      out.set(Number(r.id), r.name);
    }
    return out;
  }

  async kindOf(list: number): Promise<{ listName: string; kind: RecordRef['kind'] }> {
    const info = (await this.lists()).get(list);
    const listName = info?.name ?? '';
    return { listName, kind: KIND_BY_LIST[listName] ?? (info?.isItem ? 'item' : 'record') };
  }

  async recordRef(list: number, id: number, name: string | null): Promise<RecordRef> {
    return { list, id, name, ...(await this.kindOf(list)) };
  }

  /** Refs de vários registros de uma lista, com o nome lido do banco. */
  async recordRefs(list: number | null, ids: number[]): Promise<Map<number, RecordRef>> {
    const out = new Map<number, RecordRef>();
    if (list === null) return out;
    const names = await this.names(list, ids);
    for (const id of uniq(ids)) out.set(id, await this.recordRef(list, id, names.get(id) ?? null));
    return out;
  }

  async itemsById(ids: number[]): Promise<Map<number, ItemRow>> {
    const out = new Map<number, ItemRow>();
    const want = uniq(ids);
    if (want.length === 0) return out;
    for (const r of await rows<{ id: number; name: string; icon: number; color: number; list: number; grade: number | null; req_level: number | null }>(
      this.pool,
      `SELECT id, name, icon, color, list, grade, req_level FROM item WHERE id IN (${inPlaceholders(want.length)})`,
      want
    )) {
      out.set(Number(r.id), {
        id: Number(r.id),
        name: r.name ?? '',
        icon: Number(r.icon),
        color: Number(r.color),
        list: Number(r.list),
        grade: r.grade === null ? null : Number(r.grade),
        reqLevel: r.req_level === null ? null : Number(r.req_level),
      });
    }
    return out;
  }

  async tasksById(ids: number[]): Promise<Map<number, TaskRow>> {
    const out = new Map<number, TaskRow>();
    const want = uniq(ids);
    if (want.length === 0) return out;
    for (const r of await rows<{ id: number; name: string; lvl_min: number; lvl_max: number; parent: number; root: number }>(
      this.pool,
      `SELECT id, name, lvl_min, lvl_max, parent, root FROM task WHERE id IN (${inPlaceholders(want.length)})`,
      want
    )) {
      out.set(Number(r.id), {
        id: Number(r.id),
        name: plainQuestName(r.name),
        lvlMin: Number(r.lvl_min),
        lvlMax: Number(r.lvl_max),
        parent: Number(r.parent),
        root: Number(r.root),
      });
    }
    return out;
  }

  /** id → texto do addon como o cliente mostra; sem a tabela addon, o nome do registro de EQUIPMENT_ADDON. */
  async addonTexts(ids: number[]): Promise<Map<number, string>> {
    const out = new Map<number, string>();
    const want = uniq(ids).filter((n) => n > 0);
    if (want.length === 0) return out;
    if ((await this.caps()).addonTable) {
      for (const r of await rows<{ id: number; text: string }>(
        this.pool,
        `SELECT id, text FROM addon WHERE text IS NOT NULL AND id IN (${inPlaceholders(want.length)})`,
        want
      )) {
        out.set(Number(r.id), r.text);
      }
    }
    const rest = want.filter((id) => !out.has(id));
    if (rest.length) for (const [id, name] of await this.names(await this.listIdx('EQUIPMENT_ADDON'), rest)) out.set(id, name);
    return out;
  }

  private classCache?: Promise<{ id: number; dbName: string }[]>;

  /** Classes do Data set (CHARRACTER_CLASS_CONFIG, grafia do cfg), como class_names() do PHP. */
  classIds(): Promise<{ id: number; dbName: string }[]> {
    return cached(() => this.classCache, (p) => (this.classCache = p), async () => {
      const l = await this.listIdx('CHARRACTER_CLASS_CONFIG');
      if (l === null) return classIdsFromConfig([]);
      const info = (await this.lists()).get(l)!;
      const cf = info.fields.indexOf('character_class_id');
      const found = await rows<{ name: string; data: string }>(this.pool, 'SELECT name, data FROM el_record WHERE list = ? ORDER BY pos', [l]);
      return classIdsFromConfig(
        found.map((r) => {
          const v = cf >= 0 ? parseRecordData(r.data)[cf] : undefined;
          return { name: r.name, classId: v && typeof v.value === 'number' ? Math.trunc(v.value) : -1 };
        })
      );
    });
  }

  mapNames(): Promise<Map<string, string>> {
    return this.mapInfo().then((maps) => new Map([...maps].map(([path, m]) => [path, m.name])));
  }

  private mapInfoCache?: Promise<Map<string, MapInfo>>;

  /** Mapas do Data set: nome, tamanho em tiles e imagem do minimapa (maps() do PHP). */
  mapInfo(): Promise<Map<string, MapInfo>> {
    return cached(() => this.mapInfoCache, (p) => (this.mapInfoCache = p), () =>
      rows<{ path: string; name: string | null; rows_: number | null; cols_: number | null; spawns: number | null; image: string | null }>(
        this.pool,
        'SELECT path, name, rows_, cols_, spawns, image FROM map'
      ).then(
        (maps) =>
          new Map(
            maps.map((m) => [
              m.path,
              { path: m.path, name: m.name ?? '', rows: Number(m.rows_ ?? 0), cols: Number(m.cols_ ?? 0), spawns: Number(m.spawns ?? 0), image: m.image || null },
            ])
          )
      )
    );
  }

  /** tid → mapas onde aparece (mais pontos primeiro), como spawn_summary do PHP. */
  async spawnSummary(tids: number[]): Promise<Map<number, WhereRow[]>> {
    const out = new Map<number, WhereRow[]>();
    const want = uniq(tids);
    if (want.length === 0) return out;
    for (const r of await rows<{ tid: number; map: string; points: number; x: number; y: number; z: number }>(
      this.pool,
      `SELECT tid, map, COUNT(*) points, MIN(x) x, MIN(y) y, MIN(z) z FROM spawn
       WHERE tid IN (${inPlaceholders(want.length)}) GROUP BY tid, map ORDER BY points DESC, map`,
      want
    )) {
      const tid = Number(r.tid);
      if (!out.has(tid)) out.set(tid, []);
      out.get(tid)!.push({ map: r.map, points: Number(r.points), x: Number(r.x), y: Number(r.y), z: Number(r.z) });
    }
    return out;
  }

  async where(rows: WhereRow[] | undefined, max: number) {
    return buildWhere(rows, await this.mapNames(), max);
  }
}
