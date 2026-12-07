import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

test('cabeçalho do item: nome, nível, grade, preço, classes e ID', async () => {
  renderAt('/pw155/itens/12');
  expect(await screen.findByRole('heading', { level: 1, name: '☆Lâmina de Ferro Revestido' })).toBeInTheDocument();
  const sheet = screen.getByRole('group', { name: 'Ficha do item' });
  expect(within(sheet).getByText('Nível exigido').nextSibling).toHaveTextContent('9');
  expect(within(sheet).getByText('Preço').nextSibling).toHaveTextContent('80 / 1.440');
  const chip = (name: string) => within(sheet).getAllByText(name).find((el) => el.classList.contains('tag'))!;
  await within(sheet).findAllByText('Guerreiro');
  expect(chip('Guerreiro')).toHaveClass('is-on');
  expect(chip('Retalhador')).not.toHaveClass('is-on');
  await waitFor(() => expect(document.title).toBe('☆Lâmina de Ferro Revestido · PW Database'));
});

test('abas Stats/Addons/Refino com teclado', async () => {
  renderAt('/pw155/itens/12');
  const tabs = await screen.findByRole('tablist', { name: 'Detalhes do item' });
  expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Stats', 'Addons', 'Refino']);
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Taxa de ataque');
  within(tabs).getByRole('tab', { name: 'Stats' }).focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(within(tabs).getByRole('tab', { name: 'Addons' })).toHaveAttribute('aria-selected', 'true');
});

test('painéis: criado com (receita, materiais, NPCs) e vendido por', async () => {
  renderAt('/pw155/itens/12');
  const crafted = await screen.findByRole('region', { name: /Criado com/ });
  expect(within(crafted).getAllByRole('link').length).toBeGreaterThan(3);
  expect(screen.getByRole('region', { name: /Vendido por/ })).toHaveTextContent('Produtos à Venda');
});

test('limite de 300 linhas com o total', async () => {
  renderAt('/pw155/itens/15461');
  const used = await screen.findByRole('region', { name: /Usado em receitas/ });
  expect(used).toHaveTextContent('Mostrando 300 de 306.');
});

test('aba Conjunto com as peças', async () => {
  renderAt('/pw155/itens/28506');
  await userEvent.click(await screen.findByRole('tab', { name: 'Conjunto' }));
  const panel = screen.getByRole('tabpanel');
  expect(within(panel).getByRole('link', { name: 'Poeira Catastrófica' })).toBeInTheDocument();
  expect(within(panel).getAllByRole('link', { name: /Ferrão da Catástrofe/ }).length).toBeGreaterThan(0);
});

test('item inexistente', async () => {
  renderAt('/pw155/itens/999');
  expect(await screen.findByRole('heading', { name: 'Item #999 não encontrado' })).toBeInTheDocument();
});

test('"Usado por" diz ao leitor de tela só as classes que podem usar', async () => {
  renderAt('/pw155/itens/12');
  const sheet = await screen.findByRole('group', { name: 'Ficha do item' });
  const chips = await within(sheet).findByRole('list', { name: 'Classes que podem usar' });
  const names = within(chips).getAllByRole('listitem').map((li) => li.textContent);
  expect(names).toContain('Guerreiro');
  expect(names).not.toContain('Retalhador');
  expect(names).toHaveLength(9);
});
