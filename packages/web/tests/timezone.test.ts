import { expect, test } from 'vitest';

// datas dos testes (rodapé, importado em…) não dependem do fuso da máquina
test('testes rodam no fuso de São Paulo', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Sao_Paulo');
});
