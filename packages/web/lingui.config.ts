import { defineConfig } from '@lingui/cli';
import { formatter } from '@lingui/format-po';

// pt-BR é o idioma nativo: o texto nasce em pt-BR no código (ADR 0005). "pseudo" só em desenvolvimento.
export default defineConfig({
  sourceLocale: 'pt-BR',
  locales: ['pt-BR', 'pseudo'],
  pseudoLocale: { locale: 'pseudo' },
  fallbackLocales: { default: 'pt-BR' },
  catalogs: [{ path: '<rootDir>/src/locales/{locale}', include: ['<rootDir>/src'] }],
  format: formatter({ lineNumbers: false }),
});
