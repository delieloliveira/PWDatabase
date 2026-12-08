import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

describe('listas', () => {
  test('monstros: tabela, link e filtros na URL (voltam para a página 1)', async () => {
    const app = renderAt('/pw155/monstros?page=3');
    expect(await screen.findByRole('heading', { level: 1, name: 'Monstros' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: '#11604' })).toHaveAttribute('href', '/pw155/monstros/11604');
    const level = screen.getByRole('combobox', { name: 'Nível' });
    expect(within(level).getAllByRole('option')).toHaveLength(14);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Nome do monstro' }), 'Aranha');
    await userEvent.selectOptions(level, '30-39');
    await userEvent.click(screen.getByRole('checkbox', { name: /fora dos mapas/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    await waitFor(() => expect(app.router.state.location.search).toEqual({ q: 'Aranha', lv: '30-39', all: 'true' }));
  });

  test('NPCs: filtro de mapa', async () => {
    renderAt('/pw155/npcs?m=world');
    expect(await screen.findByRole('link', { name: 'Ajudante Li Yuan' })).toHaveAttribute('href', '/pw155/npcs/14699');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Mapa' })).toHaveValue('world'));
  });

  test('recursos: link e filtro vazio', async () => {
    renderAt('/pw155/recursos');
    expect(await screen.findByRole('link', { name: /Agérato/ })).toHaveAttribute('href', '/pw155/recursos/3536');
  });

  test('receitas: trocar o tipo limpa o subtipo', async () => {
    const app = renderAt('/pw155/receitas?maj=Novos%20Itens&sub=X');
    const type = await screen.findByRole('combobox', { name: 'Tipo' });
    // o valor da URL já é uma opção antes de os tipos chegarem: espera a opção que vai ser escolhida
    await within(type).findByRole('option', { name: '+Chance de Refino' });
    await userEvent.selectOptions(type, '+Chance de Refino');
    await waitFor(() => expect(app.router.state.location.search).toEqual({ maj: '+Chance de Refino' }));
  });
});

describe('detalhes', () => {
  test('monstro: ficha, drops, skills por HP e localizações', async () => {
    renderAt('/pw155/monstros/986');
    expect(await screen.findByRole('heading', { level: 1, name: 'Espadachim Minotauro' })).toBeInTheDocument();
    const sheet = screen.getByRole('group', { name: 'Ficha do monstro' });
    expect(within(sheet).getByText('Nível').nextSibling).toHaveTextContent('47');
    expect(screen.getByRole('region', { name: /Drops/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Habilidades/ })).toHaveTextContent('abaixo de 50% do HP');
    const loc = screen.getByRole('region', { name: /Localizações/ });
    expect(within(loc).getByRole('img', { name: /Pontos de spawn em/ })).toBeInTheDocument();
  });

  test('NPC: serviços com páginas de loja e de criação', async () => {
    renderAt('/pw155/npcs/2161');
    expect(await screen.findByRole('heading', { level: 1, name: /Ferreiro Valmoren Albor/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Vende: Produtos à Venda/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Cria:/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Inicia quests/ })).toBeInTheDocument();
  });

  test('recurso: rende', async () => {
    renderAt('/pw155/recursos/40090');
    expect(await screen.findByRole('heading', { level: 1, name: 'Nuema de ordem 1' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Rende/ })).toBeInTheDocument();
  });

  test('receita: faz, materiais com upgrade e NPCs', async () => {
    renderAt('/pw155/receitas/4983');
    expect(await screen.findByRole('heading', { level: 1, name: 'Espada Mágica' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Faz' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Materiais' })).toHaveTextContent('Aprimora');
    expect(screen.getByRole('region', { name: /Criado em/ })).toBeInTheDocument();
  });

  test('monstro inexistente', async () => {
    renderAt('/pw155/monstros/1');
    expect(await screen.findByRole('heading', { name: 'Monstro #1 não encontrado' })).toBeInTheDocument();
  });
});

describe('regressões da revisão', () => {
  test('receitas: trocar o tipo e depois Filtrar mantém o tipo novo e sem subtipo', async () => {
    const app = renderAt('/pw155/receitas?maj=Novos%20Itens&sub=X');
    const type = await screen.findByRole('combobox', { name: 'Tipo' });
    // o valor da URL já é uma opção antes de os tipos chegarem: espera a opção que vai ser escolhida
    await within(type).findByRole('option', { name: '+Chance de Refino' });
    await userEvent.selectOptions(type, '+Chance de Refino');
    await waitFor(() => expect(app.router.state.location.search).toEqual({ maj: '+Chance de Refino' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveValue('+Chance de Refino'));
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    await waitFor(() => expect(app.router.state.location.search).toEqual({ maj: '+Chance de Refino' }));
  });

  test('monstros: sair do filtro pela URL limpa a caixa de nome', async () => {
    const app = renderAt('/pw155/monstros?q=Aranha');
    const box = await screen.findByRole('searchbox', { name: 'Nome do monstro' });
    expect(box).toHaveValue('Aranha');
    await app.router.navigate({ to: '/{-$lang}/$version/monstros', params: { version: 'pw155' } });
    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Nome do monstro' })).toHaveValue(''));
  });

  test('localizações com plural: 1 ponto em 1 mapa', async () => {
    renderAt('/pw155/npcs/2161');
    expect(await screen.findByRole('region', { name: /Localizações/ })).toHaveTextContent(/2 pontos em 1 mapa(?!s)/);
  });

  test('serviços do NPC sempre em pt-BR', async () => {
    const { humanizeField, serviceLabel } = await import('../src/i18n/vocab');
    const { i18n } = await import('@lingui/core');
    // sem chave no catálogo, o rótulo cai no nome do campo em inglês ("Goblin skill")
    for (const core of ['talk', 'engrave', 'cross_server', 'force', 'randprop', 'goblin_skill']) {
      expect(serviceLabel(i18n, core)).not.toBe(humanizeField(core));
    }
  });
});
