/**
 * Classes do Data set (bit de character_combo_id = character_class_id), lidas do CHARRACTER_CLASS_CONFIG
 * (grafia do cfg). Sem a lista (dados muito antigos), as 8 primeiras classes. Porte de class_names().
 */
export function classIdsFromConfig(rows: { name: string; classId: number }[]): { id: number; dbName: string }[] {
  const out = new Map<number, string>();
  for (const r of rows) if (r.classId >= 0 && r.classId < 32) out.set(r.classId, r.name);
  if (out.size === 0) for (let id = 0; id < 8; id++) out.set(id, '');
  return [...out].sort((a, b) => a[0] - b[0]).map(([id, dbName]) => ({ id, dbName }));
}

/** Quais classes da máscara podem usar o item; `all` quando todas as classes do Data set podem. */
export function classesOfMask(mask: number, all: number[]): { all: boolean; ids: number[] } {
  const ids = all.filter((id) => Math.floor(mask / 2 ** id) % 2 === 1);
  return { all: ids.length > 0 && ids.length === all.length, ids };
}
