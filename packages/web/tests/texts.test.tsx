import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { HOME, META } from './fixtures';
import { renderAt } from './renderAt';
import { server } from './server';
import quest1467 from './fixtures/quest-1467.json';
import record2241 from './fixtures/record-40-2241.json';

test('home: zero no plural certo ("0 mapas", não "0 mapa")', async () => {
  server.use(http.get('*/api/pw155/home', () => HttpResponse.json({ ...HOME, maps: 0 })));
  renderAt('/pw155');
  expect(await screen.findByRole('link', { name: /Mapas\s*0 mapas/ })).toBeInTheDocument();
});

test('rodapé com data inválida não derruba a página', async () => {
  server.use(http.get('*/api/pw155/meta', () => HttpResponse.json({ ...META, importedAt: 'lixo' })));
  renderAt('/pw155');
  const footer = await screen.findByRole('contentinfo');
  await waitFor(() => expect(footer).toHaveTextContent('elements.data v145'));
  expect(footer).toHaveTextContent('importado em ?');
});

test('quest inexistente numa referência: texto apagado, sem link', async () => {
  server.use(
    http.get('*/api/:ds/quests/1467', () =>
      HttpResponse.json({ ...quest1467, overview: { ...quest1467.overview, next: [{ id: 8526, quest: null }] } })
    )
  );
  renderAt('/pw155/quests/1467');
  const overview = await screen.findByRole('region', { name: 'Visão geral' });
  expect(within(overview).getByText('quest #8526')).toBeInTheDocument();
  expect(within(overview).queryByRole('link', { name: /8526/ })).toBeNull();
});

test('subquest com 1 passo no singular', async () => {
  server.use(
    http.get('*/api/:ds/quests/1467', () =>
      HttpResponse.json({ ...quest1467, subquests: [{ quest: { id: 1, name: 'Sub', lvlMin: 1, lvlMax: 1 }, subCount: 1 }] })
    )
  );
  renderAt('/pw155/quests/1467');
  expect(await screen.findByText('1 passo')).toBeInTheDocument();
});

test('cabeçalho ordenável diz qual será a próxima ordem', async () => {
  renderAt('/pw155/itens?g=weapons&sort=lv&dir=asc');
  expect(await screen.findByRole('link', { name: 'Nível' })).toHaveAttribute('title', 'Ordenar por nível, maior primeiro');
  expect(screen.getByRole('link', { name: 'Nome' })).toHaveAttribute('title', 'Ordenar por nome');
});

test('tipo desconhecido na URL aparece no select (e não "Qualquer tipo")', async () => {
  renderAt('/pw155/monstros?t=Tipo%20Antigo');
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveValue('Tipo Antigo'));
});

test('título do serviço do NPC liga ao registro do serviço', async () => {
  renderAt('/pw155/npcs/2161');
  const panel = await screen.findByRole('region', { name: /Vende: Produtos à Venda/ });
  expect(within(panel).getByRole('link', { name: 'Produtos à Venda' })).toHaveAttribute('href', expect.stringMatching(/\/pw155\/registros\/\d+\/\d+/));
});

test('addon sem texto: nota com o tipo da propriedade', async () => {
  server.use(
    http.get('*/api/:ds/records/:list/:id', () =>
      HttpResponse.json({ ...record2241, addonText: { type: 77, text: null }, relations: [] })
    )
  );
  renderAt('/pw155/registros/0/9');
  expect(await screen.findByText(/Tipo de propriedade 77/)).toBeInTheDocument();
});
