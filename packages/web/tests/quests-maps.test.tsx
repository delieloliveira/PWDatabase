import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './renderAt';

test('lista de quests: faixas de nível e filtros na URL', async () => {
  const app = renderAt('/pw155/quests');
  expect(await screen.findByRole('heading', { level: 1, name: 'Quests' })).toBeInTheDocument();
  const level = screen.getByRole('combobox', { name: 'Nível' });
  expect(within(level).getAllByRole('option')).toHaveLength(13);
  await userEvent.selectOptions(level, '30-39');
  await userEvent.click(screen.getByRole('checkbox', { name: /subquests/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
  await waitFor(() => expect(app.router.state.location.search).toEqual({ lv: '30-39', all: 'true' }));
});

test('quest com grupos aleatórios: overview, recompensas e diálogos', async () => {
  renderAt('/pw155/quests/1467');
  expect(await screen.findByRole('heading', { level: 1, name: 'Despacho' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Visão geral' })).toHaveTextContent('Início');
  const rewards = screen.getByRole('region', { name: 'Recompensas' });
  expect(within(rewards).getAllByText('Um destes (sorteado)')).toHaveLength(4);
  expect(rewards).toHaveTextContent('Experiência');
  expect(screen.getByText(/Diálogos de NPC/)).toBeInTheDocument();
});

test('quest com matar e coletar', async () => {
  renderAt('/pw155/quests/1518');
  const obj = await screen.findByRole('region', { name: 'Objetivos' });
  expect(within(obj).getByRole('link', { name: 'Espadachim Minotauro' })).toHaveAttribute('href', '/pw155/monstros/986');
  expect(obj).toHaveTextContent('coletar');
});

test('quest com variante por proporção e tempo limite', async () => {
  renderAt('/pw155/quests/21999');
  expect(await screen.findByText(/Tempo limite 02:00:00/)).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Recompensas' })).toHaveTextContent('Pela proporção de conclusão · nível 1');
});

test('quest sem nome mostra "Quest #id"', async () => {
  renderAt('/pw155/quests/436');
  expect(await screen.findByRole('heading', { level: 1, name: 'Quest #436' })).toBeInTheDocument();
});

test('lista de mapas: world primeiro', async () => {
  renderAt('/pw155/mapas');
  expect(await screen.findByRole('link', { name: 'world' })).toHaveAttribute('href', '/pw155/mapas/world');
});

test('mapa: abas com contagem, minimapa com grade e troca de aba na URL', async () => {
  const app = renderAt('/pw155/mapas/a44');
  expect(await screen.findByRole('heading', { level: 1, name: 'a44' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Pontos de spawn em a44/ })).toBeInTheDocument();
  const tabs = screen.getByRole('navigation', { name: 'Tipos de spawn' });
  await userEvent.click(within(tabs).getByRole('link', { name: /Recursos/ }));
  await waitFor(() => expect(app.router.state.location.search).toEqual({ aba: 'res' }));
  expect(await screen.findByRole('link', { name: 'Estandarte de Guerra' })).toBeInTheDocument();
});

test('mapa desconhecido volta para a lista', async () => {
  const app = renderAt('/pw155/mapas/nada');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155/mapas'));
});

test('recompensa negativa aparece (como no PHP, que mostra qualquer valor diferente de zero)', async () => {
  const { http, HttpResponse } = await import('msw');
  const { server } = await import('./server');
  const base = (await import('./fixtures/quest-436.json')).default;
  server.use(
    http.get('*/api/:ds/quests/6304', () =>
      HttpResponse.json({ ...base, quest: { ...base.quest, id: 6304 }, rewards: { exp: 0, sp: 0, gold: 0, rep: -4500, groups: [], pqAward: [], titles: [] } })
    )
  );
  renderAt('/pw155/quests/6304');
  expect(await screen.findByRole('region', { name: 'Recompensas' })).toHaveTextContent(/Reputação\s*-4\.500/);
});
