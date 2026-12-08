import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { recipeDetail, recipePage, recipeTypes } from '../../src/repo/recipes.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { resourceDetail, resourcePage } from '../../src/repo/resources.js';
import { numberFormat, phpPct } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

const read = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', f), 'utf8'));
const res = read('resources.pw155.json');
const rec = read('recipes.pw155.json');
// o extrator normaliza espaços como o texto do HTML (sem espaços nas pontas e sem espaços duplos)
const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
const name = (it: { name: string } | null, id: number) => (it ? it.name || '(no name)' : `#${id}`);

withDb('recursos iguais aos do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  const LISTS: Record<string, Parameters<typeof resourcePage>[1]> = {
    'p=mines': { page: 1, dir: 'asc' },
    'p=mines&sort=yields&dir=desc&pg=3': { sort: 'yields', dir: 'desc', page: 3 },
    'p=mines&q=Ferro&all=1': { q: 'Ferro', all: true, page: 1, dir: 'asc' },
  };
  test.each(res.lists.map((l: { query: string }) => [l.query, l]))('lista %s', async (query, l: { total: number; rows: { id: number; cells: string[] }[] }) => {
    const p = await resourcePage(repo, LISTS[query as string]);
    expect(p.total).toBe(l.total);
    expect(p.rows.map((r) => r.id)).toEqual(l.rows.map((r) => r.id));
    p.rows.forEach((r, i) => {
      const yields = r.yields.map((y) => name(y.item, y.id)).join(', ') + (r.moreYields ? ` +${r.moreYields}` : '');
      expect([r.level ? String(r.level) : '', r.tool ? norm(name(r.tool.item, r.tool.id)) : '', norm(yields)]).toEqual(l.rows[i].cells.slice(1, 4));
    });
  });

  describe.each(res.details.map((d: { id: number }) => [d.id, d]))('recurso %s', (id, want) => {
    test('ficha, rende, invocações, deixado por, quests e campos', async () => {
      const d = await resourceDetail(repo, id as number);
      const s = d.stats;
      const stats: Record<string, string> = {};
      if (s.level) stats['Level'] = String(s.level);
      if (s.requiredLevel) stats['Required level'] = String(s.requiredLevel);
      if (s.gatherTime) stats['Gather time'] = `${s.gatherTime.min}${s.gatherTime.max !== s.gatherTime.min ? `–${s.gatherTime.max}` : ''} s`;
      if (s.perGather.length) stats['Items per gather'] = s.perGather.map((g) => `${g.num} (${phpPct(g.prob)})`).join(' or ');
      if (s.exp) stats['Experience'] = numberFormat(s.exp);
      if (s.spirit) stats['Spirit'] = numberFormat(s.spirit);
      if (s.gatherersAtOnce) stats['Gatherers at once'] = String(s.gatherersAtOnce);
      if (s.permanent !== null) stats['Permanent'] = s.permanent ? 'Yes' : 'No';
      if (s.action) stats['Action'] = s.action;
      if (d.tool) stats['Tool needed'] = name(d.tool.item, d.tool.id);
      expect(stats).toEqual(want.stats);
      // ORDER BY prob DESC não desempata (nem no PHP): compara cada grupo de mesma chance como conjunto
      const byChance = (rs: { id: number; text: string }[] | null) => {
        if (!rs) return null;
        const chance = (t: string) => t.slice(t.lastIndexOf(' ') + 1);
        const out: string[] = [];
        for (let i = 0; i < rs.length; ) {
          let j = i;
          while (j < rs.length && chance(rs[j].text) === chance(rs[i].text)) j++;
          out.push(...rs.slice(i, j).map((r) => `${r.id}|${r.text}`).sort());
          i = j;
        }
        return out;
      };
      expect(byChance(d.yields.length ? d.yields.map((y) => ({ id: y.id, text: norm(`${name(y.item, y.id)} ${phpPct(y.prob)}`) })) : null)).toEqual(byChance(want.yields));
      expect(
        d.summons.length
          ? d.summons.map((x) => ({ id: x.monster.id, text: `${x.monster.name}${x.num > 1 ? ` ×${x.num}` : ''}${x.prob !== null && x.prob > 0 && x.prob < 1 ? ` ${phpPct(x.prob)}` : ''}` }))
          : null
      ).toEqual(want.summons);
      expect(d.leftBy.length ? d.leftBy.map((x) => x.monster.id) : null).toEqual(want.leftBy ? want.leftBy.map((x: { id: number }) => x.id) : null);
      expect(d.quests.rows.map((q) => q.id)).toEqual(want.quests);
      expect(`${d.fields.rows.length} set of ${d.fields.total}`).toBe(want.fieldsSummary);
    });
  });
});

