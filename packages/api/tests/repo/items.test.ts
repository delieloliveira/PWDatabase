import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { itemPage, itemTree } from '../../src/repo/items.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { devPool, withDb } from './devdb.js';

const ref = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'items.pw155.json'), 'utf8'));

withDb('lista de itens igual à do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  test('g=weapons, página 1 na ordem padrão', async () => {
    const p = await itemPage(repo, { g: 'weapons', page: 1, dir: 'asc' });
    expect(p.rows.map((r) => r.id)).toEqual(ref.weapons.ids);
    expect(p.total).toBe(ref.weapons.total);
    expect(p.perPage).toBe(50);
  });
  test('ordenado por nível exigido decrescente, página 2', async () => {
    const p = await itemPage(repo, { g: 'weapons', page: 2, sort: 'lv', dir: 'desc' });
    expect(p.rows.map((r) => r.id)).toEqual(ref.weaponsLvDescPage2.ids);
  });
  test('filtro por lista, tipo e subtipo, por nome', async () => {
    const p = await itemPage(repo, { g: 'weapons', l: 3, maj: 13, sub: 96, page: 1, sort: 'name', dir: 'asc' });
    expect(p.rows.map((r) => r.id)).toEqual(ref.weaponMajorSub.ids);
    expect(p.total).toBe(ref.weaponMajorSub.total);
  });
  test('árvore: listas com as contagens do PHP; tipos somam o total', async () => {
    const t = await itemTree(repo, 'weapons');
    expect(t.lists.map((l) => ({ label: l.label, count: l.count }))).toEqual(ref.weapons.tree);
    for (const l of t.lists) expect(l.majors.reduce((s, m) => s + m.count, 0)).toBe(l.count);
  });
  test('página além do fim: vazia, com o total certo', async () => {
    const p = await itemPage(repo, { g: 'weapons', page: 999, dir: 'asc' });
    expect(p.rows).toEqual([]);
    expect(p.total).toBe(ref.weapons.total);
  });
  test('sort desconhecido: ordem padrão', async () => {
    const p = await itemPage(repo, { g: 'weapons', page: 1, sort: 'id; DROP TABLE item', dir: 'desc' });
    expect(p.rows.map((r) => r.id)).toEqual(ref.weapons.ids);
  });
  test('grupo inválido → NotFoundError', async () => {
    await expect(itemTree(repo, 'nada')).rejects.toBeInstanceOf(NotFoundError);
    await expect(itemPage(repo, { g: 'nada', page: 1, dir: 'asc' })).rejects.toBeInstanceOf(NotFoundError);
  });
  test('linhas trazem lista e subtipo para a coluna Tipo', async () => {
    const p = await itemPage(repo, { g: 'weapons', l: 3, maj: 13, sub: 96, page: 1, dir: 'asc' });
    expect(p.rows[0]).toMatchObject({ list: 3, listName: 'WEAPON_ESSENCE', sub: 96, subName: expect.any(String) });
  });
});
