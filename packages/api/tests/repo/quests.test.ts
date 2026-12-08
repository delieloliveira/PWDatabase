import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { questDetail, questPage, type QuestDetail } from '../../src/repo/quests.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { numberFormat, phpPct } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

const ref = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'quests.pw155.json'), 'utf8'));
const levels = (a: number, b: number) => (!a && !b ? '' : b && b !== a ? `${a}–${b}` : `${a}${b ? '' : '+'}`);
const hms = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
const VARIANT: Record<string, string> = { ratio: 'By completion ratio', items: 'By items handed in', event: 'By event score', carrier: 'By escort HP' };

/** A quest da API no formato que o extrator tira do HTML do PHP (só ids e números, sem rótulos de interface). */
function asRef(d: QuestDetail) {
  const q = d.quest;
  const overview: Record<string, number[]> = {};
  const o = d.overview;
  if (o.givers.length) overview['Start'] = o.givers.map((g) => g.npc.id);
  if (o.starterItems.length) overview['Started by using'] = o.starterItems.map((i) => i.id);
  if (o.takers.length) overview['Turn in'] = o.takers.map((g) => g.npc.id);
  if (o.follows.length) overview['Follows'] = o.follows.map((x) => x.id);
  if (o.requires.length) overview['Requires'] = o.requires.map((x) => x.id);
  if (o.excludes.length) overview['Excludes'] = o.excludes.map((x) => x.id);
  if (o.next.length) overview['Next'] = o.next.map((x) => x.id);
  if (o.unlocks.total) overview['Unlocks'] = o.unlocks.rows.map((x) => x.id);
  const r = d.rewards;
  const blocks: unknown[] = [];
  if (r) {
    for (const g of r.groups) {
      if (g.variant !== 'base') blocks.push({ h3: (VARIANT[g.variant] ?? g.variant) + (g.tierCount > 1 ? ` · tier ${g.tier + 1}` : '') });
      for (const p of g.pools) {
        blocks.push({
          head: p.random ? 'One of (random)' : g.pools.length > 1 ? `Choice ${p.pool + 1}` : 'Items',
          items: p.rows.map((x) => ({ id: x.id, amount: x.amount > 1 ? x.amount : 0, chance: p.random && x.prob !== null ? phpPct(x.prob) : '' })),
        });
      }
    }
    if (r.pqAward.length) {
      blocks.push({ h3: 'Ranking rewards' });
    }
  }
  const kv: Record<string, string> = {};
  if (r) {
    if (r.exp) kv['Experience'] = numberFormat(r.exp);
    if (r.sp) kv['Spirit'] = numberFormat(r.sp);
    if (r.gold) kv['Coins'] = numberFormat(r.gold);
    if (r.rep) kv['Reputation'] = numberFormat(r.rep);
  }
  return {
    chain: d.chain.map((c) => c.id),
    title: q.plainName || `Quest #${q.id}`,
    path: `Quest · ID ${q.id}${levels(q.lvlMin, q.lvlMax) ? ` · Level ${levels(q.lvlMin, q.lvlMax)}` : ''}${q.timeLimit ? ` · Time limit ${hms(q.timeLimit)}` : ''}`,
    overview,
    kills: d.objectives ? d.objectives.kill.map((k) => [k.monster.id, ...(k.collect ? [k.collect.id] : [])]) : null,
    rewardsKv: r ? kv : null,
    rewardBlocks: r ? blocks : null,
    subquests: d.subquests.map((s) => s.quest.id),
    texts: [d.texts.descr && 'Description', d.texts.okText && 'On completion', d.texts.noText && 'Not ready', d.texts.tribute && 'Tribute'].filter(Boolean),
    talk: d.talk.length ? String(d.talk.length) : null,
    settings: `${d.props.length} set`,
  };
}

withDb('quests iguais às do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  const LISTS: Record<string, Parameters<typeof questPage>[1]> = {
    'p=quests': { page: 1, dir: 'asc' },
    'p=quests&lv=30-39&sort=exp&dir=desc': { lv: '30-39', sort: 'exp', dir: 'desc', page: 1 },
    'p=quests&q=Espada&all=1&sort=start': { q: 'Espada', all: true, sort: 'start', dir: 'asc', page: 1 },
  };
  test.each(ref.lists.map((l: { query: string }) => [l.query, l]))('lista %s', async (query, l: { total: number; rows: { id: number; cells: string[] }[] }) => {
    const p = await questPage(repo, LISTS[query as string]);
    expect(p.total).toBe(l.total);
    // ordenação por exp/início não desempata (nem no PHP): compara por conjunto dentro de cada valor
    const col = (query as string).includes('sort=exp') ? 3 : (query as string).includes('sort=start') ? 2 : -1;
    const key = (rows: { id: number; k: string }[]) => {
      const out: string[] = [];
      for (let i = 0; i < rows.length; ) {
        let j = i;
        while (j < rows.length && rows[j].k === rows[i].k) j++;
        out.push(...rows.slice(i, j).map((r) => `${r.k}#${r.id}`).sort());
        i = j;
      }
      return out;
    };
    const api = p.rows.map((r) => ({ id: r.id, k: col === 3 ? (r.exp ? numberFormat(r.exp) : '') : col === 2 ? (r.startNpc?.name ?? '').trim() : '' }));
    const php = l.rows.map((r) => ({ id: r.id, k: col >= 0 ? r.cells[col] : '' }));
    if (col < 0) expect(p.rows.map((r) => r.id)).toEqual(l.rows.map((r) => r.id));
    else expect(key(api)).toEqual(key(php));
    p.rows.forEach((r) => {
      const cells = l.rows.find((x) => x.id === r.id)!.cells;
      expect(levels(r.lvlMin, r.lvlMax)).toBe(cells[1]);
    });
  });

  describe.each(ref.details.map((d: { id: number }) => [d.id, d]))('quest %s', (id, want) => {
    test('cadeia, overview, objetivos, recompensas, subquests, textos, diálogos e configurações', async () => {
      const got = asRef(await questDetail(repo, id as number));
      expect(got.chain).toEqual(want.chain);
      expect(got.title).toBe(want.title);
      expect(got.path).toBe(want.path);
      expect(got.overview).toEqual(Object.fromEntries(Object.entries(want.overview as Record<string, { ids: number[] }>).map(([k, v]) => [k, v.ids])));
      expect(got.kills).toEqual(want.objectives ? want.objectives.filter((o: { title: string }) => o.title === 'Defeat').flatMap((o: { entries: { ids: number[] }[] }) => o.entries.map((e) => e.ids)) : null);
      expect(got.rewardsKv).toEqual(want.rewards ? Object.fromEntries(Object.entries(want.rewards.kv as Record<string, { text: string }>).map(([k, v]) => [k, v.text])) : null);
      expect(got.rewardBlocks).toEqual(want.rewards ? want.rewards.blocks.filter((b: { h3?: string }) => !b.h3 || b.h3 !== 'Ranking rewards' || true) : null);
      expect(got.subquests).toEqual(want.subquests);
      expect(got.texts).toEqual(want.texts);
      expect(got.talk).toBe(want.talk);
      expect(got.settings).toBe(want.settings);
    });
  });

  test('quest inexistente → NotFoundError', async () => {
    await expect(questDetail(repo, 99999999)).rejects.toBeInstanceOf(NotFoundError);
  });
});
