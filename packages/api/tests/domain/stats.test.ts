import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { itemStats, type ItemStats, type Stat } from '../../src/domain/stats.js';
import { combineRecord, parseRecordData } from '../../src/domain/record.js';
import { decode, numberFormat, phpPct } from './php-html.js';

type GoldenRecord = { list: number; id: number; data: string; subType: { attackSpeed: number; attackShortRange: number } | null; html: string };
const golden: { lists: Record<string, { name: string; fields: string[] }>; records: GoldenRecord[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'golden', 'stats.json'), 'utf8')
);

const LABEL: Record<Stat['key'], string> = {
  type: 'Type', attackRate: 'Attack rate', weakRange: 'Weak range', attackRange: 'Attack range',
  physicalAttack: 'Physical attack', magicAttack: 'Magic attack', physicalDefense: 'Physical defense',
  resistMetal: 'Metal resistance', resistWood: 'Wood resistance', resistWater: 'Water resistance',
  resistFire: 'Fire resistance', resistEarth: 'Earth resistance', hp: 'HP', mp: 'MP', evasion: 'Evasion', durability: 'Durability',
};
const REQ = { strength: 'Strength', dexterity: 'Dexterity', magic: 'Magic', vitality: 'Vitality', reputation: 'Reputation' };
const nf = (x: number) => numberFormat(x, 0);
const trim2 = (x: number) => numberFormat(x, 2).replace(/\.?0+$/, '');
const range = (lo: number, hi: number) => (lo === hi ? nf(lo) : `${nf(lo)}–${nf(hi)}`);

/** Formatador só de teste: a saída do TS no texto em inglês que o PHP escreve. */
function text(s: Stat): string {
  switch (s.key) {
    case 'type':
      return s.mode === 'ranged' ? 'Ranged' : s.mode === 'melee' ? 'Melee (close range)' : '';
    case 'attackRate':
      return `${numberFormat(s.value!, 2)} attacks/sec`;
    case 'weakRange':
    case 'attackRange':
      return trim2(s.value!);
    case 'physicalAttack':
    case 'magicAttack':
      if (s.bonus) return '+' + range(s.low!, s.high!);
      return `${nf(s.low!)}–${s.highMin !== undefined ? `${nf(s.highMin)}~${nf(s.high!)}` : nf(s.high!)}`;
    case 'durability':
      return range(s.low!, s.high!);
    default:
      return '+' + range(s.low!, s.high!);
  }
}

function expected(st: ItemStats): string[][] {
  const blocks: string[][] = [];
  if (st.stats.length) blocks.push(st.stats.map((s) => `${LABEL[s.key]}=${text(s)}`));
  if (st.requirements.length) blocks.push(['h3:Requirements', ...st.requirements.map((r) => `${REQ[r.key]}=${nf(r.value)}`)]);
  if (st.sockets.length) {
    blocks.push([
      'h3:Sockets',
      ...st.sockets.map(
        (s) =>
          `${s.when === 'craft' ? 'When crafted' : 'When dropped'}=` +
          s.options.map((o) => `${o.sockets === 0 ? 'no socket' : `${o.sockets} socket${o.sockets > 1 ? 's' : ''}`} ${phpPct(o.prob)}`).join(', ')
      ),
    ]);
  }
  return blocks;
}

function actual(html: string): string[][] {
  return [...html.matchAll(/(?:<h3>(.*?)<\/h3>)?<table[^>]*>(.*?)<\/table>/g)].map((m) => [
    ...(m[1] ? [`h3:${m[1]}`] : []),
    ...[...m[2].matchAll(/<tr><td class="type">(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(
      (r) => `${decode(r[1])}=${decode(r[2].replace(/<[^>]+>/g, ''))}`
    ),
  ]);
}

describe('itemStats igual ao stats_html do PHP', () => {
  test.each(golden.records.map((r) => [`${golden.lists[r.list].name} #${r.id}`, r] as const))('%s', (_n, r) => {
    const v = combineRecord(golden.lists[r.list].fields, parseRecordData(r.data));
    expect(expected(itemStats(v, r.subType))).toEqual(actual(r.html));
  });
});

test('arma sem WEAPON_SUB_TYPE: tipo sem taxa de ataque, sem erro', () => {
  const v = combineRecord(['short_range_mode', 'id_sub_type', 'damage_low', 'damage_high_min', 'damage_high_max'], parseRecordData('[1, 999, 10, 0, 18]'));
  const st = itemStats(v, null);
  expect(st.stats.map((s) => s.key)).toEqual(['type', 'physicalAttack']);
});
