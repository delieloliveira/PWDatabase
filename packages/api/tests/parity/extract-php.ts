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

/** Itens de referência da fase 3 (ver o plano). */
export const ITEM_IDS = [12, 134, 28506, 1996, 2249, 4313, 15461];

type Cheerio = ReturnType<typeof load>;

/** Os ids dos links de uma linha/bloco, na ordem. */
function ids($: Cheerio, el: Parameters<Cheerio>[0], selector = 'a'): number[] {
  return $(el)
    .find(selector)
    .map((_, a) => linkId($(a).attr('href')))
    .get()
    .filter((x): x is number => x !== null);
}

/** Um painel do detalhe do item, pelo título (h2 sem o contador). */
function panel($: Cheerio, title: string) {
  return $('section.panel').filter((_, s) =>
    $(s)
      .find('h2')
      .toArray()
      .some((h) => $(h).clone().children().remove().end().text().trim() === title)
  );
}

async function itemDetail(id: number) {
  const $ = await html(`p=item&id=${id}`);
  const dl: Record<string, string> = {};
  $('.itemhead .tip dl dt').each((_, dt) => {
    dl[$(dt).text().trim()] = $(dt).next('dd').text().replace(/\s+/g, ' ').trim();
  });
  const tableRows = (title: string) =>
    panel($, title)
      .find('table.grid tbody tr')
      .map((_, tr) => ({
        ids: ids($, tr),
        nums: $(tr)
          .find('td.num')
          .map((__, td) => $(td).text().trim())
          .get(),
        type: $(tr).find('td.type').first().clone().children().remove().end().text().trim(),
      }))
      .get();
  const mats = (title: string) => {
    const p = panel($, title);
    return p.find('h2').filter((_, h) => $(h).clone().children().remove().end().text().trim() === title).next('.mats').find('.mat')
      .map((_, m) => ({ id: linkId($(m).find('a').attr('href')), amount: number($(m).find('.amt').text()) || 0 }))
      .get();
  };
  const fieldsSummary = $('section.panel details summary h2 .n').last().text().trim();
  return {
    id,
    name: $('.itemhead h1').text().trim(),
    header: dl,
    classesOn: $('.itemhead .tip dl .cls.on').length,
    tabs: $('.itabs .tabbar label').map((_, l) => $(l).text().trim()).get(),
    questReward: tableRows('Quest reward'),
    usedInQuests: tableRows('Used in quests'),
    droppedBy: tableRows('Dropped by'),
    harvestedFrom: tableRows('Harvested from'),
    craftedWith: panel($, 'Crafted with')
      .find('.recipe')
      .map((_, r) => ({
        recipe: linkId($(r).find('h3 a').first().attr('href')),
        chance: $(r).find('h3 .chance').text().trim(),
        materials: $(r).find('.mats .mat').map((__, m) => ({ id: linkId($(m).find('a').attr('href')), amount: number($(m).find('.amt').text()) || 0 })).get(),
        fee: number($(r).find('.fee').text()) || null,
        npcs: $(r).find('.npcs .npcw').map((__, n) => linkId($(n).find('a').first().attr('href'))).get(),
      }))
      .get(),
    usedInRecipes: tableRows('Used in recipes'),
    soldBy: panel($, 'Sold by')
      .find('li')
      .map((_, li) => ({ shop: linkId($(li).children('a').first().attr('href')), npcs: $(li).find('.npcw').map((__, n) => linkId($(n).find('a').first().attr('href'))).get() }))
      .get(),
    decomposesInto: mats('Decomposes into'),
    obtainedByDecomposing: mats('Obtained by decomposing'),
    toolFor: panel($, 'Gathering tool for').find('li a').map((_, a) => linkId($(a).attr('href'))).get(),
    fields: {
      summary: fieldsSummary,
      names: $('section.panel details table.fields tr th').map((_, th) => $(th).text()).get(),
    },
  };
}

async function item() {
  const out: unknown[] = [];
  for (const id of ITEM_IDS) out.push(await itemDetail(id));
  return out;
}