withDb('receitas iguais às do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  const LISTS: Record<string, Parameters<typeof recipePage>[1]> = {
    'p=recipes': { page: 1, dir: 'asc' },
    'p=recipes&maj=Novos%20Itens&sort=lv&dir=desc': { maj: 'Novos Itens', sort: 'lv', dir: 'desc', page: 1 },
    'p=recipes&q=Espada&all=1&sort=makes': { q: 'Espada', all: true, sort: 'makes', page: 1, dir: 'asc' },
  };
  test.each(rec.lists.map((l: { query: string }) => [l.query, l]))('lista %s', async (query, l: { total: number; rows: { id: number; cells: string[] }[] }) => {
    const p = await recipePage(repo, LISTS[query as string]);
    expect(p.total).toBe(l.total);
    // ORDER BY nível não desempata (e o PHP também não): compara por conjunto dentro de cada nível
    const key = (rows: { id: number; k: string }[]) => {
      const out: string[] = [];
      for (let i = 0; i < rows.length; ) {
        let j = i;
        while (j < rows.length && rows[j].k === rows[i].k) j++;
        out.push(...rows.slice(i, j).map((r) => `${r.k}:${r.id}`).sort());
        i = j;
      }
      return out;
    };
    const sortCell = (query as string).includes('sort=lv') ? 3 : (query as string).includes('sort=makes') ? 0 : -1;
    const k = (cells: string[]) => (sortCell >= 0 ? cells[sortCell] : '');
    const apiKey = p.rows.map((r) => ({ id: r.id, k: sortCell === 3 ? (r.level ? String(r.level) : '') : sortCell === 0 ? r.makes.map((m) => name(m.item, m.id)).join(' ') : '' }));
    const phpKey = l.rows.map((r) => ({ id: r.id, k: sortCell === 0 ? r.cells[0].replace(/ ×\d+/g, '').replace(/ \+\d+$/, '') : k(r.cells) }));
    if (sortCell === -1) expect(p.rows.map((r) => r.id)).toEqual(l.rows.map((r) => r.id));
    else expect(key(apiKey).map((x) => x.split(':').pop())).toEqual(key(phpKey).map((x) => x.split(':').pop()));
  });

  describe.each(rec.details.map((d: { id: number }) => [d.id, d]))('receita %s', (id, want) => {
    test('ficha, faz, materiais, upgrade, NPCs e campos', async () => {
      const d = await recipeDetail(repo, id as number);
      const s = d.stats;
      const stats: Record<string, string> = {};
      if (s.recipeLevel) stats['Recipe level'] = String(s.recipeLevel);
      if (s.skill) stats['Craft skill'] = `${s.skill.name ?? `Skill #${s.skill.id}`}${s.skill.level ? ` level ${s.skill.level}` : ''}`;
      if (s.makesPerCraft) stats['Makes per craft'] = String(s.makesPerCraft);
      if (s.fee) stats['Fee'] = `${numberFormat(s.fee)} coins`;
      if (s.failChance) stats['Failure chance'] = phpPct(s.failChance);
      if (s.craftTime) stats['Craft time'] = `${numberFormat(s.craftTime, 1).replace(/\.?0+$/, '')} s`;
      if (s.exp) stats['Experience'] = numberFormat(s.exp);
      if (s.spirit) stats['Spirit'] = numberFormat(s.spirit);
      if (s.upgradeRate) stats['Upgrade rate'] = phpPct(s.upgradeRate);
      expect(stats).toEqual(want.stats);
      const many = d.makes.length > 1;
      expect(
        d.makes.map((m) => ({
          id: m.id,
          text: `${name(m.item, m.id)}${m.amount > 1 ? ` ×${m.amount}` : ''}${many || (m.prob !== null && m.prob < 1) ? ` ${phpPct(m.prob ?? 0)}` : ''}`,
        }))
      ).toEqual(want.makes);
      expect(d.upgrades.map((u) => u.id)).toEqual(want.upgrades);
      expect(d.materials.map((m) => ({ id: m.id, amount: m.amount > 1 ? m.amount : 0 }))).toEqual(want.materials);
      expect(`${d.npcs.total} NPC${d.npcs.total === 1 ? '' : 's'}`).toBe(want.craftedAt);
      expect(d.services.map((x) => x.id)).toEqual(want.services);
      expect(d.npcs.rows.map((n) => n.npc.id)).toEqual(want.npcs);
      expect(`${d.fields.rows.length} set of ${d.fields.total}`).toBe(want.fieldsSummary);
    });
  });

  test('tipos e subtipos para os filtros', async () => {
    const t = await recipeTypes(repo, 'Novos Itens');
    expect(t.majors.find((m) => m.name === 'Novos Itens')?.count).toBe(1153);
    expect(t.subs.length).toBeGreaterThan(0);
  });
});
