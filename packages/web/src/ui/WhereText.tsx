import { Fragment } from 'react';
import { Link } from '@tanstack/react-router';
import { Plural, Trans } from '@lingui/react/macro';
import type { Where } from '../api/client';
import { useVersion } from '../layout/useVersion';

function MoreMaps({ count }: { count: number }) {
  return <Trans>+{count} mapas</Trans>;
}

/** "Mundo 431 876 (27)" para um ponto só; senão "Mundo (12 pontos)"; e "+N mapas". */
export function WhereText({ where }: { where: Where }) {
  const { params } = useVersion();
  if (where.maps.length === 0) return null;
  return (
    <span className="where">
      {where.maps.map((m, i) => (
        <Fragment key={m.path}>
          {i > 0 && ', '}
          <Link to="/{-$lang}/$version/mapas/$path" params={{ ...params, path: m.path }}>
            {m.name}
          </Link>{' '}
          {m.at ? (
            <span className="mono">
              {m.at.x} {m.at.y} <span className="muted">({m.at.h})</span>
            </span>
          ) : (
            <span className="muted">
              <Plural value={m.points} one="# ponto" other="# pontos" />
            </span>
          )}
        </Fragment>
      ))}
      {where.more > 0 && (
        <span className="muted">
          {' '}
          <MoreMaps count={where.more} />
        </span>
      )}
    </span>
  );
}
