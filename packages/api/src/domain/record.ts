/**
 * Um valor de campo de um registro do elements.data. `int` reproduz o `is_int` do PHP depois do json_decode:
 * depende do texto do JSON (`1.0` é float, `1` é inteiro), que o JSON.parse comum apagaria.
 */
export type FieldValue = { int: true; value: number } | { int: false; value: number | string | null };

const INT_TEXT = /^-?\d+$/;

/** Lê o array posicional `el_record.data`, guardando se cada número era inteiro no JSON. */
export function parseRecordData(json: string): FieldValue[] {
  const raw = JSON.parse(json, function (this: unknown, _key, value, context?: { source?: string }) {
    if (typeof value === 'number' && context?.source !== undefined) {
      return { int: INT_TEXT.test(context.source), value };
    }
    return value;
  }) as unknown[];
  return raw.map((v) =>
    v !== null && typeof v === 'object' && 'int' in (v as object)
      ? (v as FieldValue)
      : { int: false, value: (v as string | null) ?? null }
  );
}

/** Nomes dos campos da lista + valores do registro (o `array_combine` do PHP). */
export function combineRecord(fields: string[], data: FieldValue[]): Map<string, FieldValue> {
  const out = new Map<string, FieldValue>();
  fields.forEach((f, i) => out.set(f, data[i] ?? { int: false, value: null }));
  return out;
}

/** Valor inteiro positivo de um campo (o `is_int($val) && $val > 0` do PHP), ou null. */
export function positiveInt(v: FieldValue | undefined): number | null {
  return v && v.int && v.value > 0 ? v.value : null;
}

/** Número de um campo (o `(float)$v[$k] ?? 0` do PHP). */
export function num(v: FieldValue | undefined): number {
  if (!v) return 0;
  const n = typeof v.value === 'number' ? v.value : Number(v.value);
  return Number.isFinite(n) ? n : 0;
}
