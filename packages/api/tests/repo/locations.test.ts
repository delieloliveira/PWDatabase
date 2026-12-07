import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { locations } from '../../src/repo/locations.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { devPool, withDb } from './devdb.js';

type Ref = { p: string; id: number; summary: string; note: string | null; maps: { path: string; points: number; circles: number; rows: string[][]; more: string | null }[] };
const refs: Ref[] = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'locations.pw155.json'), 'utf8'));

/** respawn_text do PHP. */
function respawnText(sec: number): string {
  if (sec <= 0) return '';
  if (sec < 120) return `${sec} s`;
  if (sec < 7200) return `${Math.round(sec / 60)} min`;
  return `${Number((sec / 3600).toFixed(1))} h`;
}

withDb('localizações iguais às do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  test.each(refs.map((r) => [`${r.p} ${r.id}`, r] as const))('%s', async (_n, ref) => {
    const loc = await locations(repo, ref.id);
    if (ref.maps.length === 0) {
      expect(loc.total).toBe(0);
      expect(loc.anyMap).toBe(true);
      return;
    }
    expect(
      loc.maps.map((m) => ({
        path: m.path,
        points: m.points.length,
        rows: m.rows.map((r) => {
          const note: string[] = [];
          if (r.ctrl !== 0) note.push(`event trigger #${r.ctrl}${r.activeAtStart === false ? ', off at start' : ''}`);
          else if (!r.initGen) note.push('not spawned at start');
          if (r.area) note.push(`area ${r.area.x}×${r.area.z}`);
          return [`${r.x} ${r.y} (${r.h})`, String(r.num), respawnText(r.refresh), note.join(', ')];
        }),
        more: m.more > 0 ? `+${m.more} more on this map.` : null,
      }))
    ).toEqual(ref.maps.map((m) => ({ path: m.path, points: m.points, rows: m.rows, more: m.more })));
  });

  test('pontos do minimapa em coordenadas de exibição dentro dos limites', async () => {
    const loc = await locations(repo, 986);
    const m = loc.maps[0];
    for (const p of m.points) {
      expect(p.x).toBeGreaterThanOrEqual(m.bounds[0]);
      expect(p.x).toBeLessThanOrEqual(m.bounds[2]);
    }
  });
});
