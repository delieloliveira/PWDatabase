import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { recordPage } from '../../src/repo/record.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { search } from '../../src/repo/search.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { phpPct } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

const read = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', f), 'utf8'));
const searchRefs = read('search.pw155.json');
const recordRefs = read('record.pw155.json');

const KIND_BY_P: Record<string, string[]> = {
  mob: ['monster'],
  npc: ['npc'],
  recipe: ['recipe'],
  mine: ['resource'],
  rec: ['record', 'item'],
};

withDb('busca igual à do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  test.each(searchRefs.map((s: { q: string }) => [s.q, s]))('q=%s', async (_q, ref) => {
    const r = await search(repo, { q: ref.q, page: 1, dir: 'asc' });
    if (ref.redirect) {
      expect(r).toEqual({ redirect: { kind: ref.redirect.p, id: ref.redirect.id } });
      return;
    }
    if (!('items' in r)) throw new Error('esperava resultado');
    expect(r.items.rows.map((x) => x.id)).toEqual(ref.items);
    expect(r.items.total).toBe(ref.itemsTotal);
    // ORDER BY CHAR_LENGTH(nome), nome não desempata nomes iguais: dentro de um mesmo nome a ordem é a do banco
    const byNameRuns = (names: string[], ids: number[]) => {
      const out: number[] = [];
      for (let i = 0; i < ids.length; ) {
        let j = i;
        while (j < ids.length && names[j] === names[i]) j++;
        out.push(...ids.slice(i, j).sort((a, b) => a - b));
        i = j;
      }
      return out;
    };
    const qn = r.quests.rows.map((x) => x.name);
    expect(byNameRuns(qn, r.quests.rows.map((x) => x.id))).toEqual(byNameRuns(qn, ref.quests));
    // no corte do LIMIT 100, qual registro de um nome empatado entra também é arbitrário: o último grupo fica de fora
    let rn = r.records.rows.map((x) => x.name ?? '');
    let cut = rn.length;
    if (rn.length >= 100) while (cut > 0 && rn[cut - 1] === rn[rn.length - 1]) cut--;
    rn = rn.slice(0, cut);
    const refOthers = ref.others.slice(0, cut).map((o: { id: number }) => o.id);
    expect(byNameRuns(rn, r.records.rows.slice(0, cut).map((x) => x.id))).toEqual(byNameRuns(rn, refOthers));
    const P_BY_KIND = Object.fromEntries(Object.entries(KIND_BY_P).flatMap(([p, ks]) => ks.map((k) => [k, p])));
    const pairs = (xs: string[]) => [...xs].sort();
    expect(pairs(r.records.rows.slice(0, cut).map((x) => `${x.id}:${P_BY_KIND[x.kind]}`))).toEqual(
      pairs(ref.others.slice(0, cut).map((o: { id: number; p: string }) => `${o.id}:${o.p}`))
    );
  });

  test('% e _ são literais', async () => {
    const r = await search(repo, { q: '%', page: 1, dir: 'asc' });
    if (!('items' in r)) throw new Error('esperava resultado');
    expect(r.items.total).toBe(0);
  });
  test('busca vazia', async () => {
    const r = await search(repo, { q: '   ', page: 1, dir: 'asc' });
    expect(r).toEqual({ items: { rows: [], total: 0, page: 1, perPage: 50 }, quests: { rows: [], more: false }, records: { rows: [], more: false } });
  });
  test('página 2 não repete quests nem registros (só na página 1, como o PHP)', async () => {
    const r = await search(repo, { q: 'Espada', page: 2, dir: 'asc' });
    if (!('items' in r)) throw new Error('esperava resultado');
    expect(r.quests.rows).toEqual([]);
    expect(r.items.rows).toHaveLength(50);
  });
});

withDb('registro genérico igual ao do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  describe.each(recordRefs.map((r: { l: number; id: number }) => [`${r.l}/${r.id}`, r]))('registro %s', (_k, ref) => {
    test('nome, texto do addon, addons, peças, relações e campos', async () => {
      const r = await recordPage(repo, ref.l, ref.id);
      if ('redirect' in r) throw new Error('não esperava redirecionamento');
      expect(r.record.name).toBe(ref.name);
      expect(r.addonText?.text ?? null).toBe(ref.addonText);
      const addonIds = [...(r.set?.bonus.flatMap((b) => b.addons.map((a) => a.id)) ?? []), ...(r.addons ? [...r.addons.groups.flatMap((g) => g.entries.map((e) => e.id)), ...r.addons.singles.map((s) => s.id)] : [])];
      expect(addonIds).toEqual(ref.addonIds);
      expect(r.set?.pieces.map((p) => p.id) ?? []).toEqual(ref.pieceIds);
      expect(
        r.relations.map((g) => ({
          rel: g.rel,
          rows: g.rows.map((x) => ({ id: x.id, amount: x.amount > 1 ? x.amount : 0, chance: x.prob === null ? '' : phpPct(x.prob) })),
        }))
      ).toEqual(ref.relations.map((g: { label: string; rows: unknown[] }) => ({ rel: { Sells: 'sell', Drops: 'drop', Gives: 'mine', Makes: 'recipe_out', Materials: 'recipe_in', 'Decomposes into': 'decompose' }[g.label], rows: g.rows })));
      expect(`${r.fields.rows.length} set of ${r.fields.total}`).toBe(ref.fieldsSummary);
    });
  });

  test('registro de lista com página própria → redirecionamento', async () => {
    const monster = (await repo.listIdx('MONSTER_ESSENCE'))!;
    expect(await recordPage(repo, monster, 1004)).toEqual({ redirect: { kind: 'monster', id: 1004 } });
    expect(await recordPage(repo, 3, 12)).toEqual({ redirect: { kind: 'item', id: 12 } });
  });
  test('lista ou registro inexistente → NotFoundError', async () => {
    await expect(recordPage(repo, 9999, 1)).rejects.toBeInstanceOf(NotFoundError);
    await expect(recordPage(repo, 0, 99999999)).rejects.toBeInstanceOf(NotFoundError);
  });
});

test('likePattern: %, _ e a barra invertida são literais', async () => {
  const { likePattern } = await import('../../src/repo/search.js');
  // a barra vira \\, o _ vira \_ e o % vira \%
  expect(likePattern('a_%\\b')).toBe('%a\\_\\%\\\\b%');
});

withDb('busca por _ e por barra invertida, como o PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());
  // contagens do PHP conferidas pelo revisor: "_" → 29 itens; "\" → 0 itens
  test('_ é literal', async () => {
    const r = await search(repo, { q: '_', page: 1, dir: 'asc' });
    if (!('items' in r)) throw new Error('esperava resultado');
    expect(r.items.total).toBe(29);
  });
  test('barra invertida é literal', async () => {
    const r = await search(repo, { q: '\\', page: 1, dir: 'asc' });
    if (!('items' in r)) throw new Error('esperava resultado');
    expect(r.items.total).toBe(0);
  });
});
