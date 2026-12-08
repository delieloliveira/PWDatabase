import { Link } from '@tanstack/react-router';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import type { Locations as Data } from '../api/client';
import { respawn } from '../game/format';
import { useVersion } from '../layout/useVersion';
import { MiniMap } from './MiniMap';
import { Panel } from './Panel';

type Row = Data['maps'][number]['rows'][number];

/** "Localizações": por mapa, o minimapa e a tabela (posição, quantidade, respawn, nota). */
export function Locations({ data, id }: { data: Data; id?: string }) {
  const { t } = useLingui();
  const { params, ds, locale } = useVersion();
  if (data.total === 0) {
    if (!data.anyMap) return null;
    return (
      <Panel title={t`Localizações`} id={id}>
        <p className="muted">
          <Trans>Não está em nenhum mapa do npcgen.data (pode ser invocado, de script ou não usado).</Trans>
        </p>
      </Panel>
    );
  }
  const total = data.total;
  const maps = data.maps.length;
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const respawnText = (sec: number) => {
    const r = respawn(sec);
    return r ? `${fmt.format(r.value)} ${r.unit}` : '';
  };
  const note = (r: Row) => {
    const parts: string[] = [];
    const ctrl = r.ctrl;
    if (ctrl !== 0) parts.push(r.activeAtStart === false ? t`gatilho de evento #${ctrl}, desligado no início` : t`gatilho de evento #${ctrl}`);
    else if (!r.initGen) parts.push(t`não nasce no início`);
    if (r.area) {
      const ax = r.area.x;
      const az = r.area.z;
      parts.push(t`área ${ax}×${az}`);
    }
    return parts.join(', ');
  };
  return (
    <Panel
      id={id}
      title={t`Localizações`}
      count={t`${plural(total, { one: '# ponto', other: '# pontos' })} em ${plural(maps, { one: '# mapa', other: '# mapas' })}`}
    >
      {data.maps.map((m) => (
        <div key={m.path} className="loc">
          <MiniMap map={m} dataset={ds} />
          <div className="loc-list">
            <h3>
              <Link to="/{-$lang}/$version/mapas/$path" params={{ ...params, path: m.path }}>
                {m.name}
              </Link>{' '}
              <span className="tag tag-neutral">{m.points.length}</span>
            </h3>
            <div className="table-card">
              <table className="table compact">
                <thead>
                  <tr>
                    <th>{t`Posição`}</th>
                    <th className="num">{t`Quantidade`}</th>
                    <th className="num">{t`Respawn`}</th>
                    <th>{t`Nota`}</th>
                  </tr>
                </thead>
                <tbody>
                  {m.rows.map((r, i) => (
                    <tr key={i}>
                      <td className="mono">
                        {r.x} {r.y} <span className="muted">({r.h})</span>
                      </td>
                      <td className="num">{r.num}</td>
                      <td className="num">{respawnText(r.refresh)}</td>
                      <td className="muted" title={r.ctrlName ?? undefined}>
                        {note(r)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {m.more > 0 && (
              <p className="muted">
                <Plural value={m.more} one="+# ponto a mais neste mapa." other="+# pontos a mais neste mapa." />
              </p>
            )}
          </div>
        </div>
      ))}
    </Panel>
  );
}
