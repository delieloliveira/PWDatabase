import { render } from '@testing-library/react';
import { createMemoryHistory } from '@tanstack/react-router';
import { App, createApp } from '../src/app';

/** Renderiza o site inteiro (roteador, QueryClient e Lingui reais) a partir de uma URL. */
export function renderAt(path: string) {
  const app = createApp({ history: createMemoryHistory({ initialEntries: [path] }) });
  render(<App app={app} />);
  return app;
}
