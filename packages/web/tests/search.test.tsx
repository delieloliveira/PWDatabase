import { screen, waitFor, within } from '@testing-library/react';
import { renderAt } from './renderAt';

test('ID de item leva ao item', async () => {
  const app = renderAt('/pw155/busca?q=12');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155/itens/12'));
});

test('ID de quest leva à quest', async () => {
  const app = renderAt('/pw155/busca?q=1');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155/quests/1'));
});

test('texto: itens, quests e outros registros', async () => {
  renderAt('/pw155/busca?q=Espada');
  expect(await screen.findByRole('heading', { level: 1, name: 'Busca: Espada' })).toBeInTheDocument();
  const items = await screen.findByRole('region', { name: /^Itens/ });
  expect(within(items).getAllByRole('link', { name: 'Espada' })[0]).toHaveAttribute('href', expect.stringMatching(/^\/pw155\/itens\/\d+$/));
  expect(screen.getByRole('region', { name: /^Quests/ })).toBeInTheDocument();
  const others = screen.getByRole('region', { name: /Monstros, NPCs, receitas e outros registros/ });
  expect(within(others).getAllByRole('link')[0]).toHaveAttribute('href', expect.stringMatching(/^\/pw155\/receitas\/\d+$/));
});

test('sem texto: instrução', async () => {
  renderAt('/pw155/busca');
  expect(await screen.findByText(/Digite o nome de um item/)).toBeInTheDocument();
});

test('registro genérico: loja com o que vende', async () => {
  renderAt('/pw155/registros/40/2241');
  expect(await screen.findByRole('heading', { level: 1, name: 'Produtos à Venda' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: /Vende/ })).toHaveTextContent('Punho Rachador de Penhascos');
});

test('registro com página própria redireciona', async () => {
  const app = renderAt('/pw155/registros/3/12');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155/itens/12'));
});