/** Uma busca: o redirecionamento (se houver) ou os ids de cada painel. */
async function searchPage(q: string) {
  const res = await fetch(`${PHP}/?ds=${DS}&p=search&q=${encodeURIComponent(q)}`, { redirect: 'manual' });
  const location = res.headers.get('location');
  if (location) {
    const p = new URLSearchParams(location.split('?')[1]);
    return { q, redirect: { p: p.get('p'), id: Number(p.get('id')) } };
  }
  const $ = load(await res.text());
  const section = (title: string) => $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim().startsWith(title));
  const rowIds = (title: string) =>
    section(title)
      .find('table.grid tbody tr')
      .map((_, tr) => linkId($(tr).find('a').first().attr('href')))
      .get();
  return {
    q,
    items: rowIds('Items'),
    itemsTotal: number(section('Items').find('h2 .n').first().text()) || 0,
    quests: rowIds('Quests'),
    others: section('Monsters, NPCs')
      .find('table.grid tbody tr')
      .map((_, tr) => {
        const href = $(tr).find('a').first().attr('href') ?? '';
        const p = new URLSearchParams(href.split('?')[1]);
        return { p: p.get('p'), l: p.get('l') === null ? null : Number(p.get('l')), id: Number(p.get('id')) };
      })
      .get(),
  };
}

async function search() {
  const out: unknown[] = [];
  for (const q of ['12', '1', '1004', 'Espada', 'Espada de']) out.push(await searchPage(q));
  return out;
}

/** Registro genérico: texto do addon, addons/conjunto (ids) e relações (rótulo → ids, quantidades, chances). */
async function recordPage(l: number, id: number) {
  const $ = await html(`p=rec&l=${l}&id=${id}`);
  return {
    l,
    id,
    name: $('h1').first().text().trim(),
    addonText: $('section.panel h2').first().next('p.note').length ? $('section.panel h2').first().text().trim() : null,
    addonIds: $('section.addons a.addon').map((_, a) => linkId($(a).attr('href'))).get(),
    pieceIds: $('section.addons .setpieces a.item').map((_, a) => linkId($(a).attr('href'))).get(),
    relations: $('section.panel')
      .filter((_, s) => $(s).children('.mats').length > 0 && !$(s).hasClass('addons'))
      .map((_, s) => ({
        label: $(s).find('h2').first().clone().children().remove().end().text().trim(),
        rows: $(s)
          .find('.mat')
          .map((__, m) => ({
            id: linkId($(m).find('a').attr('href')),
            amount: number($(m).find('.amt').text()) || 0,
            chance: $(m).find('.chance').text().trim(),
          }))
          .get(),
      }))
      .get(),
    fieldsSummary: $('section.panel details summary h2 .n').last().text().trim(),
  };
}

async function record() {
  return [await recordPage(0, 753), await recordPage(90, 28623), await recordPage(40, 2241)];
}

/** O painel "Locations": por mapa, o caminho, quantos pontos e as linhas (posição, quantidade, respawn, nota). */
function locationsPanel($: Cheerio) {
  const panel = $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim().startsWith('Locations'));
  return {
    summary: panel.find('h2 .n').first().text().trim(),
    note: panel.find('p.note').first().text().trim() || null,
    maps: panel
      .find('.loc')
      .map((_, loc) => ({
        path: new URLSearchParams(($(loc).find('h3 a').attr('href') ?? '').split('?')[1]).get('m'),
        points: number($(loc).find('h3 .n').first().text()),
        circles: $(loc).find('svg ellipse').length,
        rows: $(loc)
          .find('tbody tr')
          .map((__, tr) => [
            $(tr)
              .find('td')
              .map((___, td) => $(td).text().replace(/\s+/g, ' ').trim())
              .get(),
          ])
          .get(),
        more: $(loc).find('.loc-list p.note').text().trim() || null,
      }))
      .get(),
  };
}

/** Referências de localização da fase 4: monstros, NPC e recurso. */
async function locations() {
  const out: unknown[] = [];
  for (const [p, id] of [['mob', 1718], ['mob', 986], ['mob', 43549], ['npc', 2161], ['mine', 6849]] as const) {
    out.push({ p, id, ...locationsPanel(await html(`p=${p}&id=${id}`)) });
  }
  return out;
}

