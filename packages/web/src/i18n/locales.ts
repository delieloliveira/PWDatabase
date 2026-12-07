import { i18n } from '@lingui/core';
import { messages as nativeMessages } from '../locales/pt-BR.po';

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

/**
 * Ativa o idioma nativo sem esperar a rede. O I18nProvider não desenha nada antes de haver um idioma ativo,
 * e o pt-BR sempre é necessário (é o nativo e o fallback), por isso o catálogo dele vai no bundle.
 */
export function activateNativeLocale(): void {
  i18n.load(DEFAULT_LOCALE, nativeMessages);
  i18n.activate(DEFAULT_LOCALE);
  document.documentElement.lang = DEFAULT_LOCALE;
}

/** Os outros idiomas carregam só o catálogo pedido, sob demanda. */
export async function activateLocale(locale: Locale): Promise<void> {
  if (locale === DEFAULT_LOCALE) return activateNativeLocale();
  const { messages } = await import(`../locales/${locale}.po`);
  i18n.load(locale, messages);
  i18n.activate(locale);
  document.documentElement.lang = locale;
}
