<?php
// Golden: coordenadas de exibição (show_x, show_y, altura) e limites do mapa (map_bounds).
require '/var/www/html/inc/app.php';
$xs = [-4011.7, -4010, -4005.5, -4000, -3999.5, -3990, -1, -0.5, 0, 0.5, 9.99, 10, 12345.9, 4095.4];
$out = ['x' => [], 'y' => [], 'h' => [], 'bounds' => []];
foreach ($xs as $x) $out['x'][] = [$x, show_x($x)];
foreach (array_merge($xs, [-5511, -5500, -5499.9]) as $z) $out['y'][] = [$z, show_y($z)];
foreach ([-15, -5, 4.9, 5, 14.9, 15, 25, 125.5] as $y) $out['h'][] = [$y, (int)round((float)$y / 10)];
$maps = maps();
foreach (array_slice(array_keys(array_filter($maps, fn($m) => (int)$m["rows_"] > 0)), 0, 5) as $path) {
    $m = $maps[$path];
    $out['bounds'][] = ['rows' => (int)$m['rows_'], 'cols' => (int)$m['cols_'], 'points' => [], 'bounds' => map_bounds($path, [])];
}
// mapa desconhecido: limites a partir dos pontos, com margem de 20
$pts = [['x' => 100, 'z' => 200], ['x' => -300.5, 'z' => 50], ['x' => 1000, 'z' => -6000]];
$out['bounds'][] = ['rows' => 0, 'cols' => 0, 'points' => $pts, 'bounds' => map_bounds('__nenhum__', $pts)];
$out['bounds'][] = ['rows' => 0, 'cols' => 0, 'points' => [], 'bounds' => map_bounds('__nenhum__', [])];
echo json_encode($out, JSON_PRETTY_PRINT);
