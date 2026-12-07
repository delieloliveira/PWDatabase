import { fieldIsAddon } from './fields.js';
import { num, type FieldValue } from './record.js';

export type AddonGroupKind = 'drop' | 'craft' | 'dropOrCraft' | 'unique' | 'addons';
export type AddonSlot = 'weapon' | 'armor' | 'decoration' | 'refine';

export type AddonLayout = {
  /** Chance de sair com 0, 1, 2… addons. */
  counts: { n: number; prob: number }[];
  groups: { kind: AddonGroupKind; uniqueProb: number | null; entries: { id: number; prob: number | null }[] }[];
  /** Campos de addon avulsos (pedras, refino, gravações…). */
  singles: { field: string; slot: AddonSlot | null; id: number; descText: string | null }[];
  /** Todos os ids de addon citados, para buscar os textos. */
  ids: number[];
};

const GEM_SLOT: Record<string, [AddonSlot, string]> = {
  id_addon_damage: ['weapon', 'weapon_desc'],
  id_addon_defence: ['armor', 'armor_desc'],
  id_addon_decoration: ['decoration', 'decoration_desc'],
};

const isSet = (v: FieldValue | undefined) => v !== undefined && v.value !== null;

/**
 * Os addons de um registro como o tooltip do jogo os agrupa (porte de addons_html em site/inc/fields.php):
 * equipamento sorteia de "addons" ao dropar e de "rands" ao ser criado, e pode ter um addon "uniques".
 * `withRefine`: inclui levelup_addon (a página do item o mostra numa aba própria).
 */
export function addonLayout(v: Map<string, FieldValue>, withRefine: boolean): AddonLayout | null {
  const equipment = isSet(v.get('probability_addon_num0')) || isSet(v.get('probability_unique'));
  const groups = new Map<string, { id: number; prob: number | null }[]>();
  const singles: AddonLayout['singles'] = [];
  const ids: number[] = [];

  for (const [f, val] of v) {
    if (!val.int || val.value <= 0 || !fieldIsAddon(f) || (f === 'levelup_addon' && !withRefine)) continue;
    ids.push(val.value);
    const m = /^(addons|rands|uniques)_(\d+)_id/.exec(f);
    if (m) {
      let prob: number | null = null;
      for (const pf of [`${m[1]}_${m[2]}_probability_${m[1].replace(/s+$/, '')}`, `${m[1]}_${m[2]}_probability`]) {
        if (isSet(v.get(pf))) {
          prob = num(v.get(pf));
          break;
        }
      }
      if (!groups.has(m[1])) groups.set(m[1], []);
      groups.get(m[1])!.push({ id: val.value, prob });
    } else {
      const gem = GEM_SLOT[f];
      const slot: AddonSlot | null = gem ? gem[0] : f === 'levelup_addon' ? 'refine' : null;
      const desc = gem ? v.get(gem[1]) : undefined;
      const descText = desc && String(desc.value ?? '').trim() !== '' ? String(desc.value) : null;
      singles.push({ field: f, slot, id: val.value, descText });
    }
  }
  if (ids.length === 0) return null;

  // a maioria dos equipamentos usa a mesma lista para os dois
  let dropKind: AddonGroupKind = equipment ? 'drop' : 'addons';
  const addons = groups.get('addons');
  if (addons?.length && JSON.stringify(groups.get('rands')) === JSON.stringify(addons)) {
    dropKind = 'dropOrCraft';
    groups.delete('rands');
  }

  const counts = new Map<number, number>();
  for (const [f, val] of v) {
    const m = /^probability_addon_num_?(\d+)$/.exec(f);
    if (m && num(val) > 0) counts.set(Number(m[1]), num(val));
  }

  const uniqueProb = num(v.get('probability_unique')) || null;
  const kinds: [string, AddonGroupKind][] = [
    ['addons', dropKind],
    ['rands', 'craft'],
    ['uniques', 'unique'],
  ];
  return {
    counts: [...counts].map(([n, prob]) => ({ n, prob })),
    groups: kinds
      .filter(([g]) => groups.get(g)?.length)
      .map(([g, kind]) => ({ kind, uniqueProb: kind === 'unique' ? uniqueProb : null, entries: groups.get(g)! })),
    singles,
    ids,
  };
}
