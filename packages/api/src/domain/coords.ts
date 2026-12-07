// Coordenadas como o cliente mostra (EC_UIHelper::GetShowPos), porte de site/inc/spawns.php:
// X = (x + 4000) / 10, Y = (z + 5500) / 10, altura y / 10. O PHP trunca para zero ((int) e intdiv).

export function showX(x: number): number {
  return Math.trunc((Math.trunc(x) + 4000) / 10) || 0;
}

export function showY(z: number): number {
  return Math.trunc((Math.trunc(z) + 5500) / 10) || 0;
}

/** round() do PHP: meio para longe do zero (Math.round levaria -0,5 para 0). */
export function showHeight(y: number): number {
  const v = y / 10;
  return Math.sign(v) * Math.round(Math.abs(v)) || 0;
}

/**
 * Limites do mapa em coordenadas de exibição [x0, y0, x1, y1]: mapas centrados na origem, 512 m por metade de
 * tile; sem tamanho, os pontos com margem de 20.
 */
export function mapBounds(map: { rows: number; cols: number } | null, points: { x: number; z: number }[]): [number, number, number, number] {
  if (map && map.rows > 0 && map.cols > 0) {
    const hx = map.cols * 512;
    const hz = map.rows * 512;
    return [showX(-hx), showY(-hz), showX(hx), showY(hz)];
  }
  const xs = points.length ? points.map((p) => showX(p.x)) : [0];
  const ys = points.length ? points.map((p) => showY(p.z)) : [0];
  return [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) + 20, Math.max(...ys) + 20];
}
