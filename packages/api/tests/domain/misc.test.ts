import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { classIdsFromConfig, classesOfMask } from '../../src/domain/classes.js';
import { sumDrops } from '../../src/domain/drops.js';
import { sortQuests } from '../../src/domain/quests.js';
import { orderBy, sortName, type SortColumn } from '../../src/domain/sort.js';

const golden = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'golden', 'misc.json'), 'utf8'));

describe('orderBy igual ao sort_sql do PHP', () => {
  const cols: Record<string, SortColumn> = {
    name: sortName('name'),
    type: {
      sql: `COALESCE((SELECT t.name FROM type_name t WHERE t.list = item.list AND t.kind = 'sub' AND t.id = item.sub),
                                  (SELECT l.label FROM el_list l WHERE l.idx = item.list))`,
    },
    lv: { sql: 'req_level', blank: 'req_level IS NULL', numeric: true },
    grade: { sql: 'grade', blank: 'grade IS NULL', numeric: true },
    id: { sql: 'id', numeric: true },
    multi: { sql: ['a', 'b'], numeric: true },
  };
  test.each(golden.sorts.map((s: { sort: string; dir: string; sql: string }) => [`${s.sort || '(nenhuma)'} ${s.dir}`, s]))(
    '%s',
    (_n, s: { sort: string; dir: string; sql: string }) => {
      const dir = s.dir === 'desc' ? 'desc' : 'asc';
      expect(orderBy(cols, s.sort || undefined, dir, 'DEFAULT', 'name, id', golden.natural)).toBe(s.sql);
    }
  );
  test('sem natural_sort_key no banco, ordem de texto simples', () =>
    expect(orderBy(cols, 'type', 'asc', 'D', 'name, id', false)).not.toContain('natural_sort_key'));
});

describe('classes', () => {
  const ids = classIdsFromConfig(golden.classRows);
  test('ids das classes vêm do CHARRACTER_CLASS_CONFIG, como class_names()', () =>
    expect(ids.map((c) => c.id)).toEqual(Object.keys(golden.classNames).map(Number)));
  test('sem a lista: as 8 primeiras classes', () => expect(classIdsFromConfig([]).map((c) => c.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]));
  test('ids fora de 0–31 são ignorados', () =>
    expect(classIdsFromConfig([{ name: 'x', classId: 40 }, { name: 'y', classId: 2 }]).map((c) => c.id)).toEqual([2]));
  test.each(golden.chips.map((c: { mask: number }) => [c.mask, c]))('máscara %s igual ao class_chips', (_m, c: { mask: number; all: boolean; none: boolean; on: number }) => {
    const r = classesOfMask(c.mask, ids.map((x) => x.id));
    expect(r.all).toBe(c.all);
    expect(r.ids.length === 0).toBe(c.none);
    if (!c.all) expect(r.ids.length).toBe(c.on);
  });
});

describe('sumDrops', () => {
  test('o mesmo item em vários slots do mesmo monstro: chances somadas; ordem decrescente e estável', () => {
    const rows = [
      { srcList: 1, srcId: 10, prob: 0.1 },
      { srcList: 1, srcId: 20, prob: 0.3 },
      { srcList: 1, srcId: 10, prob: 0.25 },
      { srcList: 1, srcId: 30, prob: 0.3 },
      { srcList: 2, srcId: 10, prob: 0.05 },
    ];
    expect(sumDrops(rows).map((r) => [r.srcList, r.srcId, Number(r.prob.toFixed(4))])).toEqual([
      [1, 10, 0.35],
      [1, 20, 0.3],
      [1, 30, 0.3],
      [2, 10, 0.05],
    ]);
  });
});

test('sortQuests: por nível mínimo e depois id', () =>
  expect(
    sortQuests([
      { lvlMin: 10, id: 5 },
      { lvlMin: 1, id: 9 },
      { lvlMin: 10, id: 2 },
    ])
  ).toEqual([
    { lvlMin: 1, id: 9 },
    { lvlMin: 10, id: 2 },
    { lvlMin: 10, id: 5 },
  ]));
