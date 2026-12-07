import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { fieldIsAddon, fieldIsClassMask, fieldMayBeItem } from '../../src/domain/fields.js';
import { combineRecord, parseRecordData } from '../../src/domain/record.js';

const golden: Record<string, string> = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'golden', 'fields.json'), 'utf8')
);

describe('classificação de campos igual à do PHP (todos os campos do pw155)', () => {
  const names = Object.keys(golden);
  test('há campos suficientes no golden', () => expect(names.length).toBeGreaterThan(10_000));

  test('fieldIsAddon', () => {
    const wrong = names.filter((f) => fieldIsAddon(f) !== (golden[f][0] === 'a'));
    expect(wrong).toEqual([]);
  });
  test('fieldMayBeItem', () => {
    const wrong = names.filter((f) => fieldMayBeItem(f) !== (golden[f][1] === 'i'));
    expect(wrong).toEqual([]);
  });
  test('fieldIsClassMask', () => {
    const wrong = names.filter((f) => fieldIsClassMask(f) !== (golden[f][2] === 'c'));
    expect(wrong).toEqual([]);
  });
});

describe('parseRecordData', () => {
  test('inteiro só quando o texto do JSON é inteiro (como is_int do PHP)', () => {
    expect(parseRecordData('[1, 1.0, 0.5, "x", null, -3, 2e3]').map((v) => v.int)).toEqual([
      true,
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
  });
  test('combineRecord junta nomes e valores', () => {
    const v = combineRecord(['ID', 'level'], parseRecordData('[7, 30]'));
    expect(v.get('level')).toEqual({ int: true, value: 30 });
  });
});
