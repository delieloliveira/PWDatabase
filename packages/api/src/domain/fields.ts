// Classificação dos campos de um registro pelo nome, portada de site/inc/fields.php (field_is_addon,
// field_may_be_item, field_is_class_mask). Só o nome do campo decide; vale para qualquer lista e versão.

/** Campo que guarda o id de um EQUIPMENT_ADDON (addons_1_id_addon, rands_1_id_rand, id_addon_damage…). */
export function fieldIsAddon(f: string): boolean {
  return /addon|^rands_\d+_id_rand$|^uniques_\d+_id_unique$/i.test(f) && !/probability|rate|ratio|time|^num_|_num|fee|exp/i.test(f);
}

const REF_ITEM = new Set(['item', 'items', 'goods', 'matter', 'matters']);
const NOT_ITEM_LAST = new Set([
  'count', 'num', 'prob', 'probability', 'rate', 'price', 'time', 'timelength', 'stamp', 'mask', 'level', 'expire', 'fee',
]);
const OTHER_THINGS = new Set([
  'combo', 'class', 'race', 'gender', 'npc', 'mine', 'mines', 'monster', 'map', 'region', 'title', 'profession', 'strategy',
  'color', 'flag', 'controller', 'config', 'texture', 'icon', 'count', 'num', 'server',
]);

/**
 * Campo cujo valor provavelmente é o id de um Item (…_id, id_…, goods, matter…). Contagens, chances, preços,
 * máscaras de classe e ids de outras coisas (npc, map, monster…) não são.
 */
export function fieldMayBeItem(f: string): boolean {
  if (!/(^|_)id(_|$)|_id\d*$|^id\d|goods|matter|item/i.test(f) || /^ID$|space|skill|type|task|model|gfx|sfx/i.test(f) || fieldIsAddon(f)) {
    return false;
  }
  const t = f.replace(/\d+/g, '').toLowerCase().split('_').filter((s) => s.length > 0);
  const last = t[t.length - 1];
  // o que o id nomeia: …_item_id, item_id_after_N, id_goods
  let ref = last;
  const idAt = t.lastIndexOf('id');
  if (idAt > 0 && (idAt === t.length - 1 || t[idAt - 1] === 'item')) ref = t[idAt - 1];
  if (ref !== undefined && REF_ITEM.has(ref)) return true;
  if (last !== undefined && NOT_ITEM_LAST.has(last)) return false;
  return !t.some((token) => OTHER_THINGS.has(token));
}

/** Campo que guarda uma máscara de classes (bit = character_class_id). */
export function fieldIsClassMask(f: string): boolean {
  return /^character_combo_id\d*$/i.test(f);
}
