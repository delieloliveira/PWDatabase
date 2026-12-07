import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { DATASETS, HOME, META } from './fixtures';

export const handlers = [
  http.get('*/api/datasets', () => HttpResponse.json(DATASETS)),
  http.get('*/api/:ds/meta', ({ params }) =>
    params.ds === 'pw155' ? HttpResponse.json(META) : HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
  ),
  http.get('*/api/:ds/home', ({ params }) =>
    params.ds === 'pw155' ? HttpResponse.json(HOME) : HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
  ),
];

export const server = setupServer(...handlers);
