/**
 * O mesmo item em vários slots de drop da mesma origem: as chances somam. Resultado em ordem decrescente de
 * chance (estável: empates mantêm a ordem de chegada), como em site/pages/item.php.
 */
export function sumDrops<T extends { srcList: number; srcId: number; prob: number }>(rows: T[]): T[] {
  const byOrigin = new Map<string, T>();
  for (const r of rows) {
    const k = `${r.srcList}:${r.srcId}`;
    const seen = byOrigin.get(k);
    if (seen) seen.prob += r.prob;
    else byOrigin.set(k, { ...r });
  }
  return [...byOrigin.values()].sort((a, b) => b.prob - a.prob);
}
