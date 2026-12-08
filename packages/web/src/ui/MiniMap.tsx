import { useLingui } from '@lingui/react/macro';
import type { Locations } from '../api/client';

type LocationMap = Locations['maps'][number];

/**
 * Pontos de spawn sobre o mapa (minimap de site/inc/spawns.php): norte para cima, raio pela quantidade de
 * pontos, elipses do tamanho da área de spawn e grade quando o mapa não tem imagem.
 */
export function MiniMap({ map, dataset }: { map: LocationMap; dataset: string }) {
  const { t } = useLingui();
  const [x0, y0, x1, y1] = map.bounds;
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const r = Math.max(w, h) / (map.points.length > 300 ? 260 : 120);
  const step = map.image ? 0 : w > 300 ? 100 : 50;
  const gridX: number[] = [];
  const gridY: number[] = [];
  if (step) {
    for (let gx = Math.ceil(x0 / step) * step; gx < x1; gx += step) gridX.push(gx - x0);
    for (let gy = Math.ceil(y0 / step) * step; gy < y1; gy += step) gridY.push(y1 - gy);
  }
  const name = map.name;
  return (
    <svg className="minimap" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={t`Pontos de spawn em ${name}`}>
      <rect width={w} height={h} className="mm-bg" />
      {map.image && <image href={`/mapimg/${dataset}/${encodeURIComponent(map.image)}`} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />}
      {gridX.map((x) => (
        <line key={`x${x}`} x1={x} y1={0} x2={x} y2={h} className="mm-grid" />
      ))}
      {gridY.map((y) => (
        <line key={`y${y}`} x1={0} y1={y} x2={w} y2={y} className="mm-grid" />
      ))}
      {map.points.map((p, i) => (
        <ellipse
          key={i}
          cx={p.x - x0}
          cy={y1 - p.y}
          rx={Math.round(Math.max(r, Math.abs(p.extX) / 20) * 10) / 10}
          ry={Math.round(Math.max(r, Math.abs(p.extZ) / 20) * 10) / 10}
          className="mm-pt"
        >
          <title>{`${p.x} ${p.y}`}</title>
        </ellipse>
      ))}
    </svg>
  );
}
