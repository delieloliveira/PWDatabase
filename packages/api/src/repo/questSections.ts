import { sortQuests } from '../domain/quests.js';
import type { FieldValue } from '../domain/record.js';
import type { QuestRef } from '../routes/schemas.js';
import { rows } from './db.js';
import type { DatasetRepo } from './repo.js';

const LIMIT = 300;
export type QuestList = { total: number; rows: QuestRef[] };

async function questList(repo: DatasetRepo, ids: number[]): Promise<QuestList> {
  const tasks = await repo.tasksById(ids);
  const sorted = sortQuests([...tasks.values()].map((t) => ({ id: t.id, name: t.name, lvlMin: t.lvlMin, lvlMax: t.lvlMax })));
  return { total: sorted.length, rows: sorted.slice(0, LIMIT) };
}

/** Quests de um monstro: matar, contribuir, monstro de evento ou invocar (quest_sections do PHP). */
export async function monsterQuests(repo: DatasetRepo, id: number): Promise<QuestList> {
  const found = await rows<{ task: number }>(
    repo.pool,
    "SELECT task FROM task_ref WHERE kind IN ('kill', 'contrib', 'event_monster', 'summon') AND ref = ?",
    [id]
  );
  return questList(repo, found.map((r) => Number(r.task)));
}

/** Quests que um NPC inicia e conclui, direto (delv_npc / award_npc) e pelos serviços de quest. */
export async function npcQuests(repo: DatasetRepo, id: number, v: Map<string, FieldValue>): Promise<{ starts: QuestList; completes: QuestList }> {
  const part = async (kind: string, rel: string, svcField: string) => {
    const ids = (await rows<{ task: number }>(repo.pool, 'SELECT task FROM task_ref WHERE kind = ? AND ref = ?', [kind, id])).map((r) => Number(r.task));
    const svc = v.get(svcField);
    if (svc && svc.value) {
      for (const r of await rows<{ target: number }>(repo.pool, 'SELECT target FROM xref WHERE rel = ? AND src_id = ?', [rel, Number(svc.value)])) {
        ids.push(Number(r.target));
      }
    }
    return questList(repo, ids);
  };
  return {
    starts: await part('delv_npc', 'task_out', 'id_task_out_service'),
    completes: await part('award_npc', 'task_in', 'id_task_in_service'),
  };
}
