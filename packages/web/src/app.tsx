import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createRouter, type RouterHistory } from '@tanstack/react-router';
import { I18nProvider } from '@lingui/react';
import { i18n } from '@lingui/core';
import { ApiError } from './api/client';
import { activateNativeLocale } from './i18n/locales';
import { routeTree } from './router';

export interface AppOptions {
  /** Histórico do roteador; o padrão é o do navegador. Os testes usam histórico em memória. */
  history?: RouterHistory;
}

export function createApp({ history }: AppOptions = {}) {
  activateNativeLocale();
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // NOT_FOUND é resposta definitiva; falhas de rede e de banco merecem mais uma tentativa.
        // respostas definitivas (não existe, pedido inválido) não se repetem; falha de rede e de banco, uma vez
        retry: (failures, error) => !(error instanceof ApiError && (error.code === 'NOT_FOUND' || error.code === 'BAD_REQUEST')) && failures < 1,
        refetchOnWindowFocus: false,
      },
    },
  });
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPreload: 'intent',
    // a busca da URL é texto cru (o padrão leria ?q=1e1 como o número 10 e ?q=true como booleano)
    parseSearch: (str) => Object.fromEntries(new URLSearchParams(str.startsWith('?') ? str.slice(1) : str)),
    stringifySearch: (search) => {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(search)) if (v !== undefined && v !== null && v !== false && v !== '') params.set(k, String(v));
      const qs = params.toString();
      return qs ? `?${qs}` : '';
    },
  });
  return { router, queryClient };
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createApp>['router'];
  }
}

export function App({ app }: { app: ReturnType<typeof createApp> }) {
  return (
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={app.queryClient}>
        <RouterProvider router={app.router} />
      </QueryClientProvider>
    </I18nProvider>
  );
}
