/** Quests de um NPC ou monstro em ordem de nível mínimo e id (quest_sections em site/inc/app.php). */
export function sortQuests<T extends { lvlMin: number; id: number }>(qs: T[]): T[] {
  return [...qs].sort((a, b) => a.lvlMin - b.lvlMin || a.id - b.id);
}
