import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

test('lista de itens: título do Grupo, árvore com contagens e pager', async () => {
  renderAt('/pw155/itens?g=weapons&page=2');
  expect(await screen.findByRole('heading', { level: 1, name: 'Armas' })).toBeInTheDocument();
  const tree = screen.getByRole('navigation', { name: 'Tipos de item' });
  expect(within(tree).getByRole('link', { name: 'Todos: Armas' })).toHaveAttribute('href', '/pw155/itens?g=weapons');
  expect(await within(tree).findByRole('link', { name: 'Arma' })).toHaveAttribute('href', '/pw155/itens?g=weapons&l=3');
  // subtipos fechados até abrir pelo botão (a lista não está ativa)
  expect(within(tree).queryByRole('link', { name: /Espada Longa/ })).toBeNull();
  await userEvent.click(within(tree).getByRole('button', { name: 'Subtipos de Arma' }));
  expect(within(tree).getByRole('button', { name: 'Subtipos de Arma' })).toHaveAttribute('aria-expanded', 'true');
  expect(within(tree).getByRole('link', { name: /Espada Longa/ })).toHaveAttribute('href', '/pw155/itens?g=weapons&l=3&maj=13&sub=96');
  expect((await screen.findAllByText('página 2 de 53 · 2.611 no total'))[0]).toBeInTheDocument();
});

test('linhas: link do item, tipo (subtipo ou lista) e números', async () => {
  renderAt('/pw155/itens?g=weapons');
  const link = await screen.findByRole('link', { name: 'Espada do Teste' });
  expect(link).toHaveAttribute('href', '/pw155/itens/16083');
  const row = link.closest('tr')!;
  expect(within(row).getByText('Espada Longa')).toBeInTheDocument();
  const row2 = screen.getByRole('link', { name: 'Lâmina Sem Tipo' }).closest('tr')!;
  expect(within(row2).getByText('Arma')).toBeInTheDocument();
});

test('cabeçalho ordenável: 1º clique ascendente, 2º descendente, volta para a página 1', async () => {
  const app = renderAt('/pw155/itens?g=weapons&page=2');
  await userEvent.click(await screen.findByRole('link', { name: 'Nível' }));
  await waitFor(() => expect(app.router.state.location.search).toEqual({ g: 'weapons', sort: 'lv', dir: 'asc' }));
  expect(screen.getByRole('columnheader', { name: 'Nível' })).toHaveAttribute('aria-sort', 'ascending');
  await userEvent.click(screen.getByRole('link', { name: 'Nível' }));
  await waitFor(() => expect(app.router.state.location.search).toEqual({ g: 'weapons', sort: 'lv', dir: 'desc' }));
  expect(screen.getByRole('columnheader', { name: 'Nível' })).toHaveAttribute('aria-sort', 'descending');
});

test('Grupo inválido volta para a home', async () => {
  const app = renderAt('/pw155/itens?g=nada');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155'));
});
