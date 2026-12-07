import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderAt } from './renderAt';
import { server } from './server';

test('/datasets com erro mostra estado de erro traduzido com "Tentar de novo"', async () => {
  server.use(http.get('*/api/datasets', () => HttpResponse.json({ code: 'DATABASE_ERROR' }, { status: 500 })));
  renderAt('/pw155');
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os dados');
  expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  expect(screen.queryByText(/Something went wrong/)).toBeNull();
});

test('sem nenhum Data set, / avisa em vez de entrar em laço de redirecionamento', async () => {
  server.use(http.get('*/api/datasets', () => HttpResponse.json([])));
  renderAt('/');
  expect(await screen.findByRole('alert')).toHaveTextContent('Nenhuma versão do jogo disponível');
  expect(screen.queryByText(/Too many redirects|Something went wrong/)).toBeNull();
});