/** Uma lista paginada de entidade (mobs, npcs, mines, recipes): ids da 1ª coluna com link de entidade, total e células. */
async function entityList(query: string, linkP: string) {
  const $ = await html(query);
  const rows = $('table.grid tbody tr')
    .map((_, tr) => [
      {
        id: linkId($(tr).find(`a[href*="p=${linkP}&"]`).first().attr('href')),
        cells: $(tr)
          .find('td')
          .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
          .get(),
      },
    ])
    .get();
  const pinfo = $('.pager .pinfo').first().text();
  return { query, total: pinfo ? number(pinfo.split('·')[1] ?? '') : rows.length, rows };
}

/** A ficha (dt → dd) e os painéis comuns de uma página de entidade. */
function entityHead($: Cheerio) {
  const stats: Record<string, string> = {};
  $('.itemhead dl dt').each((_, dt) => {
    stats[$(dt).text().trim()] = $(dt).next('dd').text().replace(/\s+/g, ' ').trim();
  });
  return {
    name: $('.itemhead h1').first().text().trim(),
    path: $('.itemhead .path').first().text().replace(/\s+/g, ' ').trim(),
    stats,
    desc: $('.itemhead .desc').first().text().trim() || null,
  };
}

function questIds($: Cheerio, title: string) {
  return $('section.panel')
    .filter((_, s) => $(s).find('h2').first().clone().children().remove().end().text().trim() === title)
    .find('tbody tr')
    .map((_, tr) => linkId($(tr).find('a.quest').attr('href')))
    .get();
}

async function mobDetail(id: number) {
  const $ = await html(`p=mob&id=${id}`);
  const drops = $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim().startsWith('Drops'));
  const skills = $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim().startsWith('Skills'));
  return {
    id,
    ...entityHead($),
    drops: drops
      .find('.mat')
      .map((_, m) => ({ id: linkId($(m).find('a').attr('href')), chance: $(m).find('.chance').text().trim() }))
      .get(),
    dropNote: drops.find('p.note').text().replace(/\s+/g, ' ').trim() || null,
    skills: skills
      .find('tbody tr')
      .map((_, tr) => [
        $(tr)
          .find('td')
          .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
          .get(),
      ])
      .get(),
    quests: questIds($, 'Quests'),
    fieldsSummary: $('section.panel details summary h2 .n').last().text().trim(),
  };
}

async function monsters() {
  return {
    lists: [
      await entityList('p=mobs', 'mob'),
      await entityList('p=mobs&lv=30-39&sort=hp&dir=desc', 'mob'),
      await entityList('p=mobs&q=Aranha&all=1&pg=2', 'mob'),
    ],
    details: await Promise.all([986, 1718, 7048, 43549].map(mobDetail)),
  };
}

async function npcDetail(id: number) {
  const $ = await html(`p=npc&id=${id}`);
  return {
    id,
    ...entityHead($),
    services: $('section.panel')
      .filter((_, s) => /:/.test($(s).find('h2').first().text()))
      .map((_, s) => ({
        title: $(s).find('h2').first().text().replace(/\s+/g, ' ').trim(),
        pages: $(s)
          .find('h3')
          .map((__, h) => ({
            title: $(h).clone().children().remove().end().text().trim(),
            count: number($(h).find('.n').text()),
            ids: $(h)
              .next('.mats')
              .find('.mat a')
              .map((___, a) => linkId($(a).attr('href')))
              .get(),
          }))
          .get(),
        skills: $(s)
          .find('ul li')
          .map((__, li) => $(li).text().replace(/\s+/g, ' ').trim())
          .get(),
      }))
      .get(),
    starts: questIds($, 'Starts quests'),
    completes: questIds($, 'Completes quests'),
    fieldsSummary: $('section.panel details summary h2 .n').last().text().trim(),
  };
}

