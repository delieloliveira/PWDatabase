import { screen, within } from '@testing-library/react';
import { renderAt } from './renderAt';

describe('página da quest no padrão da página de item', () => {
  test('caminho: Quests › quests-mãe › atual (436)', async () => {
    renderAt('/pw155/quests/436');
    const path = await screen.findByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'Quests' })).toHaveAttribute('href', '/pw155/quests');
    expect(within(path).getByRole('link', { name: 'Fazer Armas' })).toHaveAttribute('href', '/pw155/quests/74');
    expect(within(path).getByRole('link', { name: 'Procurar Materiais' })).toHaveAttribute('href', '/pw155/quests/433');
    expect(within(path).getByText('Quest #436')).toHaveAttribute('aria-current', 'page');
  });

  test('herói: nome colorido, tags, descrição e a visão geral como fatos (1518)', async () => {
    renderAt('/pw155/quests/1518');
    const hero = await screen.findByRole('region', { name: 'Orelhas dos Guerreiros' });
    for (const tag of ['Nível 48–53', 'ID 1518']) expect(within(hero).getByText(tag)).toBeInTheDocument();
    expect(within(hero).getByRole('group', { name: 'Descrição' })).toBeInTheDocument();
    expect(within(hero).getByText('Início').nextSibling).toHaveTextContent('Guarda Xong Shili');
    expect(within(hero).getByText('Entrega')).toBeInTheDocument();
  });

  test('tempo limite vira tag do herói (21999)', async () => {
    renderAt('/pw155/quests/21999');
    const hero = await screen.findByRole('region', { name: 'Nas Ruínas da Selva' });
    expect(within(hero).getByText('Tempo limite 02:00:00')).toHaveClass('tag');
  });

  test('navegação das seções (1518)', async () => {
    renderAt('/pw155/quests/1518');
    const nav = await screen.findByRole('navigation', { name: 'Seções da página' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Objetivos', 'Recompensas', 'Diálogos3', 'Dados brutos']);
  });

  test('objetivos: monstro em cartão com o item a coletar (1518)', async () => {
    renderAt('/pw155/quests/1518');
    const obj = await screen.findByRole('region', { name: 'Objetivos' });
    const card = within(within(obj).getByRole('list', { name: 'Monstros' })).getByRole('link', { name: 'Espadachim Minotauro' }).closest('li')!;
    expect(card).toHaveTextContent('coletar');
    expect(card).toHaveTextContent('Orelhas de Espadachim-búfalo');
    expect(card).toHaveTextContent('×10');
  });

  test('recompensas: valores e itens em cartões com a chance (1518)', async () => {
    renderAt('/pw155/quests/1518');
    const rewards = await screen.findByRole('region', { name: 'Recompensas' });
    expect(within(rewards).getByText('Experiência').nextSibling).toHaveTextContent('256.150');
    const list = within(rewards).getByRole('list', { name: 'Um destes (sorteado)' });
    expect(within(list).getByText('Fragmento de Pedra Imortal').closest('li')).toHaveTextContent('70%');
  });

  test('diálogos e configurações recolhidos, com âncoras (1467)', async () => {
    renderAt('/pw155/quests/1467');
    await screen.findByRole('region', { name: 'Recompensas' });
    expect(document.getElementById('dialogos')?.tagName).toBe('DETAILS');
    expect(document.getElementById('dados')?.tagName).toBe('DETAILS');
  });
});
