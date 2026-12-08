import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { npcDetail, npcMaps, npcPage } from '../../src/repo/npcs.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { devPool, withDb } from './devdb.js';

const ref = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'npcs.pw155.json'), 'utf8'));
const label = (core: string) => {
  const s = core.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

withDb('NPCs iguais aos do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  const LISTS: Record<string, Parameters<typeof npcPage>[1]> = {
    'p=npcs': { page: 1, dir: 'asc' },
    'p=npcs&m=world&sort=type&dir=desc&pg=2': { m: 'world', sort: 'type', dir: 'desc', page: 2 },
    'p=npcs&q=Ferreiro&all=1': { q: 'Ferreiro', all: true, page: 1, dir: 'asc' },
  };
  test.each(ref.lists.map((l: { query: string }) => [l.query, l]))('lista %s', async (query, l: { total: number; rows: { id: number; cells: string[] }[] }) => {
    const p = await npcPage(repo, LISTS[query as string]);
    expect(p.total).toBe(l.total);
    // ORDER BY tipo não desempata: compara cada grupo de mesmo tipo como conjunto
    const key = (rows: { id: number; type: string }[]) => {
      const out: string[] = [];
      for (let i = 0; i < rows.length; ) {
        let j = i;
        while (j < rows.length && rows[j].type === rows[i].type) j++;
        out.push(...rows.slice(i, j).map((r) => `${r.type}:${r.id}`).sort());
        i = j;
      }
      return out;
    };
    expect(key(p.rows.map((r) => ({ id: r.id, type: r.typeName ?? '' })))).toEqual(key(l.rows.map((r) => ({ id: r.id, type: r.cells[1] }))));
  });

  describe.each(ref.details.map((d: { id: number }) => [d.id, d]))('NPC %s', (id, want) => {
    test('ficha, serviços com páginas, quests e campos', async () => {
      const d = await npcDetail(repo, id as number);
      expect(d.npc.name.trim()).toBe(want.name);
      expect(d.basedOn?.name).toBe(want.stats['Based on monster']);
      expect(d.services.map((s) => label(s.core)).join(', ')).toBe(want.stats['Services']);
      expect(`“${d.hello}”`.replace(/\\r|\\n/g, '')).toContain(want.desc.slice(1, 40));
      const panels = d.services
        .filter((s) => s.pages.length || s.skills.length)
        .map((s) => ({
          title: `${label(s.core)}: ${s.service?.name ?? `#${s.id}`}`,
          pages: s.pages.map((p) => ({
            title: p.title ?? `Page ${p.n}`,
            count: p.entries.length,
            // as saídas de uma receita vêm sem ORDER BY também no PHP: compara cada página como conjunto
            ids: p.entries.flatMap((e) => (e.makes ? (e.makes.length ? e.makes.map((m) => m.id) : [e.id]) : [e.id])).sort((a, b) => a - b),
          })),
          skills: s.skills.map((k) => `${k.name ?? `Skill #${k.id}`} #${k.id}`),
        }));
      expect(panels).toEqual(
        want.services.map((sv: { pages: { ids: number[] }[] }) => ({ ...sv, pages: sv.pages.map((pg) => ({ ...pg, ids: [...pg.ids].sort((a, b) => a - b) })) }))
      );
      expect(d.quests.starts.rows.map((q) => q.id)).toEqual(want.starts);
      expect(d.quests.completes.rows.map((q) => q.id)).toEqual(want.completes);
      expect(`${d.fields.rows.length} set of ${d.fields.total}`).toBe(want.fieldsSummary);
    });
  });

  test('NPC inexistente → NotFoundError', async () => {
    await expect(npcDetail(repo, 99999999)).rejects.toBeInstanceOf(NotFoundError);
  });
  test('mapas do filtro: world primeiro', async () => {
    const maps = await npcMaps(repo);
    expect(maps[0].path).toBe('world');
    expect(maps.length).toBe(70);
  });
});
