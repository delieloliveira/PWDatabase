import type { Locale } from '../i18n/locales';

const integerFormats = new Map<string, Intl.NumberFormat>();

/** Número inteiro com o separador de milhar do idioma. */
export function formatInteger(value: number, locale: Locale): string {
  let format = integerFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale);
    integerFormats.set(locale, format);
  }
  return format.format(value);
}
