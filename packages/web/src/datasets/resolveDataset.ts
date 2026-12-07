import type { DatasetInfo } from '../api/client';
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales';

/**
 * Data set de uma Versão no idioma da interface. Sem conteúdo nesse idioma, usa o nativo (pt-BR) e marca
 * `contentFallback`, para a tela avisar. Versão inexistente devolve null.
 */
export function resolveDataset(
  datasets: DatasetInfo[],
  version: string,
  locale: Locale
): { dataset: DatasetInfo; contentFallback: boolean } | null {
  const ofVersion = datasets.filter((d) => d.version === version);
  const inLocale = ofVersion.find((d) => d.lang === locale);
  if (inLocale) return { dataset: inLocale, contentFallback: false };
  const native = ofVersion.find((d) => d.lang === DEFAULT_LOCALE);
  return native ? { dataset: native, contentFallback: true } : null;
}

/** Versão aberta por padrão: a do Data set marcado como padrão pela API. */
export function defaultVersion(datasets: DatasetInfo[]): string {
  return (datasets.find((d) => d.default) ?? datasets[0])?.version ?? '';
}
