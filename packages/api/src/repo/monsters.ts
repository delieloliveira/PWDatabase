import { orderBy, sortName, type SortColumn } from '../domain/sort.js';
import { num, positiveInt, type FieldValue } from '../domain/record.js';
import { NotFoundError } from '../routes/datasets.routes.js';
import type { ItemRef, RecordRef, Where } from '../routes/schemas.js';
import { first, rows } from './db.js';
import { fieldsTable, type FieldsTable } from './fields.js';
import { itemRef } from './item.js';
import { PER_PAGE } from './items.js';
import { locations, type Locations } from './locations.js';
import { monsterQuests, type QuestList } from './questSections.js';
import type { DatasetRepo } from './repo.js';
import { likePattern } from './search.js';

export const LEVEL_BANDS = ['1-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-99', '100-109', '110-150', '151-999'];

/** Coluna "Onde": o mapa com mais pontos (mesma regra do PHP para mobs, npcs e mines). */
export const whereColumn = (alias: string): SortColumn => ({
  sql: `(SELECT COALESCE(NULLIF(mp.name, ''), mp.path) FROM spawn s JOIN map mp ON mp.path = s.map WHERE s.tid = ${alias}.id
                                  GROUP BY s.map, mp.name ORDER BY COUNT(*) DESC, s.map LIMIT 1)`,
  blank: `NOT EXISTS (SELECT 1 FROM spawn s WHERE s.tid = ${alias}.id)`,
});

const COLS: Record<string, SortColumn> = {
  name: sortName('m.name'),
  lv: { sql: 'm.level', numeric: true },
  hp: { sql: 'm.life', numeric: true },
  exp: { sql: 'm.exp', numeric: true },
  type: { sql: 'm.type_name', blank: "m.type_name IS NULL OR m.type_name = '' OR m.type_name LIKE 'N/A%'" },
  where: whereColumn('m'),
  id: { sql: 'm.id', numeric: true },
};

/** Tipo de monstro sem os "N/A…" do cfg. */
const cleanType = (t: string | null) => (t && !t.startsWith('N/A') ? t : null);

export type MonsterQuery = { q?: string; lv?: string; t?: string; all?: boolean; page: number; sort?: string; dir: 'asc' | 'desc' };
export type MonsterRow = { id: number; name: string; aggressive: boolean; level: number; life: number; exp: number; typeName: string | null; where: Where };

