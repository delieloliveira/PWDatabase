import { useRouter } from '@tanstack/react-router';
import { Trans } from '@lingui/react/macro';

/** Falha ao carregar uma rota (API fora, banco fora): mensagem traduzida e nova tentativa. */
export function ErrorScreen() {
  const router = useRouter();
  return (
    <div className="card" role="alert">
      <p style={{ margin: 0 }}>
        <Trans>Não foi possível carregar os dados. Tente de novo em alguns instantes.</Trans>
      </p>
      <div>
        <button type="button" className="btn btn-secondary" onClick={() => void router.invalidate()}>
          <Trans>Tentar de novo</Trans>
        </button>
      </div>
    </div>
  );
}

/** A API respondeu, mas não há nenhum Data set importado. */
export function NoDatasetsScreen() {
  return (
    <div className="card" role="alert">
      <p style={{ margin: 0 }}>
        <Trans>Nenhuma versão do jogo disponível no momento.</Trans>
      </p>
    </div>
  );
}