async function npcs() {
  return {
    lists: [
      await entityList('p=npcs', 'npc'),
      await entityList('p=npcs&m=world&sort=type&dir=desc&pg=2', 'npc'),
      await entityList('p=npcs&q=Ferreiro&all=1', 'npc'),
    ],
    details: await Promise.all([2161, 2177].map(npcDetail)),
  };
}

/** Painéis de lista simples (mats/ul) por título h2: ids e textos de cada entrada. */
function entries($: Cheerio, title: string) {
  const h = $('section.panel h2').filter((_, x) => $(x).clone().children().remove().end().text().trim() === title).first();
  if (!h.length) return null;
  const box = h.nextAll('.mats, ul').first();
  return box
    .children()
    .map((_, el) => ({ id: linkId($(el).find('a').first().attr('href')), text: $(el).text().replace(/\s+/g, ' ').trim() }))
    .get();
}

async function mineDetail(id: number) {
  const $ = await html(`p=mine&id=${id}`);
  return {
    id,
    ...entityHead($),
    yields: entries($, 'Yields'),
    summons: entries($, 'May summon when gathered'),
    leftBy: entries($, 'Left behind by'),
    quests: questIds($, 'Quests'),
    fieldsSummary: $('section.panel details summary h2 .n').last().text().trim(),
  };
}

async function recipeDetail(id: number) {
  const $ = await html(`p=recipe&id=${id}`);
  const mats = $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim() === 'Materials');
  const crafted = $('section.panel').filter((_, s) => $(s).find('h2').first().text().trim().startsWith('Crafted at'));
  return {
    id,
    ...entityHead($),
    makes: entries($, 'Makes'),
    upgrades: mats.find('h3').filter((_, h) => $(h).text().trim() === 'Upgrades').next('.mats').find('.mat').map((_, m) => linkId($(m).find('a').attr('href'))).get(),
    materials: mats.children('.mats').last().find('.mat').map((_, m) => ({ id: linkId($(m).find('a').attr('href')), amount: number($(m).find('.amt').text()) || 0 })).get(),
    craftedAt: crafted.find('h2 .n').text().trim() || null,
    services: crafted.find('p.note a').map((_, a) => linkId($(a).attr('href'))).get(),
    npcs: crafted.find('.npcw').map((_, n) => linkId($(n).find('a').first().attr('href'))).get(),
    fieldsSummary: $('section.panel details summary h2 .n').last().text().trim(),
  };
}

async function resources() {
  return {
    lists: [
      await entityList('p=mines', 'mine'),
      await entityList('p=mines&sort=yields&dir=desc&pg=3', 'mine'),
      await entityList('p=mines&q=Ferro&all=1', 'mine'),
    ],
    details: await Promise.all([6849, 40090, 3089].map(mineDetail)),
  };
}

async function recipes() {
  return {
    lists: [
      await entityList('p=recipes', 'recipe'),
      await entityList(`p=recipes&maj=${encodeURIComponent('Novos Itens')}&sort=lv&dir=desc`, 'recipe'),
      await entityList('p=recipes&q=Espada&all=1&sort=makes', 'recipe'),
    ],
    details: await Promise.all([4, 4983, 25].map(recipeDetail)),
  };
}

