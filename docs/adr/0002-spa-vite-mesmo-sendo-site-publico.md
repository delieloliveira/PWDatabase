# SPA Vite, mesmo sendo um site público

O frontend é uma SPA (Vite + React 19 + TanStack Router/Query), como o painel do pw-api, embora a ADR 0001 do pw-api só tenha escolhido SPA porque o painel fica atrás de login. Aceitamos perder a indexação e o HTML inicial em troca de uma stack só e de um deploy só com estáticos mais a API. Todo o estado da tela (filtros, página, ordenação, aba) fica na URL, em search params validados com zod, para os links continuarem compartilháveis.

## Considered Options

- **SSR com TanStack Start**: daria prévia de link e indexação, mas acrescentaria um processo de renderização e uma stack diferente da do painel.

## Consequences

Se a prévia de link no Discord virar requisito, a saída prevista é a API Fastify responder às rotas de detalhe com meta tags OpenGraph para robôs, e não migrar para SSR.
