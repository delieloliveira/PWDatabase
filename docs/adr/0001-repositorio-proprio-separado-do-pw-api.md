# Repositório próprio, separado do monorepo pw-api

O PW Database vive no seu próprio repositório (`C:\RFProjetos\PWDatabase`, pnpm workspace com `packages/api` e `packages/web`), mesmo usando a mesma stack do pw-api (Fastify, zod, React, TanStack). O pw-api é um painel administrativo com login, que fala com os daemons do jogo. Este site é público e somente leitura. Com repositórios, deploys e ciclos de vida separados, uma falha ou dependência de um não chega ao outro.

## Considered Options

- **Pacotes dentro do monorepo pw-api, com `@pw-api/ui` compartilhado** (a proposta original do `MIGRACAO_NODE.md` 5.1): evitaria a divergência visual, mas juntaria um site público e um painel administrativo no mesmo repositório e no mesmo pipeline.

## Consequences

O design system (tokens do Cubo do Destino e classes de componente do `app.css`) e os utilitários do jogo (`gameText`, `itemColors`, `classes`) são **copiados** do pw-api. Correções feitas num repositório precisam ser levadas ao outro à mão.
