import { NATIVE_LANG, parseDatabaseName } from './names.js';

/** Um Data set: o conteúdo de uma Versão num idioma, guardado num banco `pwdb_*`. */
export type DatasetInfo = {
  key: string;
  database: string;
  version: string;
  lang: string;
  title: string;
  default: boolean;
};

/**
 * Monta a lista dos Data sets a partir dos bancos e das tabelas `meta`. `meta.title`, `meta.version` e
 * `meta.lang` valem mais que o nome do banco. O padrão é o Data set nativo de `defaultVersion`; sem ele, o
 * primeiro pela chave. Sempre há exatamente um padrão quando a lista não está vazia.
 */
export function buildRegistry(
  entries: { database: string; meta: Record<string, string> }[],
  defaultVersion?: string
): DatasetInfo[] {
  const datasets: DatasetInfo[] = [];
  for (const { database, meta } of entries) {
    const parsed = parseDatabaseName(database);
    if (!parsed) continue;
    datasets.push({
      key: parsed.key,
      database,
      version: meta.version || parsed.version,
      lang: meta.lang || parsed.lang,
      title: meta.title || parsed.key,
      default: false,
    });
  }
  datasets.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const chosen =
    datasets.find((d) => d.version === defaultVersion && d.lang === NATIVE_LANG) ??
    datasets.find((d) => d.version === defaultVersion) ??
    datasets[0];
  if (chosen) chosen.default = true;
  return datasets;
}
