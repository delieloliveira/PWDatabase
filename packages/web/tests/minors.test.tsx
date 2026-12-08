import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { legacyTarget } from '../src/legacy';
import { DATASETS } from './fixtures';
import { renderAt } from './renderAt';
import { server } from './server';

describe('legacyTarget: casos de borda', () => {
  test.each(['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'])('p=%s (herdado de Object) → home', (p) => {
    expect(legacyTarget({ p, id: 1 }, DATASETS)).toEqual({ path: '/pw155', search: {} });
  });
  test('id e l como o (int) do PHP: "12abc" → 12', () => {
    expect(legacyTarget({ p: 'item', id: '12abc' }, DATASETS).path).toBe('/pw155/itens/12');
    expect(legacyTarget({ p: 'rec', l: '40x', id: '2241' }, DATASETS).path).toBe('/pw155/registros/40/2241');
  });
  test('Data set em outro idioma: prefixo do idioma na rota', () => {
    const ds = [...DATASETS, { key: 'pw155_en', version: 'pw155', lang: 'en', title: 'PW 1.5.5 (EN)', default: false }];
    expect(legacyTarget({ ds: 'pw155_en', p: 'item', id: 5 }, ds).path).toBe('/en/pw155/itens/5');
  });
});

test('link antigo de lista chega com página, ordem e direção', async () => {
  const app = renderAt('/index.php?ds=pw155&p=mobs&pg=2&sort=lv&dir=desc');
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/pw155/monstros'));
  // a busca validada pela rota (a da URL é texto cru)
  await waitFor(() => expect(app.router.state.matches.at(-1)!.search).toMatchObject({ page: 2, sort: 'lv', dir: 'desc' }));
  expect(await screen.findByRole('link', { name: 'Nível' })).toBeInTheDocument();
});

test.each([
  ['/pw155/itens/abc', 'Item #abc não encontrado · PW Database'],
  ['/pw155/registros/x/1', 'Registro x/1 não encontrado · PW Database'],
])('id inválido em %s: título na aba', async (url, title) => {
  renderAt(url);
  await waitFor(() => expect(document.title).toBe(title));
});

test('trocar de página: aria-busy enquanto a nova página carrega', async () => {
  const app = renderAt('/pw155/monstros');
  const table = await screen.findByRole('table');
  await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'false'));
  server.use(
    http.get('*/api/:ds/monsters', async () => {
      await delay('infinite');
      return HttpResponse.json({});
    })
  );
  await app.router.navigate({ to: '.', search: { page: 2 } as never });
  await waitFor(() => expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true'));
});

describe('frases inteiras no catálogo (ICU), não montadas por partes', () => {
  const po = readFileSync(join(__dirname, '..', 'src', 'locales', 'pt-BR.po'), 'utf8');
  test('localizações: pontos e mapas numa mensagem só', () => {
    expect(po).toMatch(/msgid "\{total, plural, one \{# ponto\} other \{# pontos\}\} em \{maps, plural, one \{# mapa\} other \{# mapas\}\}"/);
  });
  test('rodapé: uma mensagem com versão, arquivos e data', () => {
    expect(po).toMatch(/msgid "\{title\} · elements\.data v\{elementsVersion\}\{cfg\} · tasks\.data v\{tasksVersion\} · importado em \{importedAt\}"/);
  });
});
