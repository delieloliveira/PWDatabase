import { screen, waitFor } from '@testing-library/react';
import { legacyTarget } from '../src/legacy';
import { DATASETS } from './fixtures';
import { renderAt } from './renderAt';

describe('legacyTarget: index.php?p=… do PHP → rota nova', () => {
  const t = (q: Record<string, unknown>) => legacyTarget(q, DATASETS);
  test('item, monstro, quest e mapa', () => {
    expect(t({ ds: 'pw155', p: 'item', id: 12 })).toEqual({ path: '/pw155/itens/12', search: {} });
    expect(t({ p: 'mob', id: '986' })).toEqual({ path: '/pw155/monstros/986', search: {} });
    expect(t({ p: 'quest', id: 23 })).toEqual({ path: '/pw155/quests/23', search: {} });
    expect(t({ p: 'map', m: 'world', t: 'npc' })).toEqual({ path: '/pw155/mapas/world', search: { aba: 'npc' } });
    expect(t({ p: 'rec', l: 40, id: 2241 })).toEqual({ path: '/pw155/registros/40/2241', search: {} });
  });
  test('lista com página e ordem (pg vira page)', () =>
    expect(t({ p: 'items', g: 'weapons', l: 3, pg: 2, sort: 'lv', dir: 'desc' })).toEqual({
      path: '/pw155/itens',
      search: { g: 'weapons', l: '3', page: '2', sort: 'lv', dir: 'desc' },
    }));
  test('filtros das listas de entidade', () => {
    expect(t({ p: 'mobs', q: 'Aranha', lv: '30-39', all: 1 })).toEqual({ path: '/pw155/monstros', search: { q: 'Aranha', lv: '30-39', all: '1' } });
    expect(t({ p: 'recipes', maj: 'Novos Itens' })).toEqual({ path: '/pw155/receitas', search: { maj: 'Novos Itens' } });
    expect(t({ p: 'search', q: 'Espada' })).toEqual({ path: '/pw155/busca', search: { q: 'Espada' } });
  });
  test('ds desconhecido → Versão padrão; p desconhecido → home', () => {
    expect(t({ ds: 'nada', p: 'item', id: 1 }).path).toBe('/pw155/itens/1');
    expect(t({ p: 'xyz' })).toEqual({ path: '/pw155', search: {} });
  });
});

test.each([
  ['/index.php?ds=pw155&p=mob&id=986', '/pw155/monstros/986'],
  ['/pwdb/index.php?p=quest&id=23', '/pw155/quests/23'],
  ['/?p=item&id=12', '/pw155/itens/12'],
  ['/pwdb/', '/pw155'],
])('link antigo %s → %s', async (from, to) => {
  const app = renderAt(from);
  await waitFor(() => expect(app.router.state.location.pathname).toBe(to));
});

test('ids inválidos: não encontrado sem chamar a API', async () => {
  renderAt('/pw155/monstros/abc');
  expect(await screen.findByRole('heading', { name: 'Monstro #abc não encontrado' })).toBeInTheDocument();
});

test('id negativo de item: não encontrado', async () => {
  renderAt('/pw155/itens/-1');
  expect(await screen.findByRole('heading', { name: 'Item #-1 não encontrado' })).toBeInTheDocument();
});

test('/pw155/foo (seção inexistente) é não encontrado, e não /foo', async () => {
  const app = renderAt('/pw155/foo');
  expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  expect(app.router.state.location.pathname).toBe('/pw155/foo');
  await waitFor(() => expect(document.title).toBe('Página não encontrada · PW Database'));
});

test('redirecionamento de idioma mantém o #hash', async () => {
  const app = renderAt('/xx/pw155#topo');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155'));
  expect(app.router.state.location.hash).toBe('topo');
});
