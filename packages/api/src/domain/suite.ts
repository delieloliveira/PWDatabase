import type { FieldValue } from './record.js';

/**
 * Um Conjunto (registro de SUITE_ESSENCE): as peças (equipments_N_id) e o bônus de addons_K_id, que vale a
 * partir de K+1 peças, como o cliente lê (porte de suite_html em site/inc/fields.php).
 */
export function suiteLayout(
  v: Map<string, FieldValue>
): { pieces: number[]; bonus: { pieces: number; addonIds: number[] }[] } | null {
  const pieces: number[] = [];
  const bonus = new Map<number, number[]>();
  for (const [f, val] of v) {
    if (!val.int || val.value <= 0) continue;
    if (/^equipments_\d+_id$/.test(f)) pieces.push(val.value);
    else {
      const m = /^addons_(\d+)_id$/.exec(f);
      if (m) {
        const n = Number(m[1]) + 1;
        if (!bonus.has(n)) bonus.set(n, []);
        bonus.get(n)!.push(val.value);
      }
    }
  }
  if (pieces.length === 0 && bonus.size === 0) return null;
  return { pieces, bonus: [...bonus].map(([n, addonIds]) => ({ pieces: n, addonIds })) };
}
