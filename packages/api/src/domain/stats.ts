import { num, type FieldValue } from './record.js';

export type StatKey =
  | 'type' | 'attackRate' | 'weakRange' | 'attackRange' | 'physicalAttack' | 'magicAttack' | 'physicalDefense'
  | 'resistMetal' | 'resistWood' | 'resistWater' | 'resistFire' | 'resistEarth' | 'hp' | 'mp' | 'evasion' | 'durability';

/**
 * Um stat: `value` (taxa de ataque, alcances), `low`/`high` (faixas; `bonus` = soma ao atributo do personagem)
 * ou, no dano de arma, `low`–`high` com `highMin` quando o máximo sorteia entre `highMin` e `high`.
 */
export type Stat = {
  key: StatKey;
  mode?: 'ranged' | 'melee' | null;
  value?: number;
  low?: number;
  high?: number;
  highMin?: number;
  bonus?: boolean;
};

export type RequirementKey = 'strength' | 'dexterity' | 'magic' | 'vitality' | 'reputation';
export type ItemStats = {
  stats: Stat[];
  requirements: { key: RequirementKey; value: number }[];
  sockets: { when: 'craft' | 'drop'; options: { sockets: number; prob: number }[] }[];
};

const ELEMENTS: StatKey[] = ['resistMetal', 'resistWood', 'resistWater', 'resistFire', 'resistEarth'];

/**
 * Stats base de arma, armadura ou ornamento, como o tooltip do cliente e o gerador de itens do servidor
 * (porte de stats_html em site/inc/fields.php): taxa de ataque = 1 / attack_speed do WEAPON_SUB_TYPE,
 * short_range_mode 0 à distância, 1 e 2 corpo a corpo.
 */
export function itemStats(
  v: Map<string, FieldValue>,
  subType: { attackSpeed: number; attackShortRange: number } | null
): ItemStats {
  const f = (k: string) => num(v.get(k));
  const has = (k: string) => v.has(k) && v.get(k)!.value !== null;
  const stats: Stat[] = [];
  const band = (key: StatKey, lo: string, hi: string, bonus = true) => {
    if (f(lo) || f(hi)) stats.push({ key, low: f(lo), high: f(hi), ...(bonus ? { bonus: true } : {}) });
  };

  if (has('short_range_mode')) {
    const mode = f('short_range_mode');
    stats.push({ key: 'type', mode: mode === 0 ? 'ranged' : mode === 1 || mode === 2 ? 'melee' : null });
    if (f('id_sub_type') > 0 && subType) {
      if (subType.attackSpeed > 0) stats.push({ key: 'attackRate', value: 1 / subType.attackSpeed });
      if (subType.attackShortRange > 0) stats.push({ key: 'weakRange', value: subType.attackShortRange });
    }
    if (f('attack_range') > 0) stats.push({ key: 'attackRange', value: f('attack_range') });
  }
  for (const [key, lo, hmin, hmax] of [
    ['physicalAttack', 'damage_low', 'damage_high_min', 'damage_high_max'],
    ['magicAttack', 'magic_damage_low', 'magic_damage_high_min', 'magic_damage_high_max'],
  ] as const) {
    if (!has(hmax)) {
      // ornamentos: damage_low / damage_high, somados ao ataque de quem usa
      band(key, lo, lo.replace('_low', '_high'));
      continue;
    }
    if (!f(lo) && !f(hmin) && !f(hmax)) continue;
    const s: Stat = { key, low: f(lo), high: f(hmax) };
    if (f(hmin) && f(hmin) !== f(hmax)) s.highMin = f(hmin);
    stats.push(s);
  }
  band('physicalDefense', 'defence_low', 'defence_high');
  ELEMENTS.forEach((key, i) => band(key, `magic_defences_${i + 1}_low`, `magic_defences_${i + 1}_high`));
  band('hp', 'hp_enhance_low', 'hp_enhance_high');
  band('mp', 'mp_enhance_low', 'mp_enhance_high');
  band('evasion', 'armor_enhance_low', 'armor_enhance_high');
  band('durability', 'durability_min', 'durability_max', false);

  const requirements: ItemStats['requirements'] = [];
  for (const [key, field] of [
    ['strength', 'require_strength'],
    ['dexterity', 'require_agility'],
    ['magic', 'require_energy'],
    ['vitality', 'require_tili'],
    ['reputation', 'require_reputation'],
  ] as const) {
    const value = Math.trunc(f(field));
    if (value > 0) requirements.push({ key, value });
  }

  const sockets: ItemStats['sockets'] = [];
  for (const [prefix, when] of [
    ['make', 'craft'],
    ['drop', 'drop'],
  ] as const) {
    const options: { sockets: number; prob: number }[] = [];
    for (const [name, val] of v) {
      const m = (prefix === 'make' ? /^make_probability_socket(\d+)$/ : /^drop_probability_socket(\d+)$/).exec(name);
      if (m && num(val) > 0) options.push({ sockets: Number(m[1]), prob: num(val) });
    }
    if (options.length) sockets.push({ when, options });
  }
  return { stats, requirements, sockets };
}
