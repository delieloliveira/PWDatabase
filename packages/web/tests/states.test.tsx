import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { renderAt } from './renderAt';
import { server } from './server';
import searchEspada from './fixtures/search-espada.json';

describe('busca com o texto cru da URL', () => {
  test.each(['1e1', 'true', 'null', '[1]'])('?q=%s busca exatamente esse texto', async (q) => {
    let asked: string | null = null;
    server.use(
      http.get('*/api/:ds/search', ({ request }) => {
        asked = new URL(request.url).searchParams.get('q');
        return HttpResponse.json({ items: { rows: [], total: 0, page: 1, perPage: 50 }, quests: { rows: [], more: false }, records: { rows: [], more: false } });
      })
    );
    renderAt(`/pw155/busca?q=${encodeURIComponent(q)}`);
    expect(await screen.findByRole('heading', { level: 1, name: `Busca: ${q}` })).toBeInTheDocument();
    await waitFor(() => expect(asked).toBe(q));
  });

  test('além da última página mostra o pager para voltar', async () => {
    server.use(
      http.get('*/api/:ds/search', () => HttpResponse.json({ ...searchEspada, items: { rows: [], total: 297, page: 99, perPage: 50 }, quests: { rows: [], more: false }, records: { rows: [], more: false } }))
    );
    renderAt('/pw155/busca?q=Espada&page=99');
    expect((await screen.findAllByText('página 99 de 6 · 297 no total'))[0]).toBeInTheDocument();
  });
});

test('lista carregando: aria-busy e aviso', async () => {
  server.use(
    http.get('*/api/:ds/monsters', async () => {
      await delay('infinite');
      return HttpResponse.json({});
    })
  );
  renderAt('/pw155/monstros');
  expect(await screen.findByText('Carregando…')).toBeInTheDocument();
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
});

test('filtro recusado pela API (400): aviso em vez de lista', async () => {
  server.use(http.get('*/api/:ds/monsters', () => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 })));
  renderAt('/pw155/monstros?q=x');
  expect(await screen.findByRole('alert')).toHaveTextContent('Filtro inválido');
});

test('falha só da árvore de itens: aviso, e a lista continua', async () => {
  server.use(http.get('*/api/:ds/items/tree', () => HttpResponse.json({ code: 'DATABASE_ERROR' }, { status: 500 })));
  renderAt('/pw155/itens?g=weapons');
  expect(await screen.findByRole('link', { name: 'Espada do Teste' })).toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os tipos');
});

test('trocar de item volta para a primeira aba', async () => {
  const app = renderAt('/pw155/itens/28506');
  await userEvent.click(await screen.findByRole('tab', { name: 'Conjunto' }));
  await app.router.navigate({ to: '/{-$lang}/$version/itens/$id', params: { version: 'pw155', id: '12' } });
  const tabs = await screen.findByRole('tablist', { name: 'Detalhes do item' });
  await waitFor(() => expect(within(tabs).getByRole('tab', { name: 'Stats' })).toHaveAttribute('aria-selected', 'true'));
});

test.each([
  ['quests', '*/api/:ds/quests', '/pw155/quests?q=x'],
  ['busca', '*/api/:ds/search', '/pw155/busca?q=x'],
])('filtro recusado pela API (400) em %s: aviso de filtro inválido', async (_n, api, url) => {
  server.use(http.get(api, () => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 })));
  renderAt(url);
  expect(await screen.findByRole('alert')).toHaveTextContent('Filtro inválido');
});
