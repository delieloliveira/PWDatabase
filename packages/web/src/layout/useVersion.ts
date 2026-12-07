import { useMemo } from 'react';
import { useParams, useRouteContext } from '@tanstack/react-router';

/** Parâmetros e contexto da Versão atual (prefixo de idioma, Versão, Data set e idioma ativo). */
export function useVersion() {
  const { lang, version } = useParams({ from: '/{-$lang}/$version' });
  const { dataset, locale } = useRouteContext({ from: '/{-$lang}/$version' });
  // estável entre renders: entra em dependências de efeitos
  const params = useMemo(() => ({ lang, version }), [lang, version]);
  return { lang, version, params, ds: dataset.key, locale };
}
