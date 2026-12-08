import type { DatasetInfo } from './api/client';
import { defaultVersion } from './datasets/resolveDataset';

type Rule = { path: (q: Record<string, string>) => string; keep?: Record<string, string> };

const FILTERS = { pg: 'page', sort: 'sort', dir: 'dir' };

/** Página do PHP (`p`) → caminho novo (depois da Versão) e parâmetros que seguem (nome antigo → novo). */
const RULES: Record<string, Rule> = {
  home: { path: () => '' },
  items: { path: () => '/itens', keep: { g: 'g', l: 'l', maj: 'maj', sub: 'sub', ...FILTERS } },
  item: { path: (q) => `/itens/${q.id}` },
  search: { path: () => '/busca', keep: { q: 'q', ...FILTERS } },
  rec: { path: (q) => `/registros/${q.l}/${q.id}` },
  mobs: { path: () => '/monstros', keep: { q: 'q', lv: 'lv', t: 't', all: 'all', ...FILTERS } },
  mob: { path: (q) => `/monstros/${q.id}` },
  npcs: { path: () => '/npcs', keep: { q: 'q', m: 'm', all: 'all', ...FILTERS } },
  npc: { path: (q) => `/npcs/${q.id}` },
  mines: { path: () => '/recursos', keep: { q: 'q', t: 't', all: 'all', ...FILTERS } },
  mine: { path: (q) => `/recursos/${q.id}` },
  recipes: { path: () => '/receitas', keep: { q: 'q', maj: 'maj', sub: 'sub', all: 'all', ...FILTERS } },
  recipe: { path: (q) => `/receitas/${q.id}` },
  quests: { path: () => '/quests', keep: { q: 'q', lv: 'lv', all: 'all', ...FILTERS } },
  quest: { path: (q) => `/quests/${q.id}` },
  maps: { path: () => '/mapas' },
  map: { path: (q) => `/mapas/${encodeURIComponent(q.m ?? '')}`, keep: { t: 'aba' } },
};

/** Parâmetros que precisam existir para a página fazer sentido (sem eles, a home). */
const REQUIRED: Record<string, string[]> = { item: ['id'], rec: ['l', 'id'], mob: ['id'], npc: ['id'], mine: ['id'], recipe: ['id'], quest: ['id'], map: ['m'] };

/**
 * Traduz um link do site PHP (`index.php?ds=…&p=…&id=…`) para a rota nova em pt-BR. `ds` é a chave do Data set
 * no PHP; desconhecido ou ausente usa a Versão padrão. Página desconhecida vai para a home.
 */
export function legacyTarget(query: Record<string, unknown>, datasets: DatasetInfo[]): { path: string; search: Record<string, string> } {
  const q: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') q[k] = String(v);
  const version = datasets.find((d) => d.key === q.ds)?.version ?? defaultVersion(datasets);
  const p = q.p ?? 'home';
  const rule = RULES[p] && (REQUIRED[p] ?? []).every((k) => q[k] !== undefined) ? RULES[p] : RULES.home;
  const search: Record<string, string> = {};
  for (const [from, to] of Object.entries(rule.keep ?? {})) {
    if (q[from] === undefined) continue;
    if (p === 'map' && from === 't' && q.t === 'mon') continue;
    search[to] = q[from];
  }
  return { path: `/${version}${rule.path(q)}`, search };
}
