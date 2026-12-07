import { showHeight, showX, showY } from '../domain/coords.js';
import type { Where } from '../routes/schemas.js';

/** Uma linha do resumo de spawns de um modelo num mapa (spawn_summary do PHP). */
export type WhereRow = { map: string; points: number; x: number; y: number; z: number };

/**
 * Onde um Monstro, NPC ou Recurso aparece, em dados (where_text do PHP): até `max` mapas; com um ponto só, a
 * coordenada de exibição; o resto vira `more`.
 */
export function buildWhere(rows: WhereRow[] | undefined, mapNames: Map<string, string>, max: number): Where {
  const list = rows ?? [];
  return {
    maps: list.slice(0, max).map((r) => ({
      path: r.map,
      name: mapNames.get(r.map) || r.map,
      points: r.points,
      at: r.points === 1 ? { x: showX(r.x), y: showY(r.z), h: showHeight(r.y) } : null,
    })),
    more: Math.max(0, list.length - max),
  };
}
