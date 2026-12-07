import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { mapBounds, showHeight, showX, showY } from '../../src/domain/coords.js';

const golden = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'golden', 'coords.json'), 'utf8'));

test.each(golden.x as [number, number][])('showX(%s) = %s', (x, want) => expect(showX(x)).toBe(want));
test.each(golden.y as [number, number][])('showY(%s) = %s', (z, want) => expect(showY(z)).toBe(want));
test.each(golden.h as [number, number][])('showHeight(%s) = %s', (y, want) => expect(showHeight(y)).toBe(want));
test.each(golden.bounds.map((b: { rows: number; cols: number }, i: number) => [i, b]))(
  'mapBounds caso %s',
  (_i, b: { rows: number; cols: number; points: { x: number; z: number }[]; bounds: number[] }) =>
    expect(mapBounds(b.rows > 0 ? { rows: b.rows, cols: b.cols } : null, b.points)).toEqual(b.bounds)
);

// Nenhum mapa do pw155 tem rows_/cols_; caso calculado pela fórmula de map_bounds (cols × 512, rows × 512).
test('mapBounds com tamanho: cols 3 × rows 2', () => expect(mapBounds({ rows: 2, cols: 3 }, [])).toEqual([246, 447, 553, 652]));
