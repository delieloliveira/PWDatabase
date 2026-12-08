import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

test('cabeçalho: marca, busca, Versão e as abas das seções; sem barra lateral', async () => {
  renderAt('/pw155/itens/16082');
  const header = await screen.findByRole('banner');
  expect(within(header).getByRole('link', { name: 'PW Database' })).toHaveAttribute('href', '/pw155');
  expect(within(header).getByRole('search', { name: 'Buscar no site' })).toBeInTheDocument();
  expect(within(header).getByRole('combobox', { name: 'Versão' })).toBeInTheDocument();
  const tabs = within(header).getByRole('navigation', { name: 'Principal' });
  expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual(['Itens', 'Monstros', 'NPCs', 'Recursos', 'Receitas', 'Quests', 'Mapas']);
  await waitFor(() => expect(within(tabs).getByRole('link', { name: 'Itens' })).toHaveAttribute('aria-current', 'page'));
  expect(screen.queryByRole('complementary')).toBeNull();
});

test('atalho "/" leva o foco para a busca', async () => {
  // página sem campo com foco automático (a home foca a busca grande dela)
  renderAt('/pw155/itens/16082');
  await screen.findByRole('heading', { level: 1, name: '★Embarcação Benevolente' });
  const box = screen.getByRole('searchbox', { name: 'Buscar itens, monstros, NPCs, quests ou ID' });
  expect(box).not.toHaveFocus();
  await userEvent.keyboard('/');
  expect(box).toHaveFocus();
  expect(box).toHaveValue('');
});

test('"/" digitado num campo de texto é só texto', async () => {
  renderAt('/pw155/monstros');
  const filter = await screen.findByRole('searchbox', { name: 'Nome do monstro' });
  await userEvent.type(filter, 'a/b');
  expect(filter).toHaveValue('a/b');
  expect(filter).toHaveFocus();
});
