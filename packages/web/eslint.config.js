import tseslint from 'typescript-eslint';
import pluginLingui from 'eslint-plugin-lingui';

// Nenhum texto de interface fora do Lingui (ADR 0005).
export default tseslint.config(
  { ignores: ['dist', 'src/api/schema.d.ts', 'src/locales/*.js'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.base],
  },
  pluginLingui.configs['flat/recommended'],
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'lingui/no-unlocalized-strings': [
        'error',
        {
          // Uma "palavra" sem espaço que não começa com maiúscula (chaves, caminhos, códigos) e CONSTANTES.
          ignore: [String.raw`^(?![A-Z])\S+$`, '^[A-Z0-9_-]+$'],
          ignoreNames: [
            { regex: { pattern: 'className', flags: 'i' } },
            { regex: { pattern: '^[A-Z0-9_-]+$' } },
            'src',
            'type',
            'id',
            'to',
            'href',
            'role',
            'lang',
            'key',
          ],
          ignoreFunctions: ['Error', 'console.*', '*.getElementById', '*.includes', '*.startsWith'],
        },
      ],
    },
  }
);
