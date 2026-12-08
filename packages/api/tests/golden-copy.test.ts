import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// o web tem a sua cópia do golden de helpers; depois de regerar (generate.sh helpers), copie para lá
test('cópia do golden no web igual à da API', () => {
  const read = (...p: string[]) => readFileSync(join(import.meta.dirname, '..', '..', ...p), 'utf8');
  expect(read('web', 'tests', 'golden', 'helpers.json')).toBe(read('api', 'tests', 'golden', 'helpers.json'));
});