/** Lista de monstros com filtros (porte de site/pages/mobs.php): por padrão só os que estão em algum mapa. */
export async function monsterPage(repo: DatasetRepo, q: MonsterQuery) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (!q.all) where.push('EXISTS (SELECT 1 FROM spawn s WHERE s.tid = m.id)');
  const band = /^(\d+)-(\d+)$/.exec(q.lv ?? '');
  if (band) {
    where.push('m.level BETWEEN ? AND ?');
    args.push(Number(band[1]), Number(band[2]));
  }
  const name = (q.q ?? '').trim();
  if (name !== '') {
    where.push('m.name LIKE ?');
    args.push(likePattern(name));
  }
  if (q.t) {
    where.push('m.type_name = ?');
    args.push(q.t);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await first<{ n: number }>(repo.pool, `SELECT COUNT(*) n FROM mob m ${w}`, args))?.n ?? 0);
  const order = orderBy(COLS, q.sort, q.dir, 'm.level, m.name, m.id', "m.name = '', m.name, m.id", (await repo.caps()).natural);
  const found = await rows<{ id: number; name: string; aggressive: number; level: number; life: number; exp: number; type_name: string | null }>(
    repo.pool,
    `SELECT m.* FROM mob m ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, PER_PAGE, (q.page - 1) * PER_PAGE]
  );
  const spawns = await repo.spawnSummary(found.map((r) => Number(r.id)));
  return {
    rows: await Promise.all(
      found.map(
        async (r): Promise<MonsterRow> => ({
          id: Number(r.id),
          name: r.name ?? '',
          aggressive: Number(r.aggressive) !== 0,
          level: Number(r.level),
          life: Number(r.life),
          exp: Number(r.exp),
          typeName: cleanType(r.type_name),
          where: await repo.where(spawns.get(Number(r.id)), 2),
        })
      )
    ),
    total,
    page: q.page,
    perPage: PER_PAGE,
  };
}

/** Tipos de monstro para o filtro, com contagem. */
export async function monsterTypes(repo: DatasetRepo) {
  return (
    await rows<{ type_name: string; n: number }>(
      repo.pool,
      "SELECT type_name, COUNT(*) n FROM mob WHERE type_name IS NOT NULL AND type_name NOT LIKE 'N/A%' GROUP BY type_name ORDER BY type_name"
    )
  ).map((r) => ({ name: r.type_name, count: Number(r.n) }));
}

export type MonsterStat = {
  key: string;
  value?: number;
  variance?: number;
  min?: number;
  max?: number;
  walk?: number;
  run?: number;
  aggressive?: boolean;
  elements?: { element: 'metal' | 'wood' | 'water' | 'fire' | 'earth'; value: number }[];
};
export type MonsterSkill = { id: number; name: string | null; level: number | null; when: 'always' | 'normal' | 'death' | 'hp'; hpBelow: number | null; prob: number | null };

export type MonsterDetail = {
  monster: { id: number; name: string; typeName: string | null; list: number };
  where: Where;
  stats: MonsterStat[];
  links: {
    petEgg: { id: number; item: ItemRef | null } | null;
    leavesResource: { resource: RecordRef; count: number } | null;
    summons: { monster: RecordRef; count: number } | null;
    usedByNpcs: RecordRef[];
  };
  drops: { rows: { id: number; item: ItemRef | null; prob: number }[]; dropTimes: number; perRoll: { n: number; prob: number }[] };
  skills: MonsterSkill[];
  quests: QuestList;
  locations: Locations;
  fields: FieldsTable;
};

const ELEMENTS = ['metal', 'wood', 'water', 'fire', 'earth'] as const;

/** A ficha do monstro (só os stats presentes e não nulos, como $add do PHP). */
function monsterStats(v: Map<string, FieldValue>): MonsterStat[] {
  const out: MonsterStat[] = [];
  const has = (k: string) => v.has(k) && v.get(k)!.value !== null;
  const f = (k: string) => num(v.get(k));
  const add = (key: string, k: string) => {
    if (has(k) && f(k) !== 0) out.push({ key, value: f(k) });
  };
  add('level', 'level');
  add('hp', 'life');
  add('exp', 'exp');
  add('spirit', 'skillpoint');
  if (f('money_average')) out.push({ key: 'coins', value: f('money_average'), ...(f('money_var') ? { variance: f('money_var') } : {}) });
  if (f('damage_max')) out.push({ key: 'physicalAttack', min: f('damage_min'), max: f('damage_max') });
  if (f('magic_damage_max')) out.push({ key: 'magicAttack', min: f('magic_damage_min'), max: f('magic_damage_max') });
  add('physicalDefense', 'defence');
  const elements = ELEMENTS.flatMap((element, i) => (v.has(`magic_defences_${i + 1}`) ? [{ element, value: f(`magic_defences_${i + 1}`) }] : []));
  if (elements.length) out.push({ key: 'magicDefense', elements });
  add('accuracy', 'attack');
  add('evasion', 'armor');
  if (f('attack_range')) out.push({ key: 'attackRange', value: f('attack_range') });
  if (f('attack_speed')) out.push({ key: 'attackSpeed', value: f('attack_speed') });
  if (f('run_speed')) out.push({ key: 'speed', walk: f('walk_speed'), run: f('run_speed') });
  if (v.has('aggressive_mode')) out.push({ key: 'behaviour', aggressive: f('aggressive_mode') !== 0 });
  add('hpRegen', 'hp_regenerate');
  return out;
}

/** As skills na ordem dos campos: ataque normal, ao morrer, sempre e abaixo de X% de HP. */
function monsterSkills(v: Map<string, FieldValue>): Omit<MonsterSkill, 'name'>[] {
  const out: Omit<MonsterSkill, 'name'>[] = [];
  const lv = (k: string) => {
    const x = v.get(k);
    return x && x.value !== null && x.value !== '' ? num(x) : null;
  };
  for (const [k, val] of v) {
    if (!val.int || val.value <= 0) continue;
    let m: RegExpExecArray | null;
    if ((m = /^skills_(\d+)_id_skill$/.exec(k))) out.push({ id: val.value, level: lv(`skills_${m[1]}_level`), when: 'always', hpBelow: null, prob: null });
    else if ((m = /^skill_hp(\d+)_(\d+)_id_skill$/.exec(k))) {
      const p = v.get(`skill_hp${m[1]}_${m[2]}_probability`);
      out.push({ id: val.value, level: lv(`skill_hp${m[1]}_${m[2]}_level`), when: 'hp', hpBelow: Number(m[1]), prob: p && p.value !== null ? num(p) : null });
    } else if (k === 'id_skill') out.push({ id: val.value, level: lv('skill_level'), when: 'normal', hpBelow: null, prob: null });
    else if (k === 'blew_death_id_skill') out.push({ id: val.value, level: lv('blew_death_id_level'), when: 'death', hpBelow: null, prob: null });
  }
  return out;
}

/** Nomes das habilidades (skillstr.txt do cliente). */
export async function skillNames(repo: DatasetRepo, ids: number[]): Promise<Map<number, string>> {
  const want = [...new Set(ids)];
  if (want.length === 0) return new Map();
  const found = await rows<{ id: number; name: string }>(repo.pool, `SELECT id, name FROM skill WHERE id IN (${want.map(() => '?').join(',')})`, want);
  return new Map(found.map((r) => [Number(r.id), r.name]));
}

/** A página do monstro (porte de site/pages/mob.php), em dados. */
export async function monsterDetail(repo: DatasetRepo, id: number): Promise<MonsterDetail> {
  const monL = await repo.listIdx('MONSTER_ESSENCE');
  const rec = monL === null ? null : await repo.record(monL, id);
  if (!rec || monL === null) throw new NotFoundError('monster', String(id));
  const v = rec.values;
  const sum = await first<{ type_name: string | null }>(repo.pool, 'SELECT type_name FROM mob WHERE id = ?', [id]);

  // um item pode estar em vários slots de drop: as chances somam
  const drops = await rows<{ target: number; prob: number }>(
    repo.pool,
    "SELECT target, SUM(prob) prob FROM xref WHERE rel = 'drop' AND src_list = ? AND src_id = ? GROUP BY target ORDER BY prob DESC",
    [monL, id]
  );
  const dropItems = await repo.itemsById(drops.map((r) => Number(r.target)));
  const perRoll: { n: number; prob: number }[] = [];
  for (let i = 0; i < 8 && v.has(`probability_drop_num${i}`); i++) {
    const p = num(v.get(`probability_drop_num${i}`));
    if (p > 0) perRoll.push({ n: i, prob: p });
  }

  const skills = monsterSkills(v);
  const names = await skillNames(repo, skills.map((s) => s.id));

  const eggId = positiveInt(v.get('id_pet_egg_captured'));
  const egg = eggId === null ? null : (await repo.itemsById([eggId])).get(eggId);
  const mineId = positiveInt(v.get('mine_id'));
  const mineL = await repo.listIdx('MINE_ESSENCE');
  const summonId = positiveInt(v.get('summoned_monster_id'));
  const npcL = await repo.listIdx('NPC_ESSENCE');
  const npcs = await rows<{ id: number; name: string }>(
    repo.pool,
    "SELECT r.id, r.name FROM xref x JOIN el_record r ON r.list = x.src_list AND r.id = x.src_id WHERE x.rel = 'npc_monster' AND x.target = ? LIMIT 20",
    [id]
  );
  const spawns = await repo.spawnSummary([id]);

  return {
    monster: { id, name: rec.name, typeName: cleanType(sum?.type_name ?? null), list: monL },
    where: await repo.where(spawns.get(id), 2),
    stats: monsterStats(v),
    links: {
      petEgg: eggId === null ? null : { id: eggId, item: itemRef(egg ?? undefined) },
      leavesResource:
        mineId === null || mineL === null
          ? null
          : { resource: await repo.recordRef(mineL, mineId, (await repo.names(mineL, [mineId])).get(mineId) ?? null), count: Math.trunc(num(v.get('mine_count'))) },
      summons:
        summonId === null
          ? null
          : { monster: await repo.recordRef(monL, summonId, (await repo.names(monL, [summonId])).get(summonId) ?? null), count: Math.trunc(num(v.get('summon_count'))) },
      usedByNpcs: npcL === null ? [] : await Promise.all(npcs.map((n) => repo.recordRef(npcL, Number(n.id), n.name))),
    },
    drops: {
      rows: drops.map((r) => ({ id: Number(r.target), item: itemRef(dropItems.get(Number(r.target))), prob: Number(r.prob) })),
      dropTimes: Math.trunc(num(v.get('drop_times'))),
      perRoll,
    },
    skills: skills.map((s) => ({ ...s, name: names.get(s.id) ?? null })),
    quests: await monsterQuests(repo, id),
    locations: await locations(repo, id),
    fields: await fieldsTable(repo, monL, v),
  };
}
