import { mapBounds, showHeight, showX, showY } from '../domain/coords.js';
import { first, rows } from './db.js';
import type { DatasetRepo } from './repo.js';

export type LocationRow = {
  x: number;
  y: number;
  h: number;
  num: number;
  refresh: number;
  ctrl: number;
  ctrlName: string | null;
  activeAtStart: boolean | null;
  initGen: boolean;
  area: { x: number; z: number } | null;
};
export type LocationMap = {
  path: string;
  name: string;
  /** Todos os pontos, para o minimapa: coordenada de exibição e extensão bruta (ext_x/ext_z). */
  points: { x: number; y: number; extX: number; extZ: number }[];
  /** Até 60 linhas da tabela; `more` é o resto. */
  rows: LocationRow[];
  more: number;
  bounds: [number, number, number, number];
  image: string | null;
};
export type Locations = { total: number; anyMap: boolean; maps: LocationMap[] };

const ROWS_PER_MAP = 60;

type SpawnRow = {
  map: string;
  x: number;
  y: number;
  z: number;
  num: number;
  refresh: number;
  ctrl: number;
  init_gen: number;
  ext_x: number;
  ext_z: number;
  ctrl_name: string | null;
  active_at_start: number | null;
};

/** Onde um Monstro, NPC ou Recurso nasce, por mapa (render_locations de site/inc/spawns.php), em dados. */
export async function locations(repo: DatasetRepo, tid: number): Promise<Locations> {
  const found = await rows<SpawnRow>(
    repo.pool,
    `SELECT s.*, c.name ctrl_name, c.active_at_start FROM spawn s
     LEFT JOIN spawn_ctrl c ON c.map = s.map AND c.id = s.ctrl
     WHERE s.tid = ? ORDER BY s.map = 'world' DESC, s.map, s.area`,
    [tid]
  );
  if (found.length === 0) {
    const anyMap = Number((await first<{ n: number }>(repo.pool, 'SELECT COUNT(*) n FROM map'))?.n ?? 0) > 0;
    return { total: 0, anyMap, maps: [] };
  }
  const byMap = new Map<string, SpawnRow[]>();
  for (const r of found) {
    if (!byMap.has(r.map)) byMap.set(r.map, []);
    byMap.get(r.map)!.push(r);
  }
  const info = await repo.mapInfo();
  return {
    total: found.length,
    anyMap: true,
    maps: [...byMap].map(([path, pts]) => {
      const m = info.get(path);
      const extX = (p: SpawnRow) => Number(p.ext_x);
      const extZ = (p: SpawnRow) => Number(p.ext_z);
      return {
        path,
        name: m?.name || path,
        points: pts.map((p) => ({ x: showX(Number(p.x)), y: showY(Number(p.z)), extX: extX(p), extZ: extZ(p) })),
        rows: pts.slice(0, ROWS_PER_MAP).map((p) => ({
          x: showX(Number(p.x)),
          y: showY(Number(p.z)),
          h: showHeight(Number(p.y)),
          num: Number(p.num),
          refresh: Number(p.refresh),
          ctrl: Number(p.ctrl),
          ctrlName: p.ctrl_name,
          activeAtStart: p.active_at_start === null ? null : Number(p.active_at_start) !== 0,
          initGen: Number(p.init_gen) !== 0,
          area: extX(p) > 1 || extZ(p) > 1 ? { x: Math.round(extX(p) / 10), z: Math.round(extZ(p) / 10) } : null,
        })),
        more: Math.max(0, pts.length - ROWS_PER_MAP),
        bounds: mapBounds(m && m.rows > 0 && m.cols > 0 ? { rows: m.rows, cols: m.cols } : null, pts.map((p) => ({ x: Number(p.x), z: Number(p.z) }))),
        image: m?.image ?? null,
      };
    }),
  };
}
