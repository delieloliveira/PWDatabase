import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import { first, rows } from './db.js';
import type { DatasetRepo } from './repo.js';

export const PER_PAGE = 50;

export type ItemListRow = {
  id: number;
  name: string;
  icon: number;
  color: number;
  list: number;
  listName: string;
  listLabel: string;
  sub: number | null;
  subName: string | null;
  grade: number | null;
  reqLevel: number | null;
};

export type ItemTree = {
  group: { key: string; label: string };
  lists: {
    idx: number;
    name: string;
    label: string;
    count: number;
    majors: { id: number; name: string | null; count: number; subs: { id: number; name: string | null; count: number }[] }[];
  }[];
};

const COLS: Record<string, SortColumn> = {
  name: sortName('name'),
  type: {
    sql: `COALESCE((SELECT t.name FROM type_name t WHERE t.list = item.list AND t.kind = 'sub' AND t.id = item.sub),
                                  (SELECT l.label FROM el_list l WHERE l.idx = item.list))`,
  },
  lv: { sql: 'req_level', blank: 'req_level IS NULL', numeric: true },
  grade: { sql: 'grade', blank: 'grade IS NULL', numeric: true },
  id: { sql: 'id', numeric: true },
};

async function group(repo: DatasetRepo, g: string) {
  const row = await first<{ key: string; label: string }>(repo.pool, 'SELECT `key`, label FROM grp WHERE `key` = ?', [g]);
  if (!row) throw new NotFoundError('group', g);
  return row;
}

/** Nomes de tipo e subtipo: list → kind → id → nome. */
async function typeNames(repo: DatasetRepo, where: string, args: unknown[]) {
  const out = new Map<string, string>();
  for (const t of await rows<{ list: number; kind: string; id: number; name: string }>(
    repo.pool,
    `SELECT t.list, t.kind, t.id, t.name FROM type_name t ${where}`,
    args
  )) {
    out.set(`${t.list}:${t.kind}:${t.id}`, t.name);
  }
  return out;
}

/** Árvore Grupo → lista → tipo → subtipo com contagens (site/pages/items.php). Sem tipo = id -1. */
export async function itemTree(repo: DatasetRepo, g: string): Promise<ItemTree> {
  const grp = await group(repo, g);
  const lists = await repo.lists();
  const names = await typeNames(repo, 'JOIN el_list l ON l.idx = t.list WHERE l.grp = ?', [g]);
  const tree = new Map<number, Map<number, Map<number, number>>>();
  for (const r of await rows<{ list: number; major: number | null; sub: number | null; n: number }>(
    repo.pool,
    'SELECT list, major, sub, COUNT(*) n FROM item WHERE grp = ? GROUP BY list, major, sub ORDER BY list, major, sub',
    [g]
  )) {
    const li = Number(r.list);
    const mi = r.major === null ? -1 : Number(r.major);
    const si = r.sub === null ? -1 : Number(r.sub);
    if (!tree.has(li)) tree.set(li, new Map());
    if (!tree.get(li)!.has(mi)) tree.get(li)!.set(mi, new Map());
    tree.get(li)!.get(mi)!.set(si, Number(r.n));
  }
  const name = (li: number, kind: string, id: number) => (id < 0 ? null : (names.get(`${li}:${kind}:${id}`) ?? null));
  return {
    group: grp,
    lists: [...tree].map(([li, majors]) => {
      const info = lists.get(li);
      const ms = [...majors].map(([mi, subs]) => ({
        id: mi,
        name: name(li, 'major', mi),
        count: [...subs.values()].reduce((s, n) => s + n, 0),
        subs: [...subs].map(([si, count]) => ({ id: si, name: name(li, 'sub', si), count })),
      }));
      return { idx: li, name: info?.name ?? '', label: info?.label ?? `#${li}`, count: ms.reduce((s, m) => s + m.count, 0), majors: ms };
    }),
  };
}

export type ItemPageQuery = { g: string; l?: number; maj?: number; sub?: number; page: number; sort?: string; dir: 'asc' | 'desc' };

/** Uma página da lista de itens de um Grupo, com filtros e ordenação (site/pages/items.php). */
export async function itemPage(repo: DatasetRepo, q: ItemPageQuery) {
  await group(repo, q.g);
  const where = ['grp = ?'];
  const args: unknown[] = [q.g];
  if (q.l !== undefined) {
    where.push('list = ?');
    args.push(q.l);
  }
  if (q.maj !== undefined) {
    where.push('major = ?');
    args.push(q.maj);
  }
  if (q.sub !== undefined) {
    where.push('sub = ?');
    args.push(q.sub);
  }
  const w = where.join(' AND ');
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM item WHERE ${w}`, args))?.n ?? 0);
  const order = orderBy(COLS, q.sort, q.dir, 'COALESCE(req_level, grade, 0), grade, name, id', 'name, id', (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; icon: number; color: number; list: number; sub: number | null; grade: number | null; req_level: number | null }>(
    repo.pool,
    `SELECT id, name, icon, color, list, sub, grade, req_level FROM item WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  const lists = await repo.lists();
  const subs = await typeNames(repo, "WHERE t.kind = 'sub' AND t.list IN (SELECT DISTINCT list FROM item WHERE grp = ?)", [q.g]);
  return {
    rows: found.map((r): ItemListRow => {
      const li = Number(r.list);
      const sub = r.sub === null ? null : Number(r.sub);
      return {
        id: Number(r.id),
        name: r.name ?? '',
        icon: Number(r.icon),
        color: Number(r.color),
        list: li,
        listName: lists.get(li)?.name ?? '',
        listLabel: lists.get(li)?.label ?? '',
        sub,
        subName: sub === null ? null : (subs.get(`${li}:sub:${sub}`) ?? null),
        grade: r.grade === null ? null : Number(r.grade),
        reqLevel: r.req_level === null ? null : Number(r.req_level),
      };
    }),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}
