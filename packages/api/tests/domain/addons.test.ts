import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { addonLayout, type AddonLayout } from '../../src/domain/addons.js';
import { suiteLayout } from '../../src/domain/suite.js';
import { combineRecord, parseRecordData } from '../../src/domain/record.js';
import { decode, phpPct, tables, type HtmlBlock } from './php-html.js';

type GoldenRecord = { list: number; id: number; data: string; addons: string; addonsNoRefine: string; suite: string };
const golden: { lists: Record<string, { name: string; fields: string[] }>; records: GoldenRecord[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'golden', 'addons.json'), 'utf8')
);

const GROUP_LABEL = { drop: 'When dropped', craft: 'When crafted', dropOrCraft: 'When dropped or crafted', unique: 'Unique addon', addons: 'Addons' };
const SLOT_LABEL = { weapon: 'In weapons', armor: 'In armor', decoration: 'In ornaments', refine: 'Refinement, per level' };
const humanize = (f: string) => (f.charAt(0).toUpperCase() + f.slice(1)).replace(/_/g, ' ');

/** O layout do TS no formato que o HTML do PHP deixa extrair. */
function expected(layout: AddonLayout | null): { counts: string | null; blocks: HtmlBlock[] } {
  if (!layout) return { counts: null, blocks: [] };
  const counts = layout.counts.length ? layout.counts.map((c) => `${c.n} ${phpPct(c.prob)}`).join(', ') : null;
  const blocks: HtmlBlock[] = layout.groups.map((g) => ({
    heading: GROUP_LABEL[g.kind] + (g.uniqueProb ? ` ${phpPct(g.uniqueProb)} chance` : ''),
    rows: g.entries.map((e) => ({ id: e.id, num: e.prob !== null && e.prob > 0 ? phpPct(e.prob) : '' })),
  }));
  if (layout.singles.length) {
    blocks.push({
      heading: undefined,
      rows: layout.singles.map((s) => ({ type: s.slot ? SLOT_LABEL[s.slot] : humanize(s.field), id: s.id })),
    });
  }
  return { counts, blocks };
}

/** O HTML do PHP reduzido ao mesmo formato (o texto do link depende do banco e só é conferido na gema). */
function actual(html: string): { counts: string | null; blocks: HtmlBlock[] } {
  const note = /<p class="note">Number of addons: (.*?)<\/p>/.exec(html);
  const counts = note ? decode(note[1].replace(/<[^>]+>/g, '')) : null;
  const blocks = tables(html).map((b) => ({
    heading: b.heading,
    rows: b.rows.map((r) => (r.type !== undefined ? { type: r.type, id: r.id } : { id: r.id, num: r.num ?? '' })),
  }));
  return { counts, blocks };
}

const recordsOf = (pred: (r: GoldenRecord) => boolean) => golden.records.filter(pred);
const values = (r: GoldenRecord) => combineRecord(golden.lists[r.list].fields, parseRecordData(r.data));

describe('addonLayout igual ao addons_html do PHP', () => {
  const regular = recordsOf((r) => golden.lists[r.list].name !== 'SUITE_ESSENCE');
  test('a amostra tem os casos raros', () => {
    for (const mark of ['or crafted', 'Unique addon', 'In weapons', 'Refinement', 'Number of addons']) {
      expect(regular.some((r) => r.addons.includes(mark)), mark).toBe(true);
    }
  });
  test.each(regular.map((r) => [`${golden.lists[r.list].name} #${r.id}`, r] as const))('%s', (_name, r) => {
    expect(expected(addonLayout(values(r), true))).toEqual(actual(r.addons));
    expect(expected(addonLayout(values(r), false))).toEqual(actual(r.addonsNoRefine));
  });
  test('gema mostra o texto da própria pedra por slot (weapon_desc…)', () => {
    const gem = regular.find((r) => r.addons.includes('In weapons'))!;
    const layout = addonLayout(values(gem), true)!;
    const rows = tables(gem.addons).flatMap((b) => b.rows);
    for (const s of layout.singles.filter((x) => x.descText !== null)) {
      expect(rows.find((row) => row.id === s.id)?.text).toBe(s.descText);
    }
  });
});

describe('suiteLayout igual ao suite_html do PHP', () => {
  const suites = recordsOf((r) => golden.lists[r.list].name === 'SUITE_ESSENCE');
  test.each(suites.map((r) => [`SUITE #${r.id}`, r] as const))('%s', (_name, r) => {
    const layout = suiteLayout(values(r));
    const pieces = [...r.suite.matchAll(/<span class="mat[^"]*"><a [^>]*[?&;]id=(\d+)"/g)].map((m) => Number(m[1]));
    const bonus = tables(r.suite).flatMap((b) =>
      b.rows.map((row) => ({ pieces: Number(row.type!.replace(' pieces', '')), addonIds: row.ids ?? [row.id!] }))
    );
    expect(layout?.pieces ?? []).toEqual(pieces);
    expect(layout?.bonus ?? []).toEqual(bonus);
  });
});
