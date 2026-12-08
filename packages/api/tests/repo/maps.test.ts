import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { mapDetail, mapList } from '../../src/repo/maps.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { numberFormat } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

const ref = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'maps.pw155.json'), 'utf8'));

withDb('mapas iguais aos do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  test('lista: ordem (world primeiro) e contagens', async () => {
    const list = await mapList(repo);
    expect(
      list.map((m) => ({
        path: m.path,
        cells: [m.name, m.path, m.monsters ? String(m.monsters) : '', m.npcs ? String(m.npcs) : '', m.resources ? String(m.resources) : '', numberFormat(m.spawns)],
      }))
    ).toEqual(ref.list);
  });

  describe.each(ref.pages.map((p: { path: string; tab: string }) => [`${p.path} ${p.tab}`, p]))('mapa %s', (_k, want) => {
    test('abas, linhas, pontos do minimapa e limites', async () => {
      const d = await mapDetail(repo, want.path, want.tab);
      expect(d.map.name || d.map.path).toBe(want.title);
      expect(`Map folder ${d.map.path} · ${numberFormat(d.map.spawns)} spawn entries`).toBe(want.sub);
      expect([`Monsters ${d.counts.mon}`, `NPCs ${d.counts.npc}`, `Resources ${d.counts.res}`]).toEqual(want.tabs);
      expect(d.points.length).toBe(want.ellipses);
      const [x0, y0, x1, y1] = d.bounds;
      expect(`0 0 ${Math.max(1, x1 - x0)} ${Math.max(1, y1 - y0)}`).toBe(want.viewBox);
      // nomes e níveis empatados: a ordem do PHP (uasort) segue a dos registros; compara cada empate como conjunto
      const key = (rs: { id: number; k: string }[]) => {
        const out: string[] = [];
        for (let i = 0; i < rs.length; ) {
          let j = i;
          while (j < rs.length && rs[j].k === rs[i].k) j++;
          out.push(...rs.slice(i, j).map((r) => `${r.k}#${r.id}`).sort());
          i = j;
        }
        return out;
      };
      const api = d.rows.map((r) => ({
        id: r.record.id,
        // registro sem nome aparece como "#id" no link, como o rec_link do PHP
        k: [(r.record.name || `#${r.record.id}`).replace(/\s+/g, ' ').trim(), r.level === null ? '' : String(r.level), r.at ? `${r.at.x} ${r.at.y} (${r.at.h})` : '', String(r.points), String(r.num)].join('|'),
      }));
      const php = want.rows.map((r: { id: number; cells: string[] }) => ({ id: r.id, k: r.cells.join('|') }));
      expect(key(api)).toEqual(key(php));
    });
  });

  test('mapa desconhecido → NotFoundError', async () => {
    await expect(mapDetail(repo, 'nada', 'mon')).rejects.toBeInstanceOf(NotFoundError);
  });
});
