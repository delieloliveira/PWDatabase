import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { CLASSES, DATASETS, HOME, ITEMS_PAGE, META, TREE } from './fixtures';
import item12 from './fixtures/item-12.json';
import item15461 from './fixtures/item-15461.json';
import item28506 from './fixtures/item-28506.json';
import item16082 from './fixtures/item-16082.json';
import item9833 from './fixtures/item-9833.json';
import item4327 from './fixtures/item-4327.json';
import searchEspada from './fixtures/search-espada.json';
import record2241 from './fixtures/record-40-2241.json';
import monsters from './fixtures/monsters.json';
import monster986 from './fixtures/monster-986.json';
import monsterTypes from './fixtures/monster-types.json';
import npcs from './fixtures/npcs.json';
import npc2161 from './fixtures/npc-2161.json';
import maps from './fixtures/maps.json';
import resources from './fixtures/resources.json';
import resource40090 from './fixtures/resource-40090.json';
import resourceTypes from './fixtures/resource-types.json';
import recipes from './fixtures/recipes.json';
import recipe4983 from './fixtures/recipe-4983.json';
import recipeTypes from './fixtures/recipe-types.json';
import quests from './fixtures/quests.json';
import quest1467 from './fixtures/quest-1467.json';
import quest1518 from './fixtures/quest-1518.json';
import quest21999 from './fixtures/quest-21999.json';
import quest436 from './fixtures/quest-436.json';
import mapsList from './fixtures/maps-list.json';
import mapA44Mon from './fixtures/map-a44-mon.json';
import mapA44Res from './fixtures/map-a44-res.json';

/** Lista: a página da fixture; um filtro que não bate nada devolve vazio. */
const list = (data: { rows: unknown[] }) => ({ request }: { request: Request }) => {
  const q = new URL(request.url).searchParams.get('q');
  return HttpResponse.json(q === 'nada' ? { ...data, rows: [], total: 0 } : data);
};
const one = (fixtures: Record<string, object>, entity: string) => ({ params }: { params: Record<string, unknown> }) => {
  const id = String(params.id);
  return id in fixtures ? HttpResponse.json(fixtures[id]) : notFound(entity, id);
};

const ITEMS: Record<string, object> = { '12': item12, '15461': item15461, '28506': item28506, '16082': item16082, '9833': item9833, '4327': item4327 };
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
  http.get('*/api/:ds/monsters', list(monsters)),
  http.get('*/api/:ds/monsters/:id', one({ '986': monster986 }, 'monster')),
  http.get('*/api/:ds/filters/monster-types', () => HttpResponse.json(monsterTypes)),
  http.get('*/api/:ds/npcs', list(npcs)),
  http.get('*/api/:ds/npcs/:id', one({ '2161': npc2161 }, 'npc')),
  http.get('*/api/:ds/filters/maps', () => HttpResponse.json(maps)),
  http.get('*/api/:ds/resources', list(resources)),
  http.get('*/api/:ds/resources/:id', one({ '40090': resource40090 }, 'resource')),
  http.get('*/api/:ds/filters/resource-types', () => HttpResponse.json(resourceTypes)),
  http.get('*/api/:ds/recipes', list(recipes)),
  http.get('*/api/:ds/recipes/:id', one({ '4983': recipe4983 }, 'recipe')),
  http.get('*/api/:ds/filters/recipe-types', () => HttpResponse.json(recipeTypes)),
  http.get('*/api/:ds/quests', list(quests)),
  http.get('*/api/:ds/quests/:id', one({ '1467': quest1467, '1518': quest1518, '21999': quest21999, '436': quest436 }, 'quest')),
  http.get('*/api/:ds/maps', () => HttpResponse.json(mapsList)),
  http.get('*/api/:ds/maps/:path', ({ params, request }) => {
    if (params.path !== 'a44') return notFound('map', String(params.path));
    return HttpResponse.json(new URL(request.url).searchParams.get('tab') === 'res' ? mapA44Res : mapA44Mon);
  }),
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
