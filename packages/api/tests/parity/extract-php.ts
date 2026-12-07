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

const pages: Record<string, () => Promise<unknown>> = { home };
const name = process.argv[2] ?? '';
if (!pages[name]) throw new Error(`Página desconhecida: "${name}". Use uma de: ${Object.keys(pages).join(', ')}`);
const target = join(here, 'reference', `${name}.${DS}.json`);
writeFileSync(target, JSON.stringify(await pages[name](), null, 2) + '\n');
console.log(`Referência gravada em ${target}`);
