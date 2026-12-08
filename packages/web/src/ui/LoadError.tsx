import { Trans } from '@lingui/react/macro';
import { ApiError } from '../api/client';

/** Aviso de falha ao carregar: filtro recusado pela API (400) ou falha de rede/banco. */
export function LoadError({ error }: { error: unknown }) {
  return (
    <p className="notice-card" role="alert">
      {error instanceof ApiError && error.code === 'BAD_REQUEST' ? (
        <Trans>Filtro inválido: use textos de até 200 caracteres.</Trans>
      ) : (
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      )}
    </p>
  );
}
