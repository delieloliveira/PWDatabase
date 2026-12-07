import { Trans } from '@lingui/react/macro';

/** Seções que ainda não foram migradas do site PHP. */
export function PlaceholderScreen() {
  return (
    <div className="card">
      <p className="muted" style={{ margin: 0 }}>
        <Trans>Em construção</Trans>
      </p>
    </div>
  );
}
