import { screen, waitFor } from '@testing-library/react';
import { renderAt } from './renderAt';

test('/ redireciona para a Versão padrão', async () => {
  const app = renderAt('/');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155'));
  expect(await screen.findByRole('heading', { level: 1, name: 'PW 1.5.5' })).toBeInTheDocument();
});

test('/pw155/mapas mostra a seção, não a home (prefixo opcional sem ambiguidade)', async () => {
  renderAt('/pw155/mapas');
  expect(await screen.findByRole('heading', { level: 1, name: 'Mapas' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { level: 1, name: 'PW 1.5.5' })).toBeNull();
});

test('/pw999 mostra não encontrado com link para /pw155', async () => {
  renderAt('/pw999');
  expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: /Voltar para o início/ })).toHaveAttribute('href', '/pw155');
});

test('/xx/pw155 redireciona para /pw155', async () => {
  const app = renderAt('/xx/pw155');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155'));
});
