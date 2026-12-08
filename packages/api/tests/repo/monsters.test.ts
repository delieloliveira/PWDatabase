import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { monsterDetail, monsterPage, type MonsterDetail } from '../../src/repo/monsters.js';
import { DatasetRepo } from '../../src/repo/repo.js';
import { NotFoundError } from '../../src/routes/datasets.routes.js';
import { numberFormat, phpPct } from '../domain/php-html.js';
import { devPool, withDb } from './devdb.js';

const ref = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'parity', 'reference', 'monsters.pw155.json'), 'utf8'));

const PHP_LABEL: Record<string, string> = {
  level: 'Level', hp: 'HP', exp: 'Experience', spirit: 'Spirit', coins: 'Coins', physicalAttack: 'Physical attack',
  magicAttack: 'Magic attack', physicalDefense: 'Physical defense', magicDefense: 'Magic defense', accuracy: 'Accuracy',
  evasion: 'Evasion', attackRange: 'Attack range', attackSpeed: 'Attack speed', speed: 'Speed', behaviour: 'Behaviour', hpRegen: 'HP regeneration',
};
const EL: Record<string, string> = { metal: 'Metal', wood: 'Wood', water: 'Water', fire: 'Fire', earth: 'Earth' };
// $num do PHP: 1 casa só quando o valor não é inteiro
const num = (v: number) => numberFormat(v, Number.isInteger(v) ? 0 : 1);
const trim = (s: string) => s.replace(/\.?0+$/, '');
const round1 = (v: number) => String(Math.round(v * 10) / 10);

/** A ficha da API no texto que o PHP escreve. */
function statsText(d: MonsterDetail): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of d.stats) {
    const label = PHP_LABEL[s.key];
    switch (s.key) {
      case 'level':
        out[label] = String(s.value);
        break;
      case 'coins':
        out[label] = num(s.value!) + (s.variance ? ` ± ${num(s.variance)}` : '');
        break;
      case 'physicalAttack':
      case 'magicAttack':
        out[label] = `${num(s.min!)} – ${num(s.max!)}`;
        break;
      case 'magicDefense':
        out[label] = s.elements!.map((e) => `${EL[e.element]} ${num(e.value)}`).join(' · ');
        break;
      case 'attackRange':
        out[label] = `${trim(numberFormat(s.value!, 1))} m`;
        break;
      case 'attackSpeed':
        out[label] = `${trim(numberFormat(s.value!, 2))} s`;
        break;
      case 'speed':
        out[label] = `walk ${round1(s.walk!)} · run ${round1(s.run!)} m/s`;
        break;
      case 'behaviour':
        out[label] = s.aggressive ? 'Aggressive' : 'Passive';
        break;
      default:
        out[label] = num(s.value!);
    }
  }
  if (d.links.petEgg) out['Captured as'] = d.links.petEgg.item?.name ?? `#${d.links.petEgg.id}`;
  if (d.links.leavesResource) out['Leaves resource'] = (d.links.leavesResource.resource.name ?? '') + (d.links.leavesResource.count > 1 ? ` ×${d.links.leavesResource.count}` : '');
  if (d.links.summons) out['Summons'] = (d.links.summons.monster.name ?? '') + (d.links.summons.count > 1 ? ` ×${d.links.summons.count}` : '');
  if (d.links.usedByNpcs.length) out['Used by NPC'] = d.links.usedByNpcs.map((n) => n.name ?? `#${n.id}`).join(', ');
  return out;
}

