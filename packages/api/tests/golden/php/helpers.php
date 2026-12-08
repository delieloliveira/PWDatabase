<?php
// Golden: helpers de apresentação (pct, levels, respawn_text, readable_color, pwtext) que o web porta.
require '/var/www/html/inc/app.php';
$out = ['pct' => [], 'levels' => [], 'respawn' => [], 'readable' => [], 'pwtext' => []];
foreach ([0, 0.000001, 0.00005, 0.0001234, 0.00125, 0.005, 0.00995, 0.0099995, 0.01, 0.0105, 0.012345, 0.12345,
          0.3333333, 0.5, 0.95566505, 0.999999, 1, 2.5, 12.3456, 0.29105, 0.0005625, 0.0014505, 0.01445, 5e-9, 1e-7] as $p) $out['pct'][] = [$p, pct($p)];
foreach ([[0, 0], [5, 0], [5, 5], [5, 10], [0, 10], [10, 5]] as [$a, $b]) $out['levels'][] = [$a, $b, levels(['lvl_min' => $a, 'lvl_max' => $b])];
foreach ([0, -5, 1, 59, 119, 120, 149, 150, 7199, 7200, 9000, 9180, 86400] as $s) $out['respawn'][] = [$s, respawn_text($s)];
foreach (['000000', '0000ff', '0000FF', 'ff0000', '00ff00', 'ffffff', '808080', '595959', '5a5a5a', '123456', 'ffdc50'] as $c) $out['readable'][] = [$c, readable_color($c)];
foreach (['plain', '^ff0000red^00ff00green', 'a\\rb', 'a\\r\\nb', 'a\\nb', "a\nb", '^0000ffdark', 'x^zzzzzzy', '<b>&', 'a\\^00ffffb', 'a\\\\rb', '<Font color=1>x</Font>', "a\r\nb",
          'a\\"b', 'x\\\\y', 'a\\^zzzzzzb', 'a\\\\r^ff0f85b', "a\n\rb", '<Font html:Color=\'#000000\'>^ffcb4ax\\ry'] as $t) $out['pwtext'][] = [$t, pwtext($t)];
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
