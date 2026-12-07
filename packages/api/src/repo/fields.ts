import { classesOfMask } from '../domain/classes.js';
import { fieldIsAddon, fieldIsClassMask, fieldMayBeItem } from '../domain/fields.js';
import type { FieldValue } from '../domain/record.js';
import { floatText } from '../domain/round.js';
import type { AddonRef, ItemRef } from '../routes/schemas.js';
import type { DatasetRepo } from './repo.js';

export type FieldsRow = {
  field: string;
  kind: 'classMask' | 'addon' | 'item' | 'number' | 'text';
  value: string | number;
  classes?: { all: boolean; ids: number[] };
  addon?: AddonRef;
  item?: ItemRef;
};
export type FieldsTable = { listName: string; total: number; addonList: number | null; rows: FieldsRow[] };

/**
 * Todos os campos de um registro, como a tabela "All fields" do PHP (render_fields): esconde 0, 0.0, '' e
 * null (e `bytes` só com zeros); liga a máscara de classes, o addon e o item quando o valor é mesmo um.
 */
export async function fieldsTable(repo: DatasetRepo, list: number, values: Map<string, FieldValue>): Promise<FieldsTable> {
  const info = (await repo.lists()).get(list);
  const candidates: number[] = [];
  const addonIds: number[] = [];
  for (const [f, v] of values) {
    if (!v.int || v.value <= 0) continue;
    if (fieldIsAddon(f)) addonIds.push(v.value);
    else if (fieldMayBeItem(f)) candidates.push(v.value);
  }
  const items = await repo.itemsById(candidates);
  const addons = await repo.addonTexts(addonIds);
  const classIds = (await repo.classIds()).map((c) => c.id);
  const types = info?.types ?? [];
  const rows: FieldsRow[] = [];
  let i = 0;
  for (const [field, v] of values) {
    const type = types[i++] ?? '';
    const val = v.value;
    if (val === 0 || val === '' || val === null || (type === 'bytes' && String(val).replace(/^0+|0+$/g, '') === '')) continue;
    if (v.int && fieldIsClassMask(field)) {
      rows.push({ field, kind: 'classMask', value: v.value, classes: classesOfMask(v.value, classIds) });
    } else if (v.int && addons.has(v.value) && fieldIsAddon(field)) {
      rows.push({ field, kind: 'addon', value: v.value, addon: { id: v.value, text: addons.get(v.value)! } });
    } else if (v.int && items.has(v.value) && fieldMayBeItem(field)) {
      const it = items.get(v.value)!;
      rows.push({ field, kind: 'item', value: v.value, item: { id: it.id, name: it.name, icon: it.icon, color: it.color } });
    } else if (!v.int && typeof val === 'number') {
      rows.push({ field, kind: 'number', value: floatText(val) });
    } else {
      rows.push({ field, kind: typeof val === 'number' ? 'number' : 'text', value: typeof val === 'number' ? val : String(val) });
    }
  }
  return { listName: info?.name ?? '', total: values.size, addonList: await repo.listIdx('EQUIPMENT_ADDON'), rows };
}