function skillRow(s: MonsterDetail['skills'][number]): string[] {
  const when =
    s.when === 'normal' ? 'normal attack' : s.when === 'death' ? 'on death' : s.when === 'hp' ? `below ${s.hpBelow}% HP${s.prob !== null ? `, ${phpPct(s.prob)}` : ''}` : '';
  return [`${s.name ?? `Skill #${s.id}`} #${s.id}`, s.level === null ? '' : String(s.level), when];
}

withDb('monstros iguais aos do PHP', () => {
  const pool = devPool();
  const repo = new DatasetRepo(pool);
  afterAll(() => pool.end());

  const LISTS: Record<string, Parameters<typeof monsterPage>[1]> = {
    'p=mobs': { page: 1, dir: 'asc' },
    'p=mobs&lv=30-39&sort=hp&dir=desc': { lv: '30-39', sort: 'hp', dir: 'desc', page: 1 },
    'p=mobs&q=Aranha&all=1&pg=2': { q: 'Aranha', all: true, page: 2, dir: 'asc' },
  };
  test.each(ref.lists.map((l: { query: string }) => [l.query, l]))('lista %s', async (query, l: { total: number; rows: { id: number; cells: string[] }[] }) => {
    const p = await monsterPage(repo, LISTS[query as string]);
    expect(p.total).toBe(l.total);
    expect(p.rows.map((r) => r.id)).toEqual(l.rows.map((r) => r.id));
    p.rows.forEach((r, i) => {
      const cells = l.rows[i].cells;
      expect([String(r.level), numberFormat(r.life), numberFormat(r.exp), r.typeName ?? '', String(r.id)]).toEqual([cells[1], cells[2], cells[3], cells[4], cells[6]]);
      expect(cells[0].endsWith('●')).toBe(r.aggressive);
    });
  });

  describe.each(ref.details.map((d: { id: number }) => [d.id, d]))('monstro %s', (id, want) => {
    test('ficha, drops, skills, quests e campos', async () => {
      const d = await monsterDetail(repo, id as number);
      expect(d.monster.name).toBe(want.name);
      expect(`Monster${d.monster.typeName ? ` · ${d.monster.typeName}` : ''} · ID ${d.monster.id}`).toBe(want.path.split(' · ID ')[0] + ` · ID ${d.monster.id}`);
      expect(statsText(d)).toEqual(want.stats);
      // ORDER BY prob DESC não desempata: dentro da mesma chance, a ordem é a do banco
      const byChance = (rs: { id: number; chance: string }[]) => {
        const out: string[] = [];
        for (let i = 0; i < rs.length; ) {
          let j = i;
          while (j < rs.length && rs[j].chance === rs[i].chance) j++;
          out.push(...rs.slice(i, j).map((r) => `${r.id}@${r.chance}`).sort());
          i = j;
        }
        return out;
      };
      expect(byChance(d.drops.rows.map((r) => ({ id: r.id, chance: phpPct(r.prob) })))).toEqual(byChance(want.drops));
      const note: string[] = [];
      if (d.drops.dropTimes > 1) note.push(`Rolled ${d.drops.dropTimes} times per kill.`);
      if (d.drops.perRoll.length) note.push(`Items per roll: ${d.drops.perRoll.map((p) => `${p.n} → ${phpPct(p.prob)}`).join(' · ')}.`);
      // sem drops o PHP não mostra o painel (nem a nota)
      expect(d.drops.rows.length && note.length ? `${note.join(' ')} Each dropped item is picked by the chance below.` : null).toBe(want.dropNote);
      expect(d.skills.map(skillRow)).toEqual(want.skills);
      expect(d.quests.rows.map((q) => q.id)).toEqual(want.quests);
      expect(`${d.fields.rows.length} set of ${d.fields.total}`).toBe(want.fieldsSummary);
    });
  });

  test('monstro inexistente → NotFoundError', async () => {
    await expect(monsterDetail(repo, 99999999)).rejects.toBeInstanceOf(NotFoundError);
  });
  test('tipo que não existe: lista vazia', async () => {
    const p = await monsterPage(repo, { t: 'não existe', page: 1, dir: 'asc' });
    expect(p.total).toBe(0);
  });
  test('tipos para o filtro, sem N/A', async () => {
    const { monsterTypes } = await import('../../src/repo/monsters.js');
    const types = await monsterTypes(repo);
    expect(types.length).toBeGreaterThan(10);
    expect(types.some((t) => t.name.startsWith('N/A'))).toBe(false);
  });
});
