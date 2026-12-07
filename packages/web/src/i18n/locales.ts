import { i18n } from '@lingui/core';

/** Idiomas com catálogo completo, que aparecem no seletor. O primeiro é o nativo, sem prefixo na URL. */
export const SUPPORTED_LOCALES = ['pt-BR'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'pt-BR';

/**
 * Idioma do prefixo opcional da URL: sem prefixo é pt-BR. Um prefixo que não é um idioma disponível (ou o
 * próprio pt-BR, que nunca usa prefixo) devolve null.
 */
export function localeFromParam(param: string | undefined): Locale | null {
  if (param === undefined || param === '') return DEFAULT_LOCALE;
  if (param === DEFAULT_LOCALE) return null;
  return (SUPPORTED_LOCALES as readonly string[]).includes(param) ? (param as Locale) : null;
}

/** Carrega só o catálogo do idioma pedido (até o pt-BR: o build remove as mensagens padrão). */
export async function activateLocale(locale: Locale): Promise<void> {
  const { messages } = await import(`../locales/${locale}.po`);
  i18n.load(locale, messages);
  i18n.activate(locale);
  document.documentElement.lang = locale;
}
