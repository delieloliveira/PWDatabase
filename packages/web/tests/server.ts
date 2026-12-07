import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { CLASSES, DATASETS, HOME, ITEMS_PAGE, META, TREE } from './fixtures';

export const handlers = [
  http.get('*/api/datasets', () => HttpResponse.json(DATASETS)),
  http.get('*/api/:ds/meta', ({ params }) =>
    params.ds === 'pw155' ? HttpResponse.json(META) : HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
  ),
  http.get('*/api/:ds/home', ({ params }) =>
    params.ds === 'pw155' ? HttpResponse.json(HOME) : HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
  ),
  http.get('*/api/:ds/items/tree', ({ request }) =>
    new URL(request.url).searchParams.get('g') === 'weapons'
      ? HttpResponse.json(TREE)
      : HttpResponse.json({ code: 'NOT_FOUND', entity: 'group', id: 'x' }, { status: 404 })
  ),
  http.get('*/api/:ds/items', ({ request }) =>
    new URL(request.url).searchParams.get('g') === 'weapons'
      ? HttpResponse.json(ITEMS_PAGE)
      : HttpResponse.json({ code: 'NOT_FOUND', entity: 'group', id: 'x' }, { status: 404 })
  ),
  http.get('*/api/:ds/classes', () => HttpResponse.json(CLASSES)),
];

export const server = setupServer(...handlers);
