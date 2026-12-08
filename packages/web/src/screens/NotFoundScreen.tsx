import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { Trans, useLingui } from '@lingui/react/macro';
import { datasetsQuery } from '../api/client';
import { defaultVersion } from '../datasets/resolveDataset';

export function NotFoundScreen() {
  const datasets = useQuery(datasetsQuery);
  const { t } = useLingui();
  useEffect(() => {
    document.title = t`Página não encontrada · PW Database`;
  }, [t]);
  return (
    <div className="card">
      <h1>
        <Trans>Página não encontrada</Trans>
      </h1>
      {datasets.data && (
        <Link to="/{-$lang}/$version" params={{ version: defaultVersion(datasets.data) }}>
          <Trans>Voltar para o início</Trans>
        </Link>
      )}
    </div>
  );
}
