import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { CLASSES, DATASETS, HOME, ITEMS_PAGE, META, TREE } from './fixtures';
import item12 from './fixtures/item-12.json';
import item15461 from './fixtures/item-15461.json';
import item28506 from './fixtures/item-28506.json';
import searchEspada from './fixtures/search-espada.json';
import record2241 from './fixtures/record-40-2241.json';

const ITEMS: Record<string, object> = { '12': item12, '15461': item15461, '28506': item28506 };
const notFound = (entity: string, id: string) => HttpResponse.json({ code: 'NOT_FOUND', entity, id }, { status: 404 });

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
  http.get('*/api/:ds/items/:id', ({ params }) => {
    const id = String(params.id);
    return id in ITEMS ? HttpResponse.json(ITEMS[id]) : notFound('item', id);
  }),
  http.get('*/api/:ds/search', ({ request }) => {
    const q = new URL(request.url).searchParams.get('q') ?? '';
    if (q === '12') return HttpResponse.json({ redirect: { kind: 'item', id: 12 } });
    if (q === '1') return HttpResponse.json({ redirect: { kind: 'quest', id: 1 } });
    if (q === 'Espada') return HttpResponse.json(searchEspada);
    return HttpResponse.json({ items: { rows: [], total: 0, page: 1, perPage: 50 }, quests: { rows: [], more: false }, records: { rows: [], more: false } });
  }),
  http.get('*/api/:ds/records/:list/:id', ({ params }) => {
    if (params.list === '40' && params.id === '2241') return HttpResponse.json(record2241);
    if (params.list === '3' && params.id === '12') return HttpResponse.json({ redirect: { kind: 'item', id: 12 } });
    return notFound('record', `${params.list}/${params.id}`);
  }),
];

export const server = setupServer(...handlers);
