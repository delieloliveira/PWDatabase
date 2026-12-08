import { mapBounds, showHeight, showX, showY } from '../domain/coords.js';
import { num } from '../domain/record.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { RecordRef } from '../routes/schemas.js';
import { first, inPlaceholders, rows } from './db.js';
import type { DatasetRepo } from './repo.js';

const TABS = { mon: 'MONSTER_ESSENCE', npc: 'NPC_ESSENCE', res: 'MINE_ESSENCE' } as const;
export type MapTab = keyof typeof TABS;
export const MAX_POINTS = 2500;

/** Ordem do PHP: o mundo primeiro, depois pelo nome. */
const worldFirst = (a: { path: string; name: string }, b: { path: string; name: string }) =>
  Number(a.path !== 'world') - Number(b.path !== 'world') || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Lista de mapas com quantos monstros, NPCs e recursos distintos aparecem em cada um (site/pages/maps.php). */
export async function mapList(repo: DatasetRepo) {
  const lists = await Promise.all(Object.values(TABS).map((n) => repo.listIdx(n)));
  const [mon, npc, res] = lists;
  const ids = lists.filter((l): l is number => l !== null);
  const counts = new Map<string, Map<number, number>>();
  if (ids.length) {
    for (const r of await rows<{ map: string; list: number; n: number }>(
      repo.pool,
      `SELECT s.map, r.list, COUNT(DISTINCT s.tid) n FROM spawn s JOIN el_record r ON r.list IN (${inPlaceholders(ids.length)}) AND r.id = s.tid GROUP BY s.map, r.list`,
      ids
    )) {
      if (!counts.has(r.map)) counts.set(r.map, new Map());
      counts.get(r.map)!.set(Number(r.list), Number(r.n));
    }
  }
  const c = (path: string, l: number | null) => (l === null ? 0 : (counts.get(path)?.get(l) ?? 0));
  return [...(await repo.mapInfo()).values()]
    .sort(worldFirst)
    .map((m) => ({ path: m.path, name: m.name || m.path, monsters: c(m.path, mon), npcs: c(m.path, npc), resources: c(m.path, res), spawns: m.spawns }));
}

/** Comparação de texto como o <=> do PHP 8: números como números, o resto byte a byte. */
function phpCompare(a: string, b: string): number {
  const numeric = /^\s*-?\d+(\.\d+)?\s*$/;
  if (numeric.test(a) && numeric.test(b)) return Number(a) - Number(b);
  return Buffer.compare(Buffer.from(a), Buffer.from(b));
}

export type MapDetail = {
  map: { path: string; name: string; spawns: number; rows: number; cols: number; image: string | null };
  tab: MapTab;
  counts: Record<MapTab, number>;
  rows: { record: RecordRef; level: number | null; points: number; num: number; at: { x: number; y: number; h: number } | null }[];
  /** Pontos da aba no minimapa (no máximo 2.500, por amostragem uniforme), em coordenadas de exibição. */
  points: { x: number; y: number; extX: number; extZ: number }[];
  totalPoints: number;
  bounds: [number, number, number, number];
};

/** A página do mapa (porte de site/pages/map.php): abas de monstros, NPCs e recursos, tabela e minimapa. */
export async function mapDetail(repo: DatasetRepo, path: string, tabParam: string | undefined): Promise<MapDetail> {
  const info = (await repo.mapInfo()).get(path);
  if (!info) throw new NotFoundError('map', path);
  // Object.hasOwn: "constructor", "toString" e afins não são abas (o isset do PHP também não os aceita)
  const tab: MapTab = tabParam && Object.hasOwn(TABS, tabParam) ? (tabParam as MapTab) : 'mon';

  const per = new Map<number, { pts: number; num: number; x: number; y: number; z: number }>();
  for (const r of await rows<{ tid: number; pts: number; num: number; x: number; y: number; z: number }>(
    repo.pool,
    'SELECT tid, COUNT(*) pts, SUM(num) num, MIN(x) x, MIN(y) y, MIN(z) z FROM spawn WHERE map = ? GROUP BY tid',
    [path]
  )) {
    per.set(Number(r.tid), { pts: Number(r.pts), num: Number(r.num), x: Number(r.x), y: Number(r.y), z: Number(r.z) });
  }
  const tids = [...per.keys()];
  const counts = { mon: 0, npc: 0, res: 0 } as Record<MapTab, number>;
  let tabRecords = new Map<number, { name: string; values: Map<string, import('../domain/record.js').FieldValue> }>();
  let tabList = -1;
  for (const [k, listName] of Object.entries(TABS) as [MapTab, string][]) {
    const l = await repo.listIdx(listName);
    if (k === tab) {
      // só a aba aberta precisa dos registros; as outras só da contagem
      tabRecords = await repo.records(l, tids);
      tabList = l ?? -1;
      counts[k] = tabRecords.size;
    } else if (l !== null && tids.length) {
      const c = await first<{ n: number }>(repo.pool, `SELECT COUNT(DISTINCT id) n FROM el_record WHERE list = ? AND id IN (${inPlaceholders(tids.length)})`, [l, ...tids]);
      counts[k] = Number(c?.n ?? 0);
    }
  }

  // com nome primeiro (alguns NPCs são ajudantes invisíveis sem nome), depois nível e nome
  const level = (v: Map<string, import('../domain/record.js').FieldValue>) => Math.trunc(num(v.get('level')));
  const sorted = [...tabRecords].sort(([, a], [, b]) => {
    return Number(a.name === '') - Number(b.name === '') || level(a.values) - level(b.values) || phpCompare(a.name, b.name);
  });

  const keys = sorted.map(([tid]) => tid);
  // sem ORDER BY, como o PHP: a amostragem pega índices fixos da ordem que o banco devolve (o plano de execução é
  // o mesmo das duas consultas hoje; um índice novo em spawn pode mudar quais pontos entram na amostra)
  let points = await rows<{ x: number; y: number; z: number; ext_x: number; ext_z: number }>(
    repo.pool,
    `SELECT tid, x, y, z, ext_x, ext_z FROM spawn WHERE map = ? AND tid IN (${keys.length ? inPlaceholders(keys.length) : '0'})`,
    [path, ...keys]
  );
  const totalPoints = points.length;
  if (points.length > MAX_POINTS) {
    const step = points.length / MAX_POINTS;
    points = Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * step)]);
  }

  return {
    map: { path, name: info.name || path, spawns: info.spawns, rows: info.rows, cols: info.cols, image: info.image },
    tab,
    counts,
    rows: await Promise.all(
      sorted.map(async ([tid, r]) => {
        const p = per.get(tid)!;
        const lv = r.values.get('level');
        return {
          record: await repo.recordRef(tabList, tid, r.name),
          level: lv && lv.value !== null ? num(lv) : null,
          points: p.pts,
          num: p.num,
          at: p.pts === 1 ? { x: showX(p.x), y: showY(p.z), h: showHeight(p.y) } : null,
        };
      })
    ),
    points: points.map((p) => ({ x: showX(Number(p.x)), y: showY(Number(p.z)), extX: Number(p.ext_x), extZ: Number(p.ext_z) })),
    totalPoints,
    bounds: mapBounds(info.rows > 0 && info.cols > 0 ? { rows: info.rows, cols: info.cols } : null, points.map((p) => ({ x: Number(p.x), z: Number(p.z) }))),
  };
}
