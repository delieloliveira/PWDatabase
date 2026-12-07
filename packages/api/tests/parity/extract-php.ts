// Gera o JSON de referência da paridade a partir do site PHP no Docker do pacote (http://localhost:8080).
//   pnpm --filter @pwdb/api parity:extract home
// Rode uma vez com o PHP no ar e commite o JSON: os testes de paridade comparam a API com ele.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const PHP = process.env.PWDB_PHP_URL ?? 'http://localhost:8080';
const DS = 'pw155';
const here = dirname(fileURLToPath(import.meta.url));

/** "2,611 items" → 2611 */
function number(text: string): number {
  return Number(text.replace(/[^0-9]/g, ''));
}

const PAGE_TO_FIELD: Record<string, string> = {
  mobs: 'monsters',
  npcs: 'npcs',
  mines: 'resources',
  recipes: 'recipes',
  maps: 'maps',
  quests: 'quests',
};

async function home() {
  const html = await (await fetch(`${PHP}/?ds=${DS}`)).text();
  const $ = load(html);
  const out: Record<string, unknown> = { groups: [], quests: 0 };
  $('.groups .card').each((_, el) => {
    const page = new URLSearchParams(($(el).attr('href') ?? '').split('?')[1]).get('p') ?? '';
    const count = number($(el).find('span').text());
    if (page === 'items') {
      (out.groups as unknown[]).push({ label: $(el).find('strong').text(), count });
    } else if (PAGE_TO_FIELD[page]) {
      out[PAGE_TO_FIELD[page]] = count;
    }
  });
  return out;
}

async function html(query: string) {
  return load(await (await fetch(`${PHP}/?ds=${DS}&${query}`)).text());
}

/** id do link (`…&id=123`) de um elemento. */
function linkId(href: string | undefined): number | null {
  const id = new URLSearchParams((href ?? '').split('?')[1]).get('id');
  return id === null ? null : Number(id);
}

/** Uma página da lista de itens: ids da tabela em ordem, total do pager e a árvore (rótulo → contagem). */
async function itemsPage(query: string) {
  const $ = await html(`p=items&${query}`);
  const ids = $('section.list table.grid tbody tr')
    .map((_, tr) => linkId($(tr).find('a.item').attr('href')))
    .get();
  const pinfo = $('section.list .pager .pinfo').first().text();
  const total = pinfo ? number(pinfo.split('·')[1] ?? '') : ids.length;
  const tree = $('aside.tree > details')
    .map((_, d) => ({ label: $(d).find('summary a').first().text(), count: number($(d).find('summary .n').first().text()) }))
    .get();
  return { ids, total, tree };
}

async function items() {
  return {
    weapons: await itemsPage('g=weapons'),
    weaponsLvDescPage2: await itemsPage('g=weapons&sort=lv&dir=desc&pg=2'),
    weaponMajorSub: await itemsPage('g=weapons&l=3&maj=13&sub=96&sort=name&dir=asc'),
  };
}

const pages: Record<string, () => Promise<unknown>> = { home, items };
const name = process.argv[2] ?? '';
if (!pages[name]) throw new Error(`Página desconhecida: "${name}". Use uma de: ${Object.keys(pages).join(', ')}`);
const target = join(here, 'reference', `${name}.${DS}.json`);
writeFileSync(target, JSON.stringify(await pages[name](), null, 2) + '\n');
console.log(`Referência gravada em ${target}`);
