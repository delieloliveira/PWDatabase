import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { itemDetail, type ItemDetail } from '../../src/repo/item.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { numberFormat, phpPct } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

type Ref = {
  id: number;
  name: string;
  header: Record<string, string>;
  classesOn: number;
  tabs: string[];
  questReward: { ids: number[]; nums: string[] }[];
  usedInQuests: { ids: number[]; nums: string[]; type: string }[];
  droppedBy: { ids: number[]; nums: string[] }[];
  harvestedFrom: { ids: number[]; nums: string[] }[];
  craftedWith: { recipe: number; chance: string; materials: { id: number; amount: number }[]; fee: number | null; npcs: number[] }[];
  usedInRecipes: { ids: number[]; nums: string[] }[];
  soldBy: { shop: number; npcs: number[] }[];
  decomposesInto: { id: number; amount: number }[];
  obtainedByDecomposing: { id: number; amount: number }[];
  toolFor: number[];
  fields: { summary: string; names: string[] };
};
const refs: Ref[] = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'item.pw155.json'), 'utf8'));

const levels = (a: number, b: number) => (!a && !b ? '' : b && b !== a ? `${a}–${b}` : `${a}${b ? '' : '+'}`);
const amt = (n: number) => (n > 1 ? n : 0);

/** A resposta da API no formato que o extrator tira do HTML do PHP. */
function asRef(d: ItemDetail): Omit<Ref, 'header' | 'usedInQuests'> & { header: Record<string, string> } {
  const header: Record<string, string> = {};
  if (d.item.reqLevel) header['Required level'] = String(d.item.reqLevel);
  if (d.item.grade) header['Grade'] = String(d.item.grade);
  if (d.item.price !== null) header['Price'] = `${numberFormat(d.item.price)} / ${numberFormat(d.item.shopPrice ?? 0)}`;
  if (d.item.pile > 1) header['Stack'] = numberFormat(d.item.pile);
  if (d.sets.length) header['Set'] = d.sets.map((s) => s.set.name ?? '').join(', ');
  header['ID'] = String(d.item.id);
  return {
    id: d.item.id,
    name: d.item.name,
    header,
    classesOn: d.classes ? (d.classes.all ? 1 : d.classes.ids.length) : 0,
    tabs: [d.stats ? 'Stats' : '', d.addons ? 'Addons' : '', d.refine ? 'Refine' : '', d.sets.length ? 'Set' : ''].filter(Boolean),
    questReward: d.questRewards.rows.map((r) => ({
      ids: [r.quest.id],
      nums: [levels(r.quest.lvlMin, r.quest.lvlMax), r.amount ? String(r.amount) : '', r.prob !== null ? phpPct(r.prob) : ''],
    })),
    droppedBy: d.droppedBy.rows.map((r) => ({ ids: [r.monster.id], nums: [r.level === null ? '' : String(r.level), phpPct(r.prob)] })),
    harvestedFrom: d.harvestedFrom.rows.map((r) => ({ ids: [r.resource.id], nums: [r.level === null ? '' : String(r.level), phpPct(r.prob ?? 0)] })),
    craftedWith: d.craftedWith.map((c) => ({
      recipe: c.recipe.id,
      chance: c.prob !== null ? phpPct(c.prob) : '',
      materials: c.materials.map((m) => ({ id: m.id, amount: amt(m.amount) })),
      fee: c.fee,
      npcs: c.npcs.rows.map((n) => n.npc.id),
    })),
    usedInRecipes: d.usedIn.rows.map((r) => ({ ids: [r.recipe.id, ...r.makes.filter((m) => m.item).map((m) => m.id)], nums: [r.needed ? String(r.needed) : ''] })),
    soldBy: d.soldBy.map((s) => ({ shop: s.shop.id, npcs: s.npcs.map((n) => n.npc.id) })),
    decomposesInto: d.decomposesInto.map((m) => ({ id: m.id, amount: amt(m.amount) })),
    obtainedByDecomposing: d.obtainedByDecomposing.rows.map((m) => ({ id: m.id, amount: amt(m.amount) })),
    toolFor: d.toolFor.map((r) => r.id),
    fields: { summary: `${d.fields.rows.length} set of ${d.fields.total}`, names: d.fields.rows.map((r) => r.field) },
  };
}

withDb('detalhe do item igual ao do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  describe.each(refs.map((r) => [r.id, r] as const))('item %s', (id, ref) => {
    test('cabeçalho, abas, painéis e campos', async () => {
      const got = asRef(await itemDetail(repo, id));
      const { header: refHeader, usedInQuests: _u, ...rest } = ref;
      const noType = (rs: { ids: number[]; nums: string[] }[]) => rs.map(({ ids, nums }) => ({ ids, nums }));
      const want = {
        ...rest,
        questReward: noType(rest.questReward),
        droppedBy: noType(rest.droppedBy),
        harvestedFrom: noType(rest.harvestedFrom),
        usedInRecipes: noType(rest.usedInRecipes),
        header: Object.fromEntries(Object.entries(refHeader).filter(([k]) => k !== 'Used by' && k !== 'Starts quest')),
      };
      expect(got).toEqual(want);
    });
  });

  test('quests iniciadas pelo item (2249)', async () => {
    const d = await itemDetail(repo, 2249);
    expect(d.startsQuests.rows.map((r) => r.id)).toEqual([23, 70]);
    expect(d.startsQuests.rows.map((r) => r.prob)).toEqual([0.5, 0.5]);
  });
  test('usado em quests (15461)', async () => {
    const d = await itemDetail(repo, 15461);
    const ref = refs.find((r) => r.id === 15461)!;
    expect(d.questUses.rows.map((r) => r.quest.id)).toEqual(ref.usedInQuests.map((r) => r.ids[0]));
  });
  test('grupo, tipo e subtipo com ids (para o caminho com links)', async () => {
    const d = await itemDetail(repo, 16082);
    expect(d.item.group).toBe('weapons');
    expect(d.item.majorName).toBe('Acha');
    expect(d.item.subName).toBe('Lança');
    expect(d.item.major).toBe(5);
    expect(typeof d.item.sub).toBe('number');
  });
  test('item inexistente → NotFoundError', async () => {
    await expect(itemDetail(repo, 99999999)).rejects.toBeInstanceOf(NotFoundError);
  });
  test('limites do PHP com o total ao lado (mais de 300 receitas → 300 linhas)', async () => {
    const d = await itemDetail(repo, 15461);
    expect(d.usedIn.rows).toHaveLength(300);
    expect(d.usedIn.total).toBeGreaterThan(300);
  });
});

withDb('item sem el_record (só a linha de item)', () => {
  const pool = devPool();
  afterAll(() => pool.end());
  class NoRecordRepo extends DatasetRepo {
    override async record() {
      return null;
    }
  }
  test('detalhe sem stats, addons e campos, sem erro', async () => {
    const d = await itemDetail(new NoRecordRepo(pool), 28506);
    expect(d.item.name).toBe('★★Ferrão da Catástrofe');
    expect(d.stats).toBeNull();
    expect(d.addons).toBeNull();
    expect(d.classes).toBeNull();
    expect(d.fields.rows).toEqual([]);
  });
});
