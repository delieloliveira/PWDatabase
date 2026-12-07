import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import type { QuestRef, RecordRef } from '../routes/schemas.js';
import { first, rows } from './db.js';
import { PER_PAGE } from './items.js';
import { plainQuestName, type DatasetRepo } from './repo.js';

const COLS: Record<string, SortColumn> = {
  name: sortName('name'),
  type: { sql: '(SELECT l.label FROM el_list l WHERE l.idx = item.list)' },
  lv: { sql: 'req_level', blank: 'req_level IS NULL', numeric: true },
  grade: { sql: 'grade', blank: 'grade IS NULL', numeric: true },
  id: { sql: 'id', numeric: true },
};

export type SearchItemRow = {
  id: number;
  name: string;
  icon: number;
  color: number;
  list: number;
  listName: string;
  listLabel: string;
  grade: number | null;
  reqLevel: number | null;
};
export type SearchResult =
  | { redirect: { kind: 'item' | 'quest'; id: number } }
  | {
      items: { rows: SearchItemRow[]; total: number; page: number; perPage: number };
      quests: { rows: (QuestRef & { step: boolean })[]; more: boolean };
      records: { rows: (RecordRef & { listLabel: string })[]; more: boolean };
    };

/** `%`, `_` e a barra invertida são literais no LIKE (o addcslashes do PHP). */
export function likePattern(q: string): string {
  return '%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
}

async function recordRows(repo: DatasetRepo, found: { list: number; id: number; name: string }[]) {
  const lists = await repo.lists();
  return Promise.all(
    found.map(async (r) => ({ ...(await repo.recordRef(Number(r.list), Number(r.id), r.name)), listLabel: lists.get(Number(r.list))?.label ?? '' }))
  );
}

/**
 * A busca do topo (porte de site/pages/search.php): um número leva ao Item com esse ID, senão à Quest, senão
 * lista os registros com esse ID; um texto procura itens (paginados), quests e outros registros (página 1).
 */
export async function search(repo: DatasetRepo, p: { q: string; page: number; sort?: string; dir: 'asc' | 'desc' }): Promise<SearchResult> {
  const q = p.q.trim();
  const empty = { rows: [], total: 0, page: p.page, perPage: PER_PAGE };
  if (q === '') return { items: empty, quests: { rows: [], more: false }, records: { rows: [], more: false } };

  if (/^\d+$/.test(q)) {
    const id = Number(q);
    if (await first(repo.pool, 'SELECT id FROM item WHERE id = ?', [id])) return { redirect: { kind: 'item', id } };
    if (await first(repo.pool, 'SELECT 1 FROM task WHERE id = ?', [id])) return { redirect: { kind: 'quest', id } };
    const found = await rows<{ list: number; id: number; name: string }>(repo.pool, 'SELECT r.list, r.id, r.name FROM el_record r WHERE r.id = ? LIMIT 50', [id]);
    return { items: empty, quests: { rows: [], more: false }, records: { rows: await recordRows(repo, found), more: false } };
  }

  const like = likePattern(q);
  const total = Number((await first<{ n: number }>(repo.pool, 'SELECT COUNT(*) n FROM item WHERE name LIKE ?', [like]))?.n ?? 0);
  const fallback = '(name = ?) DESC, CHAR_LENGTH(name), name, id';
  const order = orderBy(COLS, p.sort, p.dir, fallback, 'name, id', (await repo.caps()).natural);
  const items = await rows<{ id: number; name: string; icon: number; color: number; list: number; grade: number | null; req_level: number | null }>(
    repo.pool,
    `SELECT id, name, icon, color, list, grade, req_level FROM item WHERE name LIKE ? ORDER BY ${order} LIMIT ? OFFSET ?`,
    [like, ...(order === fallback ? [q] : []), PER_PAGE, (p.page - 1) * PER_PAGE]
  );
  const lists = await repo.lists();
  let quests: (QuestRef & { step: boolean })[] = [];
  let records: (RecordRef & { listLabel: string })[] = [];
  if (p.page === 1) {
    // parent >= 0 é sempre verdade, mas faz o MariaDB usar o índice list_cover (5 s → 0,2 s)
    quests = (
      await rows<{ id: number; name: string; lvl_min: number; lvl_max: number; parent: number }>(
        repo.pool,
        'SELECT id, name, lvl_min, lvl_max, parent FROM task WHERE parent >= 0 AND name_plain LIKE ? ORDER BY parent <> 0, CHAR_LENGTH(name_plain), name_plain LIMIT 100',
        [like]
      )
    ).map((t) => ({ id: Number(t.id), name: plainQuestName(t.name), lvlMin: Number(t.lvl_min), lvlMax: Number(t.lvl_max), step: Number(t.parent) !== 0 }));
    records = await recordRows(
      repo,
      await rows(
        repo.pool,
        'SELECT r.list, r.id, r.name FROM el_record r JOIN el_list l ON l.idx = r.list WHERE l.is_item = 0 AND r.name LIKE ? ORDER BY CHAR_LENGTH(r.name), r.name LIMIT 100',
        [like]
      )
    );
  }
  return {
    items: {
      rows: items.map((r) => ({
        id: Number(r.id),
        name: r.name ?? '',
        icon: Number(r.icon),
        color: Number(r.color),
        list: Number(r.list),
        listName: lists.get(Number(r.list))?.name ?? '',
        listLabel: lists.get(Number(r.list))?.label ?? '',
        grade: r.grade === null ? null : Number(r.grade),
        reqLevel: r.req_level === null ? null : Number(r.req_level),
      })),
      total,
      page: p.page,
      perPage: PER_PAGE,
    },
    quests: { rows: quests, more: quests.length >= 100 },
    records: { rows: records, more: records.length >= 100 },
  };
}
