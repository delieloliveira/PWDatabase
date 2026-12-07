import { Trans } from '@lingui/react/macro';

export function BrandMark() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        P
      </div>
      <div className="brand-text">
        <span className="brand-name">
          <Trans>PW Database</Trans>
        </span>
      </div>
    </div>
  );
}