/** Página da quest: cadeia, título, overview, objetivos, recompensas, subquests, textos, diálogos e configurações. */
async function questDetail(id: number) {
  const $ = await html(`p=quest&id=${id}`);
  const sec = (title: string) => $('section.panel').filter((_, s) => $(s).find('h2').first().clone().children().remove().end().text().trim() === title);
  const kv = (s: ReturnType<typeof sec>) => {
    const out: Record<string, unknown> = {};
    s.find('dl.kv dt').each((_, dt) => {
      const dd = $(dt).next('dd');
      out[$(dt).text().trim()] = { ids: dd.find('a').map((__, a) => linkId($(a).attr('href'))).get(), text: dd.text().replace(/\s+/g, ' ').trim() };
    });
    return out;
  };
  const objectives = sec('Objectives');
  const rewards = sec('Rewards');
  const paths = $('p.path');
  return {
    id,
    chain: paths.length > 1 ? paths.first().find('a').map((_, a) => linkId($(a).attr('href'))).get() : [],
    title: $('h1').first().text().trim(),
    path: paths.last().text().replace(/\s+/g, ' ').trim(),
    overview: kv(sec('Overview')),
    objectives: objectives.length
      ? objectives
          .find('h3')
          .map((_, h) => ({
            title: $(h).text().trim(),
            entries: $(h)
              .next()
              .children()
              .map((__, el) => ({ ids: $(el).find('a').map((___, a) => linkId($(a).attr('href'))).get(), text: $(el).text().replace(/\s+/g, ' ').trim() }))
              .get(),
          }))
          .get()
      : null,
    rewards: rewards.length
      ? {
          kv: kv(rewards),
          blocks: rewards
            .find('h3, .pool')
            .map((_, el) =>
              $(el).is('h3')
                ? { h3: $(el).text().trim() }
                : {
                    head: $(el).find('.poolhead').text().trim(),
                    items: $(el).find('.mat').map((__, m) => ({ id: linkId($(m).find('a').attr('href')), amount: number($(m).find('.amt').text()) || 0, chance: $(m).find('.chance').text().trim() })).get(),
                  }
            )
            .get(),
          note: rewards.find('p.note').text().trim() || null,
        }
      : null,
    subquests: $('section.panel ol.subs li').map((_, li) => linkId($(li).find('a').attr('href'))).get(),
    texts: $('section.panel.text').find('h2, h3').map((_, h) => $(h).text().trim()).get(),
    talk: $('section.panel details summary h2').filter((_, h) => $(h).text().includes('NPC dialogs')).find('.n').text().trim() || null,
    settings: $('section.panel details summary h2').filter((_, h) => $(h).text().includes('All settings')).find('.n').text().trim(),
  };
}

async function quests() {
  return {
    lists: [
      await entityList('p=quests', 'quest'),
      await entityList('p=quests&lv=30-39&sort=exp&dir=desc', 'quest'),
      await entityList('p=quests&q=Espada&all=1&sort=start', 'quest'),
    ],
    details: await Promise.all([3671, 21999, 1467, 1518, 23, 436, 543].map(questDetail)),
  };
}

async function mapPage(path: string, tab: string) {
  const $ = await html(`p=map&m=${path}&t=${tab}`);
  return {
    path,
    tab,
    title: $('h1').first().text().trim(),
    sub: $('p.path').first().text().replace(/\s+/g, ' ').trim(),
    tabs: $('nav.tabs a').map((_, a) => $(a).text().replace(/\s+/g, ' ').trim()).get(),
    ellipses: $('svg ellipse').length,
    viewBox: $('svg.minimap').attr('viewBox'),
    rows: $('table.grid tbody tr')
      .map((_, tr) => [{ id: linkId($(tr).find('a').first().attr('href')), cells: $(tr).find('td').map((__, td) => $(td).text().replace(/\s+/g, ' ').trim()).get() }])
      .get(),
  };
}

async function maps() {
  const $ = await html('p=maps');
  return {
    list: $('table.grid tbody tr')
      .map((_, tr) => [{ path: new URLSearchParams(($(tr).find('a').attr('href') ?? '').split('?')[1]).get('m'), cells: $(tr).find('td').map((__, td) => $(td).text().trim()).get() }])
      .get(),
    pages: [await mapPage('world', 'mon'), await mapPage('world', 'npc'), await mapPage('a44', 'res'), await mapPage('a44', 'xyz')],
  };
}

const pages: Record<string, () => Promise<unknown>> = { home, items, item, search, record, locations, monsters, npcs, resources, recipes, quests, maps };
const name = process.argv[2] ?? '';
if (!pages[name]) throw new Error(`Página desconhecida: "${name}". Use uma de: ${Object.keys(pages).join(', ')}`);
const target = join(here, 'reference', `${name}.${DS}.json`);
writeFileSync(target, JSON.stringify(await pages[name](), null, 2) + '\n');
console.log(`Referência gravada em ${target}`);
