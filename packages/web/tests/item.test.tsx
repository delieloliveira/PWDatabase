import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

describe('herói do item (16082, arma com receitas)', () => {
  test('nome, caminho com links, tags e título da aba', async () => {
    renderAt('/pw155/itens/16082');
    expect(await screen.findByRole('heading', { level: 1, name: '★Embarcação Benevolente' })).toBeInTheDocument();
    const path = screen.getByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'Itens' })).toHaveAttribute('href', '/pw155/itens?g=weapons');
    expect(within(path).getByRole('link', { name: 'Arma' })).toHaveAttribute('href', '/pw155/itens?g=weapons&l=3');
    expect(within(path).getByRole('link', { name: 'Acha' })).toHaveAttribute('href', '/pw155/itens?g=weapons&l=3&maj=5');
    expect(within(path).getByText('Lança')).toHaveAttribute('aria-current', 'page');
    const hero = screen.getByRole('region', { name: '★Embarcação Benevolente' });
    for (const tag of ['Nível 85', 'Grade 12', 'ID 16082']) expect(within(hero).getByText(tag)).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('★Embarcação Benevolente · PW Database'));
  });

  test('faixa-resumo: stats principais, requisitos e preço', async () => {
    renderAt('/pw155/itens/16082');
    const summary = await screen.findByRole('group', { name: 'Resumo do item' });
    const value = (label: string) => within(summary).getByText(label).nextSibling;
    expect(value('Ataque físico')).toHaveTextContent('606–1.010');
    expect(value('Taxa de ataque')).toHaveTextContent('1,00 ataques/s');
    expect(value('Alcance')).toHaveTextContent('5');
    expect(value('Requisitos')).toHaveTextContent('210 For · 93 Des');
    expect(within(summary).getByTitle('Força')).toHaveTextContent('For');
    expect(value('Preço venda / compra')).toHaveTextContent('70.800 / 141.600');
  });

  test('"Usado por · 8 de 12 classes": acesas e riscadas; o leitor de tela recebe só as que podem', async () => {
    renderAt('/pw155/itens/16082');
    expect(await screen.findByText('Usado por · 8 de 12 classes')).toBeInTheDocument();
    const hero = screen.getByRole('region', { name: '★Embarcação Benevolente' });
    const list = await within(hero).findByRole('list', { name: 'Classes que podem usar' });
    const names = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(names).toHaveLength(8);
    expect(names).not.toContain('Arcano');
    const off = within(hero).getAllByText('Arcano').find((el) => el.classList.contains('tag'))!;
    expect(off).toHaveClass('is-off');
  });

  test('navegação das seções: só as que existem, com a contagem de "Como conseguir"', async () => {
    renderAt('/pw155/itens/16082');
    const nav = await screen.findByRole('navigation', { name: 'Seções da página' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['Stats', 'Como conseguir2', 'Usos1', 'Dados brutos']);
    expect(links[0]).toHaveAttribute('href', expect.stringMatching(/#stats$/));
    expect(links[1]).toHaveAttribute('href', expect.stringMatching(/#como-conseguir$/));
  });
});

describe('Stats', () => {
  test('atributos, requisitos e soquetes como subtítulos; addons e refino recolhidos', async () => {
    renderAt('/pw155/itens/12');
    const stats = await screen.findByRole('region', { name: 'Stats' });
    expect(within(stats).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Atributos', 'Requisitos', 'Soquetes']);
    expect(within(stats).getByRole('row', { name: /Taxa de ataque/ })).toHaveTextContent('ataques/s');
    const addons = within(stats).getByText('Addons').closest('details')!;
    expect(addons).not.toHaveAttribute('open');
    await userEvent.click(within(addons).getByText('Addons'));
    expect(addons).toHaveAttribute('open');
    expect(within(stats).getByText('Refino').closest('details')).not.toHaveAttribute('open');
  });

  test('conjunto recolhido, com as peças', async () => {
    renderAt('/pw155/itens/28506');
    const stats = await screen.findByRole('region', { name: 'Stats' });
    const set = within(stats).getByText('Conjunto', { selector: 'summary *' }).closest('details')!;
    await userEvent.click(within(set).getByText('Conjunto', { selector: 'summary *' }));
    expect(within(set).getByRole('link', { name: 'Poeira Catastrófica' })).toBeInTheDocument();
    expect(within(set).getAllByRole('link', { name: /Ferrão da Catástrofe/ }).length).toBeGreaterThan(0);
  });

  test('descrição do jogo no herói', async () => {
    renderAt('/pw155/itens/28506');
    const hero = await screen.findByRole('region', { name: '★★Ferrão da Catástrofe' });
    expect(within(hero).getByRole('group', { name: 'Descrição' })).toBeInTheDocument();
  });
});

describe('Como conseguir', () => {
  test('receitas como cartões: materiais com quantidade e onde é feito', async () => {
    renderAt('/pw155/itens/16082');
    const get = await screen.findByRole('region', { name: 'Como conseguir' });
    expect(within(get).getByText('Criar · 2 receitas')).toBeInTheDocument();
    const recipe = within(get).getByRole('article', { name: 'Lança Dourado C. de Gelo' });
    const mats = within(recipe).getByRole('list', { name: 'Materiais' });
    expect(within(mats).getAllByRole('listitem')).toHaveLength(6);
    expect(within(mats).getByText('Selo Ancestral Primordial').closest('li')).toHaveTextContent('×3');
    expect(within(recipe).getByText('6 materiais', { exact: false })).toBeInTheDocument();
    expect(within(recipe).getByText('Feito em')).toBeInTheDocument();
    expect(within(recipe).getByRole('link', { name: 'Forja do Gelo - Armas' })).toBeInTheDocument();
  });

  test('várias fontes: cada uma com subtítulo e tag no cabeçalho (12)', async () => {
    renderAt('/pw155/itens/12');
    const get = await screen.findByRole('region', { name: 'Como conseguir' });
    expect(within(get).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Criado com', 'Vendido por', 'Recompensa de quest']);
    expect(within(get).getByText('Loja · 2')).toBeInTheDocument();
    expect(within(get).getByRole('region', { name: 'Vendido por' })).toHaveTextContent('Produtos à Venda');
  });

  test('coleta e quests (4327)', async () => {
    renderAt('/pw155/itens/4327');
    const get = await screen.findByRole('region', { name: 'Como conseguir' });
    expect(within(get).getByText('Coleta · 1')).toBeInTheDocument();
    expect(within(get).getByText('Quests · 4')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Barra de Ouro' })).toHaveTextContent('Pilha 1.000');
  });
});

describe('listas em cartões (como os materiais)', () => {
  test('recompensa de quest: cartões com nível, quantidade e chance (28506, 4327)', async () => {
    renderAt('/pw155/itens/28506');
    const get = await screen.findByRole('region', { name: 'Como conseguir' });
    const region = within(get).getByRole('region', { name: 'Recompensa de quest' });
    expect(within(region).queryByRole('table')).toBeNull();
    const card = within(within(region).getByRole('list', { name: 'Quests' })).getAllByRole('listitem')[0]!;
    expect(within(card).getByRole('link', { name: 'Ferrão da Catástrofe' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Nível 101–150');
    expect(card).toHaveTextContent('×1');
  });

  test('recompensa de quest com chance (4327)', async () => {
    renderAt('/pw155/itens/4327');
    const region = await screen.findByRole('region', { name: 'Recompensa de quest' });
    const card = within(region).getByRole('link', { name: 'Bolsa de Dinheiro' }).closest('li')!;
    expect(card).toHaveTextContent('×10');
    expect(within(card).getByText('3%')).toBeInTheDocument();
  });

  test('usado em quests: cartão com o tipo de uso (9833)', async () => {
    renderAt('/pw155/itens/9833');
    const region = await screen.findByRole('region', { name: 'Usado em quests' });
    expect(within(region).queryByRole('table')).toBeNull();
    const card = within(region).getByRole('link', { name: 'A Troca da Armadura pa' }).closest('li')!;
    expect(card).toHaveTextContent('Nível 150');
  });

  test('decompõe em: lista de itens com quantidade (16082)', async () => {
    renderAt('/pw155/itens/16082');
    const region = await screen.findByRole('region', { name: 'Decompõe em' });
    const li = within(within(region).getByRole('list', { name: 'Itens' })).getByRole('listitem');
    expect(li).toHaveTextContent('Pedra Perfeita');
    expect(within(li).getByText('×16')).toHaveClass('mat-qty');
  });

  test('conjunto: peças em lista (a atual marcada) e bônus com quantidade de peças (28506)', async () => {
    renderAt('/pw155/itens/28506');
    const stats = await screen.findByRole('region', { name: 'Stats' });
    const set = within(stats).getByText('Conjunto', { selector: 'summary *' }).closest('details')!;
    await userEvent.click(within(set).getByText('Conjunto', { selector: 'summary *' }));
    const pieces = within(set).getByRole('list', { name: 'Peças' });
    expect(within(pieces).getAllByRole('listitem')).toHaveLength(6);
    expect(within(pieces).getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'true')).toHaveLength(1);
    const bonus = within(set).getByRole('list', { name: 'Bônus do conjunto' });
    const first = within(bonus).getAllByRole('listitem')[0]!;
    expect(within(first).getByText('2 peças')).toBeInTheDocument();
    expect(first).toHaveTextContent('Nível de Def +10');
  });
});

describe('Usos', () => {
  test('limite de 300 linhas com o total (15461)', async () => {
    renderAt('/pw155/itens/15461');
    const uses = await screen.findByRole('region', { name: 'Usos' });
    expect(within(uses).getByRole('region', { name: /Usado em receitas/ })).toHaveTextContent('Mostrando 300 de 306.');
  });

  test('igual a Como conseguir: tags no cabeçalho e receitas como cartões (15461)', async () => {
    renderAt('/pw155/itens/15461');
    const uses = await screen.findByRole('region', { name: 'Usos' });
    expect(within(uses).getByText('Receitas · 306')).toBeInTheDocument();
    expect(within(uses).getByText('Quests · 1')).toBeInTheDocument();
    const recipe = within(uses).getAllByRole('article', { name: 'Novo FB Lâmina Nível 60' })[0]!;
    expect(within(recipe).getByText('Usa ×1')).toBeInTheDocument();
    const makes = within(recipe).getByRole('list', { name: 'Produz' });
    expect(within(makes).getByText('★Faca de Ossos')).toBeInTheDocument();
    expect(within(within(uses).getByRole('region', { name: 'Usado em receitas' })).queryByRole('table')).toBeNull();
  });

  test('receita de melhoria sem quantidade não mostra "Usa" (28506)', async () => {
    renderAt('/pw155/itens/28506');
    const uses = await screen.findByRole('region', { name: 'Usos' });
    const recipe = within(uses).getByRole('article', { name: 'Cinto do Mercenário' });
    expect(within(recipe).queryByText(/Usa ×/)).toBeNull();
    expect(within(recipe).getByRole('list', { name: 'Produz' })).toHaveTextContent('★★★Ferrão da Catástrofe');
  });

  test('material mínimo (9833): sem Stats nem Como conseguir, só Usos', async () => {
    renderAt('/pw155/itens/9833');
    expect(await screen.findByRole('region', { name: 'Usos' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Stats' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Como conseguir' })).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Seções da página' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Usos1', 'Dados brutos']);
    const summary = screen.getByRole('group', { name: 'Resumo do item' });
    expect(within(summary).queryByText('Ataque físico')).toBeNull();
    expect(within(summary).getByText('Preço venda / compra')).toBeInTheDocument();
    expect(screen.queryByText(/Usado por/)).toBeNull();
  });
});

test('dados brutos recolhidos; o link da navegação abre', async () => {
  renderAt('/pw155/itens/16082');
  const raw = (await screen.findByText('Todos os campos')).closest('details')!;
  expect(raw).not.toHaveAttribute('open');
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Seções da página' })).getByRole('link', { name: 'Dados brutos' }));
  await waitFor(() => expect(raw).toHaveAttribute('open'));
});

test('trocar de item fecha o que estava aberto', async () => {
  const app = renderAt('/pw155/itens/16082');
  const stats = await screen.findByRole('region', { name: 'Stats' });
  await userEvent.click(within(stats).getByText('Addons'));
  await app.router.navigate({ to: '/{-$lang}/$version/itens/$id', params: { version: 'pw155', id: '12' } });
  await screen.findByRole('heading', { level: 1, name: '☆Lâmina de Ferro Revestido' });
  expect(within(screen.getByRole('region', { name: 'Stats' })).getByText('Addons').closest('details')).not.toHaveAttribute('open');
});

test('item inexistente', async () => {
  renderAt('/pw155/itens/999');
  expect(await screen.findByRole('heading', { name: 'Item #999 não encontrado' })).toBeInTheDocument();
});
