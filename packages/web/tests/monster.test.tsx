import { screen, within } from '@testing-library/react';
import { renderAt } from './renderAt';

describe('página do monstro no padrão da página de item (986)', () => {
  test('caminho: Monstros › tipo (filtra a lista)', async () => {
    renderAt('/pw155/monstros/986');
    const path = await screen.findByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'Monstros' })).toHaveAttribute('href', '/pw155/monstros');
    expect(within(path).getByText('Monstro Búfalo')).toHaveAttribute('aria-current', 'page');
  });

  test('herói: nome, tags (nível, comportamento, ID) e fatos', async () => {
    renderAt('/pw155/monstros/986');
    const hero = await screen.findByRole('region', { name: 'Espadachim Minotauro' });
    expect(within(hero).getByRole('heading', { level: 1, name: 'Espadachim Minotauro' })).toBeInTheDocument();
    for (const tag of ['Nível 47', 'Agressivo', 'ID 986']) expect(within(hero).getByText(tag)).toBeInTheDocument();
    expect(within(hero).getByText('Capturado como').nextSibling).toHaveTextContent('Emb. de Espad. Minotauro');
    expect(within(hero).getByText('Onde')).toBeInTheDocument();
  });

  test('navegação das seções com contagens', async () => {
    renderAt('/pw155/monstros/986');
    const nav = await screen.findByRole('navigation', { name: 'Seções da página' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Stats',
      'Drops23',
      'Habilidades2',
      'Quests5',
      'Localizações31',
      'Dados brutos',
    ]);
  });

  test('stats agrupadas em Combate, Movimento e Recompensa', async () => {
    renderAt('/pw155/monstros/986');
    const stats = await screen.findByRole('region', { name: 'Stats' });
    expect(within(stats).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Combate', 'Movimento', 'Recompensa']);
    expect(within(stats).getByText('HP').nextSibling).toHaveTextContent('6.701');
    expect(within(stats).getByText('Moedas').nextSibling).toHaveTextContent('142 ± 112');
    expect(within(stats).getByText('Defesa mágica').nextSibling).toHaveTextContent('Água 937');
    expect(within(stats).queryByText('Nível')).toBeNull();
  });

  test('drops em cartões com a chance', async () => {
    renderAt('/pw155/monstros/986');
    const drops = await screen.findByRole('region', { name: 'Drops' });
    const list = within(drops).getByRole('list', { name: 'Itens' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(23);
    expect(within(list).getByText('Gota de Orvalho').closest('li')).toHaveTextContent('33,05%');
    expect(drops).toHaveTextContent('Itens por sorteio');
  });

  test('habilidades e quests em cartões', async () => {
    renderAt('/pw155/monstros/986');
    const skills = await screen.findByRole('region', { name: 'Habilidades' });
    expect(within(skills).queryByRole('table')).toBeNull();
    const ira = within(within(skills).getByRole('list', { name: 'Habilidades' })).getByText('Ira').closest('li')!;
    expect(ira).toHaveTextContent('abaixo de 50% do HP');
    const quests = screen.getByRole('region', { name: 'Quests' });
    expect(within(quests).queryByRole('table')).toBeNull();
    expect(within(quests).getByRole('link', { name: 'Valorianos Taurocs' }).closest('li')).toHaveTextContent('Nível 41–50');
  });

  test('localizações e dados brutos com âncora', async () => {
    renderAt('/pw155/monstros/986');
    const loc = await screen.findByRole('region', { name: /Localizações/ });
    expect(loc).toHaveAttribute('id', 'localizacoes');
    expect(document.getElementById('dados')?.tagName).toBe('DETAILS');
  });
});
