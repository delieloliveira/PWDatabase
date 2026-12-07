# Lingui para i18n, com texto pt-BR no código

A interface usa Lingui: o texto é escrito em pt-BR direto no código (macros `Trans` e `t`), e os catálogos `.po` de cada idioma são extraídos dele. Só o vocabulário do domínio que chega da API como código (`class.5`, `list.WEAPON_ESSENCE`, `stats.attackRate`) usa IDs explícitos. Assim o pt-BR é a fonte da verdade sem precisar manter um catálogo à mão, e o `eslint-plugin-lingui` cobre a regra contra texto fixo.

## Considered Options

- **react-i18next** e **FormatJS (react-intl)**: ambas trabalham com catálogos JSON de chaves escritas à mão (o desenho original do `MIGRACAO_NODE.md` 9.2), e a extração e o lint dependeriam de ferramentas de terceiros.
