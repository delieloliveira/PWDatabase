import { screen, within } from '@testing-library/react';
import { renderAt } from './renderAt';

describe('página da receita no padrão da página de item (4983)', () => {
  test('caminho com links e o último degrau como página atual', async () => {
    renderAt('/pw155/receitas/4983');
    const path = await screen.findByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'Receitas' })).toHaveAttribute('href', '/pw155/receitas');
    expect(within(path).getByRole('link', { name: 'Fabricação de Postura do Clã' }).getAttribute('href')).toMatch(/^\/pw155\/receitas\?maj=/);
    expect(within(path).getByText('Receita para Aprimorar Arma')).toHaveAttribute('aria-current', 'page');
  });

  test('herói: nome, tags e fatos da receita', async () => {
    renderAt('/pw155/receitas/4983');
    const hero = await screen.findByRole('region', { name: 'Espada Mágica' });
    expect(within(hero).getByRole('heading', { level: 1, name: 'Espada Mágica' })).toBeInTheDocument();
    expect(within(hero).getByText('ID 4983')).toBeInTheDocument();
    const fact = (label: string) => within(hero).getByText(label).nextSibling;
    expect(fact('Taxa')).toHaveTextContent('20.000.000 moedas');
    expect(fact('Tempo de criação')).toHaveTextContent('18 s');
    expect(fact('Taxa de aprimoramento')).toHaveTextContent('50%');
  });

  test('navegação das seções com contagens', async () => {
    renderAt('/pw155/receitas/4983');
    const nav = await screen.findByRole('navigation', { name: 'Seções da página' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Faz', 'Materiais4', 'Criado em1', 'Dados brutos']);
  });

  test('faz e materiais em cartões', async () => {
    renderAt('/pw155/receitas/4983');
    const makes = await screen.findByRole('region', { name: 'Faz' });
    expect(within(within(makes).getByRole('list', { name: 'Itens' })).getByRole('listitem')).toHaveTextContent('★★Conversa da Natureza');
    const mats = screen.getByRole('region', { name: 'Materiais' });
    expect(within(mats).getByText('Aprimora · 1')).toBeInTheDocument();
    expect(within(mats).getByText('Materiais · 3')).toBeInTheDocument();
    const upgrade = within(mats).getByRole('region', { name: 'Aprimora' });
    expect(within(upgrade).getAllByRole('listitem')).toHaveLength(1);
    const list = within(mats).getByRole('list', { name: 'Materiais' });
    expect(within(list).getByText('Moeda Memorial').closest('li')).toHaveTextContent('×999');
    expect(within(mats).queryByRole('table')).toBeNull();
  });

  test('criado em: serviço e NPCs em cartões', async () => {
    renderAt('/pw155/receitas/4983');
    const made = await screen.findByRole('region', { name: 'Criado em' });
    expect(within(made).getByText('1 NPC')).toBeInTheDocument();
    expect(within(made).getByRole('link', { name: 'Moldando a Alma' })).toBeInTheDocument();
    const npcs = within(made).getByRole('list', { name: 'NPCs' });
    expect(within(npcs).getByRole('link', { name: 'Forja da Perdição' }).closest('li')).toBeInTheDocument();
  });

  test('dados brutos com âncora', async () => {
    renderAt('/pw155/receitas/4983');
    await screen.findByRole('region', { name: 'Faz' });
    expect(document.getElementById('dados')?.tagName).toBe('DETAILS');
  });
});
