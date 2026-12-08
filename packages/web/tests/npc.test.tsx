import { screen, within } from '@testing-library/react';
import { renderAt } from './renderAt';

describe('página do NPC no padrão da página de item (2161)', () => {
  test('caminho: NPCs › tipo', async () => {
    renderAt('/pw155/npcs/2161');
    const path = await screen.findByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'NPCs' })).toHaveAttribute('href', '/pw155/npcs');
    expect(within(path).getByText('Geral')).toHaveAttribute('aria-current', 'page');
  });

  test('herói: nome, ID, saudação e fatos', async () => {
    renderAt('/pw155/npcs/2161');
    const hero = await screen.findByRole('region', { name: 'Ferreiro Valmoren Albor' });
    expect(within(hero).getByRole('heading', { level: 1 })).toHaveTextContent('Ferreiro Valmoren Albor');
    expect(within(hero).getByText('ID 2161')).toBeInTheDocument();
    expect(within(hero).getByRole('group', { name: 'Saudação' })).toBeInTheDocument();
    expect(within(hero).getByText('Baseado no monstro').nextSibling).toHaveTextContent('NPC de Função Comercial');
    expect(within(hero).getByText('Serviços').nextSibling).toHaveTextContent('Vende');
    expect(within(hero).getByText('Onde')).toBeInTheDocument();
  });

  test('navegação: um atalho por serviço com páginas, quests e localizações', async () => {
    renderAt('/pw155/npcs/2161');
    const nav = await screen.findByRole('navigation', { name: 'Seções da página' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Vende142',
      'Cria69',
      'Inicia quests2',
      'Conclui quests22',
      'Localizações2',
      'Dados brutos',
    ]);
  });

  test('serviço em cartão: uma subseção por página, itens em cartões', async () => {
    renderAt('/pw155/npcs/2161');
    const sell = await screen.findByRole('region', { name: 'Vende: Produtos à Venda' });
    expect(within(sell).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    const lists = within(sell).getAllByRole('list', { name: 'Itens' });
    expect(within(lists[0]!).getAllByRole('listitem')).toHaveLength(24);
    const make = screen.getByRole('region', { name: /^Cria:/ });
    expect(within(make).getAllByRole('listitem').some((li) => li.textContent?.includes('☆Espadas Duplas de Yuan Yang'))).toBe(true);
  });

  test('quests em cartões', async () => {
    renderAt('/pw155/npcs/2161');
    const starts = await screen.findByRole('region', { name: 'Inicia quests' });
    expect(within(starts).queryByRole('table')).toBeNull();
    expect(within(starts).getByRole('link', { name: 'Procurar Materiais' }).closest('li')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Conclui quests' })).toBeInTheDocument();
    expect(document.getElementById('localizacoes')).not.toBeNull();
    expect(document.getElementById('dados')?.tagName).toBe('DETAILS');
  });
});
