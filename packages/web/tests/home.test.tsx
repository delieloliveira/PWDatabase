import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { HOME, META } from './fixtures';
import { renderAt } from './renderAt';
import { server } from './server';

test('home mostra o título e os cartões em pt-BR', async () => {
  renderAt('/pw155');
  expect(await screen.findByRole('heading', { level: 1, name: 'PW 1.5.5' })).toBeInTheDocument();
  const armas = await screen.findByRole('link', { name: /Armas.*2\.611 itens/ });
  expect(armas).toHaveAttribute('href', '/pw155/itens?g=weapons');
  expect(screen.getByRole('link', { name: /Monstros.*7\.746 monstros/ })).toHaveAttribute('href', '/pw155/monstros');
  expect(screen.getByRole('link', { name: /Quests.*13\.951 quests/ })).toHaveAttribute('href', '/pw155/quests');
  // título e busca ficam na navbar: na home só os cartões (o h1 é só para leitor de tela)
  expect(screen.getByRole('heading', { level: 1, name: 'PW 1.5.5' })).toHaveClass('sr-only');
  expect(screen.getAllByRole('searchbox')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Buscar' })).toBeNull();
  await waitFor(() => expect(document.title).toBe('PW 1.5.5 · PW Database'));
});

test('Grupo com 0 itens não aparece', async () => {
  renderAt('/pw155');
  await screen.findByRole('link', { name: /Armas/ });
  expect(screen.queryByRole('link', { name: /Munição/ })).toBeNull();
});

test('sem quests não há cartão de Quests e o rodapé omite o tasks.data', async () => {
  server.use(
    http.get('*/api/pw155/home', () => HttpResponse.json({ ...HOME, quests: 0 })),
    http.get('*/api/pw155/meta', () => HttpResponse.json({ ...META, tasksVersion: null }))
  );
  renderAt('/pw155');
  await screen.findByRole('link', { name: /Armas/ });
  expect(screen.queryByRole('link', { name: /Quests.*quests/ })).toBeNull();
  await waitFor(() => expect(screen.getByRole('contentinfo')).toHaveTextContent('elements.data v145'));
  expect(screen.getByRole('contentinfo')).not.toHaveTextContent('tasks.data');
});

test('rodapé com versões e data da importação', async () => {
  renderAt('/pw155');
  const footer = await screen.findByRole('contentinfo');
  await waitFor(() =>
    expect(footer).toHaveTextContent('PW 1.5.5 · elements.data v145 (PW_1.5.3_v145.cfg) · tasks.data v124 · importado em')
  );
  expect(footer).toHaveTextContent(/07\/12\/2026/);
});

test('seção atual marcada nas abas', async () => {
  renderAt('/pw155/monstros');
  const nav = await screen.findByRole('navigation', { name: 'Principal' });
  expect(await within(nav).findByRole('link', { name: 'Monstros', current: 'page' })).toBeInTheDocument();
  expect(within(nav).getByRole('link', { name: 'Itens' })).not.toHaveAttribute('aria-current');
});

test('erro da API mostra estado de erro traduzido', async () => {
  server.use(http.get('*/api/pw155/home', () => HttpResponse.json({ code: 'DATABASE_ERROR' }, { status: 500 })));
  renderAt('/pw155');
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os dados');
});

test('busca do topo leva para busca?q=', async () => {
  const app = renderAt('/pw155');
  const box = await screen.findByRole('searchbox', { name: 'Buscar itens, monstros, NPCs, quests ou ID' });
  await userEvent.type(box, 'espada{Enter}');
  await waitFor(() => expect(app.router.state.location.href).toBe('/pw155/busca?q=espada'));
});

test('seletor de Versão mostra o título da Versão', async () => {
  renderAt('/pw155');
  const select = await screen.findByRole('combobox', { name: 'Versão' });
  expect(within(select).getByRole('option', { name: 'PW 1.5.5' })).toHaveProperty('selected', true);
});
